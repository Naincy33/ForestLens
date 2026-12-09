"""Download a before/after Sentinel-2 pair + Hansen forest-loss reference for any location.

Uses Microsoft Planetary Computer (free, no account) instead of Google Earth Engine, and
reproduces the training recipe of the pretrained model:
  * Sentinel-2 L2A, scenes with < 30 % cloud, June-August of each year (or Nov-Feb with --season dry)
  * SCL mask: drop cloud shadow (3), cloud medium/high (8, 9), cirrus (10), snow (11)
  * DN harmonized (processing baseline >= 04.00 has a +1000 offset) then / 10000
  * indices computed per scene, then a per-pixel median composite
  * grid: EPSG:3857, 10 m pixels (same as the training tiles)

Usage:
  python -m forestlens.fetch --id harz --name "Harz, Germany" --lat 51.78 --lon 10.62 \
      --year-a 2020 --year-b 2024 --size 512
"""
from __future__ import annotations

import argparse
import json
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import planetary_computer
import pystac_client
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from PIL import Image

from . import CHANNELS
from .preprocess import add_indices, rgb_preview

STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"
ASSETS = ["B02", "B03", "B04", "B08", "B11", "B12"]
BAD_SCL = [0, 1, 3, 8, 9, 10, 11]
HANSEN_VERSION = "GFC-2024-v1.12"
HANSEN_URL = ("https://storage.googleapis.com/earthenginepartners-hansen/"
              f"{HANSEN_VERSION}/Hansen_{HANSEN_VERSION}_{{layer}}_{{tile}}.tif")
DST_CRS = "EPSG:3857"
RES = 10.0


def target_grid(lat: float, lon: float, size: int):
    r = 6378137.0
    x = math.radians(lon) * r
    y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * r
    half = size * RES / 2
    left, top = round((x - half) / RES) * RES, round((y + half) / RES) * RES
    transform = from_origin(left, top, RES, RES)
    # lon/lat bbox for the STAC search
    def inv(px, py):
        return math.degrees(px / r), math.degrees(2 * math.atan(math.exp(py / r)) - math.pi / 2)
    lon0, lat0 = inv(left, top - size * RES)
    lon1, lat1 = inv(left + size * RES, top)
    return transform, (lon0, lat0, lon1, lat1)


def read_to_grid(href: str, transform, size: int, resampling: Resampling, nodata: float | None = 0) -> np.ndarray:
    """Warp one remote raster band onto the target grid.

    nodata=0 is right for Sentinel-2 (0 = no data) but WRONG for Hansen, where 0 is a real value
    ("no loss" / "0 % tree cover"), so Hansen layers are read with nodata=None.
    """
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="3",
                      GDAL_HTTP_RETRY_DELAY="1", GDAL_HTTP_TIMEOUT="60",
                      GDAL_HTTP_CONNECTTIMEOUT="20", VSI_CACHE="TRUE"):
        with rasterio.open(href) as src:
            kw = {} if nodata is None else {"nodata": nodata}
            with WarpedVRT(src, crs=DST_CRS, transform=transform, width=size, height=size,
                           resampling=resampling, **kw) as vrt:
                return vrt.read(1)


def scene_stack(item, transform, size: int) -> np.ndarray | None:
    """Return (10, H, W) float32 for one scene with clouds masked as NaN, or None if unusable."""
    try:
        return _scene_stack(item, transform, size)
    except Exception as e:  # a single bad/slow scene must not kill the composite
        print(f"    skipped {item.id}: {e}", flush=True)
        return None


def _scene_stack(item, transform, size: int) -> np.ndarray | None:
    scl = read_to_grid(item.assets["SCL"].href, transform, size, Resampling.nearest)
    good = ~np.isin(scl, BAD_SCL)
    if good.mean() < 0.05:
        return None
    baseline = float(item.properties.get("s2:processing_baseline", "0") or 0)
    offset = 1000.0 if baseline >= 4.0 else 0.0
    bands = []
    for a in ASSETS:
        res = Resampling.bilinear if a in ("B11", "B12") else Resampling.nearest
        dn = read_to_grid(item.assets[a].href, transform, size, res).astype(np.float32)
        bands.append(np.clip(dn - offset, 0, None) / 10000.0)
    arr = np.stack(bands)
    arr[:, ~good] = np.nan
    return add_indices(arr)


# Composite windows. "summer" = how the model was trained (leaf-on, Europe).
# "dry" = Nov (previous year) - Feb, for monsoon regions such as Northeast India where Jun-Aug is cloud-covered.
SEASONS = {
    "summer": {"label": "Jun-Aug", "window": lambda y: (f"{y}-06-01", f"{y}-08-31"),
               # Hansen loss years that happen between the two composites
               "loss_years": lambda ya, yb: (ya + 1, yb)},
    "dry": {"label": "Nov-Feb", "window": lambda y: (f"{y - 1}-11-01", f"{y}-02-28"),
            "loss_years": lambda ya, yb: (ya, yb - 1)},
}


def composite(lat, lon, year, size, season="summer", max_scenes=14, max_cloud=30):
    transform, bbox = target_grid(lat, lon, size)
    catalog = pystac_client.Client.open(STAC_URL, modifier=planetary_computer.sign_inplace)
    start, end = SEASONS[season]["window"](year)
    search = catalog.search(collections=["sentinel-2-l2a"], bbox=bbox, datetime=f"{start}/{end}",
                            query={"eo:cloud_cover": {"lt": max_cloud}})
    items = sorted(search.items(), key=lambda it: it.properties.get("eo:cloud_cover", 100))[:max_scenes]
    if not items:
        raise RuntimeError(f"No Sentinel-2 scenes found for {year} {start}..{end}")
    print(f"  {year}: {len(items)} scenes")
    with ThreadPoolExecutor(max_workers=6) as ex:
        stacks = [s for s in ex.map(lambda it: scene_stack(it, transform, size), items) if s is not None]
    if not stacks:
        raise RuntimeError(f"All scenes cloudy for {year}")
    with np.errstate(all="ignore"):
        comp = np.nanmedian(np.stack(stacks), axis=0).astype(np.float32)
    return comp, transform, len(stacks)


