"""Run the pretrained Siamese U-Net (ONNX) on a before/after pair and compute ForestLens stats.

Usage:
  python -m forestlens.inference data/pairs/harz
"""
from __future__ import annotations

import json
import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
import rasterio
from PIL import Image
from rasterio.transform import array_bounds
from rasterio.warp import transform_bounds

from .drivers import estimate_drivers
from .preprocess import prepare, rgb_preview

WEIGHTS_DIR = Path(__file__).resolve().parents[1] / "weights"
MODEL_PATH = WEIGHTS_DIR / "siamese_unet_logits.onnx"
THRESHOLD_PATH = WEIGHTS_DIR / "siamese_unet_val_best_threshold.json"
TILE = 256
OVERLAP = 64


@lru_cache(maxsize=1)
def session() -> ort.InferenceSession:
    opts = ort.SessionOptions()
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    return ort.InferenceSession(str(MODEL_PATH), opts, providers=["CPUExecutionProvider"])


@lru_cache(maxsize=1)
def default_threshold() -> float:
    try:
        return float(json.loads(THRESHOLD_PATH.read_text())["threshold"])
    except (OSError, KeyError, ValueError):
        return 0.4


def _starts(length: int, tile: int, step: int) -> list[int]:
    if length <= tile:
        return [0]
    s = list(range(0, length - tile, step))
    s.append(length - tile)
    return s


def predict_probability(img_a: np.ndarray, img_b: np.ndarray, batch: int = 4) -> np.ndarray:
    """img_a/img_b: (10, H, W) float32 -> (H, W) change probability, sliding window with blending."""
    _, h, w = img_a.shape
    ph, pw = max(h, TILE), max(w, TILE)
    if (ph, pw) != (h, w):  # pad small images up to one tile
        pad = ((0, 0), (0, ph - h), (0, pw - w))
        img_a, img_b = np.pad(img_a, pad), np.pad(img_b, pad)
    step = TILE - OVERLAP
    # smooth blending weights so tile seams don't show
    ramp = np.minimum(np.arange(TILE) + 1, np.arange(TILE)[::-1] + 1).astype(np.float32)
    weight = np.minimum.outer(ramp, ramp)
    weight /= weight.max()
    acc = np.zeros((ph, pw), np.float32)
    wsum = np.zeros((ph, pw), np.float32)
    coords = [(y, x) for y in _starts(ph, TILE, step) for x in _starts(pw, TILE, step)]
    sess = session()
    for i in range(0, len(coords), batch):
        chunk = coords[i:i + batch]
        a = np.stack([img_a[:, y:y + TILE, x:x + TILE] for y, x in chunk])
        b = np.stack([img_b[:, y:y + TILE, x:x + TILE] for y, x in chunk])
        logits = sess.run(["logits"], {"image_a": a, "image_b": b})[0][:, 0]
        prob = 1.0 / (1.0 + np.exp(-logits))
        for (y, x), p in zip(chunk, prob):
            acc[y:y + TILE, x:x + TILE] += p * weight
            wsum[y:y + TILE, x:x + TILE] += weight
    return (acc / np.maximum(wsum, 1e-6))[:h, :w]


def pixel_area_m2(transform, crs, height: int) -> float:
    """Ground area of one pixel. Web Mercator pixels shrink by cos^2(latitude)."""
    area = abs(transform.a * transform.e)
    if crs and crs.to_epsg() == 3857:
        y_center = transform.f + transform.e * height / 2
        lat = 2 * math.atan(math.exp(y_center / 6378137.0)) - math.pi / 2
        area *= math.cos(lat) ** 2
    elif crs and crs.is_geographic:
        raise ValueError("Geographic (lat/lon degree) rasters are not supported; use a projected CRS.")
    return area


def confusion_metrics(pred: np.ndarray, ref: np.ndarray, valid: np.ndarray) -> dict:
    p, r = pred[valid].astype(bool), ref[valid].astype(bool)
    tp = int(np.sum(p & r)); fp = int(np.sum(p & ~r)); fn = int(np.sum(~p & r)); tn = int(np.sum(~p & ~r))
    prec = tp / (tp + fp) if tp + fp else 0.0
    rec = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
    iou = tp / (tp + fp + fn) if tp + fp + fn else 0.0
    return {"precision": round(prec, 4), "recall": round(rec, 4), "f1": round(f1, 4), "iou": round(iou, 4),
            "tp": tp, "fp": fp, "fn": fn, "tn": tn}


def overlay_image(after_rgb: np.ndarray, pred: np.ndarray, ref: np.ndarray | None) -> np.ndarray:
    """Red = detected loss. If a reference is given: red = agrees, orange = only model, cyan = missed."""
    out = (after_rgb.astype(np.float32) * 0.75)
    def paint(mask, color, alpha=0.65):
        out[mask] = out[mask] * (1 - alpha) + np.array(color, np.float32) * alpha
    if ref is None:
        paint(pred, (230, 30, 30))
    else:
        paint(pred & ref, (230, 30, 30))
        paint(pred & ~ref, (255, 160, 0))
        paint(~pred & ref, (0, 200, 255))
    return out.clip(0, 255).astype(np.uint8)


def _read(path: Path):
    with rasterio.open(path) as src:
        return src.read().astype(np.float32), src.transform, src.crs, src.nodata


