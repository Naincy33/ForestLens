"""Per-site analytics and map layers on top of the change-detection result.

For every analysed site this module builds (and caches in the site folder):
  * context rasters on the same 512x512 grid: Hansen lossyear + treecover2000, Copernicus DEM (elevation, slope),
    Impact Observatory land cover for several years;
  * map layers as transparent PNGs: NDVI before/after, NDVI change, forest 2020/2024, change classes
    (stable forest / loss / gain), land use, built-up area, burn scars, and the vulnerability heatmap;
  * analytics: forest area per period, candidate gain (NDVI-based regrowth), net change, annual Hansen loss
    history, data-quality indicators;
  * an inspect cube so the web map can show the class, change status and metadata of any clicked pixel.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import planetary_computer
import pystac_client
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.warp import transform as warp_transform
from scipy import ndimage

from .drivers import LULC, _lulc_grid
from .fetch import HANSEN_URL, STAC_URL, hansen_tile, read_to_grid, write_tif
from .preprocess import prepare

CELL = 16  # risk-model cell = 16 x 16 px = 160 m x 160 m on the grid
LULC_COLORS = {1: (65, 155, 223), 2: (57, 125, 73), 4: (122, 135, 198), 5: (228, 150, 53), 7: (196, 40, 27),
               8: (165, 155, 143), 9: (168, 235, 255), 10: (220, 220, 220), 11: (227, 226, 195)}
CHANGE_CLASSES = {0: "stable non-forest", 1: "stable forest", 2: "forest loss", 3: "candidate gain (regrowth)"}


# ------------------------------------------------------------------------------------------------ context rasters
def _read1(path: Path) -> np.ndarray:
    with rasterio.open(path) as src:
        return src.read(1)


def _grid(pair_dir: Path):
    with rasterio.open(pair_dir / "before.tif") as src:
        return src.transform, src.crs, src.height


def hansen_context(pair_dir: Path, lat: float, lon: float, transform, size: int):
    """lossyear (0 = none, 1..24 = 2001..2024) and treecover2000 (%) on the site grid, cached."""
    out = {}
    for layer in ("lossyear", "treecover2000"):
        p = pair_dir / f"hansen_{layer}.tif"
        if not p.exists():
            url = "/vsicurl/" + HANSEN_URL.format(layer=layer, tile=hansen_tile(lat, lon))
            arr = read_to_grid(url, transform, size, Resampling.nearest, nodata=None)
            write_tif(p, arr, transform, dtype="uint8")
        out[layer] = _read1(p)
    return out["lossyear"].astype(np.int16), out["treecover2000"].astype(np.int16)


def dem_context(pair_dir: Path, bbox, transform, size: int) -> np.ndarray:
    """Copernicus GLO-30 elevation (m) on the site grid, cached."""
    p = pair_dir / "dem.tif"
    if not p.exists():
        catalog = pystac_client.Client.open(STAC_URL, modifier=planetary_computer.sign_inplace)
        items = list(catalog.search(collections=["cop-dem-glo-30"], bbox=list(bbox)).items())
        dem = np.zeros((size, size), np.float32)
        for it in items:
            part = read_to_grid(it.assets["data"].href, transform, size, Resampling.bilinear, nodata=-32767)
            part = part.astype(np.float32)
            dem = np.where((dem == 0) & (part > -1000), part, dem)
        write_tif(p, dem, transform, dtype="float32")
    return _read1(p).astype(np.float32)


def lulc_for_year(pair_dir: Path, lat: float, lon: float, year: int, transform, size: int):
    year = max(2017, min(2023, year))
    cache = pair_dir / ("lulc_after.tif" if year == 2023 else f"lulc_{year}.tif")
    arr, used = _lulc_grid(lat, lon, year, transform, (size, size), cache)
    return arr.astype(np.uint8), used


def slope_deg(dem: np.ndarray, ground_px: float) -> np.ndarray:
    gy, gx = np.gradient(dem, ground_px)
    return np.degrees(np.arctan(np.hypot(gx, gy))).astype(np.float32)


# ------------------------------------------------------------------------------------------------ colour helpers
def _rgba(mask: np.ndarray, color, alpha=255) -> np.ndarray:
    out = np.zeros(mask.shape + (4,), np.uint8)
    out[mask] = (*color, alpha)
    return out


def _ramp(values: np.ndarray, stops: list[tuple[float, tuple[int, int, int]]]) -> np.ndarray:
    xs = [s[0] for s in stops]
    out = np.zeros(values.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(values, xs, [s[1][c] for s in stops])
    return out.astype(np.uint8)


NDVI_STOPS = [(-0.1, (140, 81, 10)), (0.2, (216, 179, 101)), (0.4, (246, 232, 195)), (0.6, (127, 188, 65)),
              (0.8, (39, 120, 57)), (0.95, (10, 70, 30))]


def _save(path: Path, rgba: np.ndarray):
    Image.fromarray(rgba, "RGBA").save(path, optimize=True)


# ------------------------------------------------------------------------------------------------ main builder
def build_site_layers(pair_dir: Path) -> dict:
    """Compute layers + analytics for one analysed site. Returns the insights dict (without risk)."""
    pair_dir = Path(pair_dir)
    meta = json.loads((pair_dir / "meta.json").read_text())
    res = json.loads((pair_dir / "result" / "result.json").read_text())
    lat, lon = meta["lat"], meta["lon"]
    transform, crs, size = _grid(pair_dir)
    px_m2 = res["pixel_area_m2"]
    ground_px = math.sqrt(px_m2)
    px_ha = px_m2 / 1e4

    with rasterio.open(pair_dir / "before.tif") as src:
        raw_a, nd_a = src.read().astype(np.float32), src.nodata
    with rasterio.open(pair_dir / "after.tif") as src:
        raw_b, nd_b = src.read().astype(np.float32), src.nodata
    img_a, valid_a = prepare(raw_a, nd_a)
    img_b, valid_b = prepare(raw_b, nd_b)
    valid = valid_a & valid_b
    ndvi_a, ndvi_b = img_a[6], img_b[6]
    dnbr = img_a[7] - img_b[7]
    loss = _read1(pair_dir / "result" / "mask.tif").astype(bool)
    prob = np.asarray(Image.open(pair_dir / "result" / "probability.png"), dtype=np.uint8)

    lossyear, tc2000 = hansen_context(pair_dir, lat, lon, transform, size)
    from rasterio.transform import array_bounds
    from rasterio.warp import transform_bounds
    bbox = transform_bounds(crs, "EPSG:4326", *array_bounds(size, size, transform))
    dem = dem_context(pair_dir, bbox, transform, size)
    slope = slope_deg(dem, ground_px)
    lulc, lulc_year = lulc_for_year(pair_dir, lat, lon, meta.get("year_b", 2024), transform, size)

    # forest per period: Hansen forest at the first date; second date = minus detected loss plus regrowth
    year_a = meta.get("year_a", 2020)
    forest_t1 = (tc2000 >= 30) & ~((lossyear > 0) & (lossyear < (year_a - 2000)))
    if (pair_dir / "hansen_forest.tif").exists():
        forest_t1 = _read1(pair_dir / "hansen_forest.tif").astype(bool)
    gain = valid & ~forest_t1 & (ndvi_a < 0.55) & (ndvi_b > 0.65) & ((ndvi_b - ndvi_a) > 0.2)
    gain = ndimage.binary_opening(gain, iterations=1)  # drop single speckle pixels
    loss_f = loss & forest_t1
    forest_t2 = (forest_t1 & ~loss_f) | gain
    change = np.zeros(loss.shape, np.uint8)
    change[forest_t1 & ~loss_f] = 1
    change[loss_f] = 2
    change[gain] = 3

    burn = valid & (dnbr > 0.27) & (img_b[0:3].mean(axis=0) < 0.045)
    built = lulc == 7

    out_dir = pair_dir / "result" / "layers"
    out_dir.mkdir(parents=True, exist_ok=True)
    alpha = np.where(valid, 215, 0).astype(np.uint8)[..., None]
    _save(out_dir / "ndvi_before.png", np.concatenate([_ramp(np.nan_to_num(ndvi_a), NDVI_STOPS), alpha], -1))
    _save(out_dir / "ndvi_after.png", np.concatenate([_ramp(np.nan_to_num(ndvi_b), NDVI_STOPS), alpha], -1))
    d = np.nan_to_num(ndvi_b - ndvi_a)
    dcol = _ramp(d, [(-0.5, (165, 0, 38)), (-0.15, (244, 109, 67)), (0, (255, 255, 255)), (0.15, (102, 189, 99)),
                     (0.5, (0, 104, 55))])
    dalpha = np.clip(np.abs(d) / 0.25, 0, 1) * 230 * valid
    _save(out_dir / "ndvi_change.png", np.concatenate([dcol, dalpha.astype(np.uint8)[..., None]], -1))
    _save(out_dir / "forest_t1.png", _rgba(forest_t1, (34, 139, 76), 170))
    _save(out_dir / "forest_t2.png", _rgba(forest_t2, (34, 139, 76), 170))
    ch = np.zeros(loss.shape + (4,), np.uint8)
    ch[change == 1] = (34, 139, 76, 120)
    ch[change == 2] = (230, 30, 30, 240)
    ch[change == 3] = (0, 200, 230, 240)
    _save(out_dir / "change.png", ch)
    lc = np.zeros(lulc.shape + (4,), np.uint8)
    for k, col in LULC_COLORS.items():
        lc[lulc == k] = (*col, 200)
    _save(out_dir / "landcover.png", lc)
    _save(out_dir / "builtup.png", _rgba(ndimage.binary_dilation(built, iterations=1), (255, 0, 160), 230))
    _save(out_dir / "burn.png", _rgba(ndimage.binary_dilation(burn, iterations=1), (255, 120, 0), 235))

    # annual Hansen loss history inside the tile (ha per year)
    years = list(range(2001, 2025))
    history = [{"year": y, "loss_ha": round(float(((lossyear == y - 2000) & (tc2000 >= 30)).sum() * px_ha), 2)}
               for y in years]

    # inspect cube for click queries
    np.savez_compressed(
        out_dir / "inspect.npz",
        lulc=lulc, change=change, prob=prob, lossyear=lossyear.astype(np.uint8), tc2000=tc2000.astype(np.uint8),
        ndvi_a=np.nan_to_num(ndvi_a).astype(np.float16), ndvi_b=np.nan_to_num(ndvi_b).astype(np.float16),
        dnbr=np.nan_to_num(dnbr).astype(np.float16), dem=dem.astype(np.float16), slope=slope.astype(np.float16),
        valid=valid, burn=burn,
    )

    forest_t1_ha = float(forest_t1.sum() * px_ha)
    forest_t2_ha = float(forest_t2.sum() * px_ha)
    loss_ha = float(loss_f.sum() * px_ha)
    gain_ha = float(gain.sum() * px_ha)
    lc_counts = {LULC.get(int(k), str(k)): round(float(v * px_ha), 1)
                 for k, v in zip(*np.unique(lulc, return_counts=True))}
    return {
        "pair_id": pair_dir.name,
        "periods": {"t1": meta.get("year_a"), "t2": meta.get("year_b"), "season": meta.get("season")},
        "forest": {
            "t1_ha": round(forest_t1_ha, 1), "t2_ha": round(forest_t2_ha, 1),
            "loss_ha": round(loss_ha, 1), "gain_ha": round(gain_ha, 1),
            "net_change_ha": round(gain_ha - loss_ha, 1),
            "net_change_percent": round(100 * (forest_t2_ha - forest_t1_ha) / forest_t1_ha, 2) if forest_t1_ha else 0,
            "stable_forest_ha": round(float((change == 1).sum() * px_ha), 1),
            "stable_nonforest_ha": round(float((change == 0).sum() * px_ha), 1),
            "gain_method": "NDVI rise > 0.2 to above 0.65 on land that was not forest at the first date (candidate only)",
        },
        "burn_scar_ha": round(float(burn.sum() * px_ha), 1),
        "builtup_ha": round(float(built.sum() * px_ha), 1),
        "landcover_ha": lc_counts,
        "landcover_year": lulc_year,
        "elevation_m": {"min": round(float(dem.min())), "mean": round(float(dem.mean())), "max": round(float(dem.max()))},
        "mean_slope_deg": round(float(slope.mean()), 1),
        "loss_history": history,
        "quality": {
            "valid_percent": round(100 * float(valid.mean()), 2),
            "scenes_before": meta.get("scenes_before"),
            "scenes_after": meta.get("scenes_after"),
            "season": meta.get("season"),
            "pixel_size_m": meta.get("pixel_size_m", 10.0),
            "reference_resolution_m": 30,
            "validated_region": bool(meta.get("validated_region")),
            "model_threshold": res.get("threshold"),
        },
        "layers": {k: f"/files/{pair_dir.name}/result/layers/{k}.png"
                   for k in ("ndvi_before", "ndvi_after", "ndvi_change", "forest_t1", "forest_t2", "change",
                             "landcover", "builtup", "burn")},
    }


# ------------------------------------------------------------------------------------------------ click inspect
_CUBE_CACHE: dict[str, dict] = {}


def inspect_point(pair_dir: Path, lat: float, lon: float) -> dict | None:
    pair_dir = Path(pair_dir)
    transform, crs, size = _grid(pair_dir)
    (x,), (y,) = warp_transform("EPSG:4326", crs, [lon], [lat])
    col, row = ~transform * (x, y)
    r, c = int(math.floor(row)), int(math.floor(col))
    if not (0 <= r < size and 0 <= c < size):
        return None
    key = str(pair_dir)
    if key not in _CUBE_CACHE:
        with np.load(pair_dir / "result" / "layers" / "inspect.npz") as z:
            _CUBE_CACHE[key] = {k: z[k] for k in z.files}
    cube = _CUBE_CACHE[key]
    ly = int(cube["lossyear"][r, c])
    out = {
        "row": r, "col": c,
        "land_cover": LULC.get(int(cube["lulc"][r, c]), "unknown"),
        "change_status": CHANGE_CLASSES[int(cube["change"][r, c])],
        "change_probability": round(int(cube["prob"][r, c]) / 255, 2),
        "ndvi_before": round(float(cube["ndvi_a"][r, c]), 2),
        "ndvi_after": round(float(cube["ndvi_b"][r, c]), 2),
        "burn_index_drop": round(float(cube["dnbr"][r, c]), 2),
        "burn_scar": bool(cube["burn"][r, c]),
        "hansen_tree_cover_2000": int(cube["tc2000"][r, c]),
        "hansen_loss_year": 2000 + ly if ly else None,
        "elevation_m": round(float(cube["dem"][r, c])),
        "slope_deg": round(float(cube["slope"][r, c]), 1),
        "clear_pixel": bool(cube["valid"][r, c]),
    }
    risk_path = pair_dir / "result" / "risk_grid.npz"
    if risk_path.exists():
        rk = str(risk_path)
        if rk not in _CUBE_CACHE:
            with np.load(risk_path, allow_pickle=False) as z:
                _CUBE_CACHE[rk] = {k: z[k] for k in z.files}
        g = _CUBE_CACHE[rk]
        cr, cc = r // CELL, c // CELL
        zone = int(g["zone"][cr, cc])
        out["risk"] = {
            "zone": ["Non-forest", "Low", "Medium", "High", "Very High"][zone],
            "score": round(float(g["prob"][cr, cc]), 3),
            "factors": [
                {"feature": str(n), "value": round(float(v), 2), "percentile": int(p)}
                for n, v, p in zip(g["feature_names"], g["features"][cr, cc], g["percentiles"][cr, cc])
            ],
        }
    return out