def hansen_tile(lat: float, lon: float) -> str:
    top = int(math.ceil(lat / 10.0) * 10)
    left = int(math.floor(lon / 10.0) * 10)
    ns = f"{abs(top):02d}{'N' if top >= 0 else 'S'}"
    ew = f"{abs(left):03d}{'E' if left >= 0 else 'W'}"
    return f"{ns}_{ew}"


def hansen_labels(lat, lon, transform, size, year_a, year_b, season="summer"):
    tile = hansen_tile(lat, lon)
    layers = {}
    for layer in ("treecover2000", "lossyear"):
        url = "/vsicurl/" + HANSEN_URL.format(layer=layer, tile=tile)
        layers[layer] = read_to_grid(url, transform, size, Resampling.nearest, nodata=None)
    forest2000 = layers["treecover2000"] >= 30
    ly = layers["lossyear"].astype(np.int16)
    # loss between the two composites (summer 2020->2024 gives 21..24, as in training)
    first, last = SEASONS[season]["loss_years"](year_a, year_b)
    loss = forest2000 & (ly >= first - 2000) & (ly <= last - 2000)
    lost_before = forest2000 & (ly > 0) & (ly < first - 2000)
    forest_at_a = forest2000 & ~lost_before
    return loss.astype(np.uint8), forest_at_a.astype(np.uint8)


def write_tif(path: Path, arr: np.ndarray, transform, dtype="float32", nodata=None, descriptions=None):
    arr = arr if arr.ndim == 3 else arr[None]
    profile = dict(driver="GTiff", height=arr.shape[1], width=arr.shape[2], count=arr.shape[0],
                   dtype=dtype, crs=DST_CRS, transform=transform, compress="deflate", nodata=nodata)
    with rasterio.open(path, "w", **profile) as dst:
        dst.write(arr.astype(dtype))
        if descriptions:
            for i, d in enumerate(descriptions, 1):
                dst.set_band_description(i, d)


def fetch_pair(pair_id, name, lat, lon, year_a, year_b, size, out_root: Path, labels_only=False,
               validated_region=None, season="summer"):
    out = out_root / pair_id
    out.mkdir(parents=True, exist_ok=True)
    old = json.loads((out / "meta.json").read_text()) if labels_only and (out / "meta.json").exists() else {}
    meta = {**old, "validated_region": validated_region,"id": pair_id, "name": name, "lat": lat, "lon": lon, "year_a": year_a, "year_b": year_b,
            "size_px": size, "crs": DST_CRS, "pixel_size_m": RES, "season": SEASONS[season]["label"],
            "source": "Sentinel-2 L2A via Microsoft Planetary Computer",
            "label_source": f"Hansen Global Forest Change {HANSEN_VERSION}"}
    for tag, year in (("before", year_a), ("after", year_b)):
        if labels_only:
            with rasterio.open(out / f"{tag}.tif") as src:
                transform = src.transform
            continue
        comp, transform, n = composite(lat, lon, year, size, season=season)
        meta[f"scenes_{tag}"] = n
        write_tif(out / f"{tag}.tif", comp, transform, descriptions=CHANNELS)
        valid = np.all(np.isfinite(comp[:6]), axis=0)
        Image.fromarray(rgb_preview(np.nan_to_num(comp), valid)).save(out / f"{tag}.png")
    loss, forest = hansen_labels(lat, lon, transform, size, year_a, year_b, season=season)
    meta["hansen_loss_years"] = list(SEASONS[season]["loss_years"](year_a, year_b))
    write_tif(out / "hansen_loss.tif", loss, transform, dtype="uint8")
    write_tif(out / "hansen_forest.tif", forest, transform, dtype="uint8")
    meta["hansen_loss_pixels"] = int(loss.sum())
    (out / "meta.json").write_text(json.dumps(meta, indent=2))
    print(f"  saved {out}  (Hansen loss pixels: {int(loss.sum())})")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--id", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--lat", type=float, required=True)
    ap.add_argument("--lon", type=float, required=True)
    ap.add_argument("--year-a", type=int, default=2020)
    ap.add_argument("--year-b", type=int, default=2024)
    ap.add_argument("--size", type=int, default=512, help="tile edge in pixels (10 m each)")
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[2] / "data" / "pairs"))
    ap.add_argument("--labels-only", action="store_true", help="only refresh Hansen labels")
    ap.add_argument("--validated", choices=["yes", "no"], default=None,
                    help="is this region inside the model's validated domain (European temperate forest)?")
    ap.add_argument("--season", choices=list(SEASONS), default="summer")
    a = ap.parse_args()
    print(f"Fetching {a.name} ({a.lat}, {a.lon}) {a.year_a} -> {a.year_b}", flush=True)
    validated = None if a.validated is None else a.validated == "yes"
    fetch_pair(a.id, a.name, a.lat, a.lon, a.year_a, a.year_b, a.size, Path(a.out),
               labels_only=a.labels_only, validated_region=validated, season=a.season)


if __name__ == "__main__":
    main()