def analyze_pair(pair_dir: Path, out_dir: Path | None = None, threshold: float | None = None) -> dict:
    """Run the model on pair_dir/{before,after}.tif and write mask/overlay/probability + result.json."""
    pair_dir = Path(pair_dir)
    out_dir = Path(out_dir or pair_dir / "result")
    out_dir.mkdir(parents=True, exist_ok=True)
    threshold = default_threshold() if threshold is None else threshold

    raw_a, transform, crs, nd_a = _read(pair_dir / "before.tif")
    raw_b, transform_b, crs_b, nd_b = _read(pair_dir / "after.tif")
    if raw_a.shape[1:] != raw_b.shape[1:] or transform != transform_b or crs != crs_b:
        raise ValueError("Before and after images must share the same grid (CRS, transform, size).")
    img_a, valid_a = prepare(raw_a, nd_a)
    img_b, valid_b = prepare(raw_b, nd_b)
    valid = valid_a & valid_b
    h, w = valid.shape

    prob = predict_probability(img_a, img_b)
    pred = (prob >= threshold) & valid

    px_m2 = pixel_area_m2(transform, crs, h)
    forest_path = pair_dir / "hansen_forest.tif"
    loss_path = pair_dir / "hansen_loss.tif"
    if forest_path.exists():
        forest = _read(forest_path)[0][0] > 0
        forest_source = "Hansen tree cover 2000 >= 30% minus earlier loss"
    else:
        forest = (img_a[6] > 0.6) & valid  # NDVI fallback
        forest_source = "NDVI > 0.6 in the before image"
    forest &= valid
    loss_in_forest = pred & forest

    result = {
        "pair_id": pair_dir.name,
        "threshold": threshold,
        "image_size_px": [h, w],
        "pixel_area_m2": round(px_m2, 2),
        "valid_fraction": round(float(valid.mean()), 4),
        "total_area_ha": round(float(valid.sum()) * px_m2 / 1e4, 2),
        "forest_area_ha": round(float(forest.sum()) * px_m2 / 1e4, 2),
        "loss_area_ha": round(float(pred.sum()) * px_m2 / 1e4, 2),
        "forest_loss_area_ha": round(float(loss_in_forest.sum()) * px_m2 / 1e4, 2),
        "forest_loss_percent": round(100.0 * loss_in_forest.sum() / max(forest.sum(), 1), 2),
        "changed_percent_of_image": round(100.0 * pred.sum() / max(valid.sum(), 1), 2),
        "forest_mask_source": forest_source,
        "model": "Attention Siamese U-Net (pretrained, Moriae/ukraine-forest-change-detection, ONNX)",
    }

    ref = None
    if loss_path.exists():
        ref = (_read(loss_path)[0][0] > 0) & valid
        result["metrics_vs_hansen"] = confusion_metrics(pred, ref, valid)
        result["hansen_loss_area_ha"] = round(float(ref.sum()) * px_m2 / 1e4, 2)
        # The model's training labels kept only Hansen loss with a visible NDVI drop (> 0.08) between
        # the two summers. Scoring against that same rule shows how it does on its own label definition.
        confirmed = ref & ((img_a[6] - img_b[6]) > 0.08)
        result["metrics_vs_hansen_ndvi_confirmed"] = confusion_metrics(pred, confirmed, valid)

    # geographic bounds of the tile (for placing image overlays on the web map)
    south_west_north_east = transform_bounds(crs, "EPSG:4326", *array_bounds(h, w, transform))
    west, south, east, north = south_west_north_east
    result["bounds"] = [[round(south, 6), round(west, 6)], [round(north, 6), round(east, 6)]]
    center_lat, center_lon = (south + north) / 2, (west + east) / 2

    # probable drivers (needs internet for the land-cover tile the first time; cached afterwards)
    meta_path = pair_dir / "meta.json"
    year_b = None
    if meta_path.exists():
        year_b = json.loads(meta_path.read_text()).get("year_b")
    try:
        result["drivers"] = estimate_drivers(pair_dir, img_a, img_b, pred, valid, transform, crs, px_m2,
                                             center_lat, center_lon, int(year_b or 2023))
    except Exception as e:  # never fail the analysis because the driver data is unavailable
        result["drivers"] = {"error": f"Driver estimate unavailable: {e}"}

    after_rgb = rgb_preview(img_b, valid)
    Image.fromarray(rgb_preview(img_a, valid)).save(out_dir / "before.png")
    Image.fromarray(after_rgb).save(out_dir / "after.png")
    mask_rgba = np.zeros((h, w, 4), np.uint8)
    mask_rgba[pred] = (230, 30, 30, 255)
    Image.fromarray(mask_rgba, "RGBA").save(out_dir / "mask.png")
    Image.fromarray(overlay_image(after_rgb, pred, None)).save(out_dir / "overlay.png")
    if ref is not None:
        Image.fromarray(overlay_image(after_rgb, pred, ref)).save(out_dir / "comparison.png")
    Image.fromarray((np.clip(prob, 0, 1) * 255).astype(np.uint8)).save(out_dir / "probability.png")
    with rasterio.open(out_dir / "mask.tif", "w", driver="GTiff", height=h, width=w, count=1, dtype="uint8",
                       crs=crs, transform=transform, compress="deflate") as dst:
        dst.write(pred.astype(np.uint8)[None])
    (out_dir / "result.json").write_text(json.dumps(result, indent=2))
    return result


if __name__ == "__main__":
    for d in sys.argv[1:]:
        print(json.dumps(analyze_pair(Path(d)), indent=2))
