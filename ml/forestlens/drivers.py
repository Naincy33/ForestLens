"""Rule-based estimate of the PROBABLE drivers of detected forest loss.

This is an evidence-based heuristic, not a trained driver classifier. For each detected loss patch it looks at:
  1. What the land became, from Impact Observatory 10 m annual land cover (Esri/IO LULC v02, Planetary Computer):
     built area, bare ground, crops, rangeland (grass/shrub), water, or still trees.
  2. A burn signal: drop in the Normalized Burn Ratio between the two dates (dNBR > 0.27 is a moderate burn).
  3. Patch shape and size: large rectangular blocks suggest plantations or commercial clearing; many small irregular
     patches in hills suggest shifting cultivation.
  4. Region context: Northeast India, where shifting cultivation (jhum) is the dominant documented driver.
"""
from __future__ import annotations

import numpy as np
import planetary_computer
import pystac_client
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform as warp_transform
from scipy import ndimage

from .fetch import STAC_URL, read_to_grid

LULC = {1: "water", 2: "trees", 4: "flooded vegetation", 5: "crops", 7: "built area", 8: "bare ground",
        9: "snow/ice", 10: "clouds", 11: "rangeland (grass/shrub)"}
MIN_PATCH_PX = 8
BURN_DNBR = 0.27

DRIVER_INFO = {
    "jhum": ("Shifting cultivation (jhum)",
             "Cleared plots turned to grass/shrub or crops, small and irregular, in the hills of Northeast India."),
    "jhum_fire": ("Shifting cultivation with burning (slash-and-burn)",
                  "Cleared plots with a strong burn signal (dNBR) that turned to grass/shrub or crops."),
    "fire": ("Forest fire", "Strong burn signal while the land is still classed as trees or shrub."),
    "agriculture": ("Agricultural expansion", "Former forest now classed as cropland."),
    "plantation": ("Plantation / commercial clearing",
                   "Large, regular-shaped blocks now crops or open land (e.g. tea, rubber, areca, oil palm)."),
    "infrastructure": ("Settlement / infrastructure expansion", "Former forest now classed as built area."),
    "mining": ("Mining, quarrying or landslide", "Former forest now bare ground (soil or rock)."),
    "river": ("River erosion / flooding", "Former forest now water or flooded vegetation."),
    "clearing": ("Clearing to grass/shrub (pasture or fallow)",
                 "Former forest now grass/shrub without a burn signal, outside a shifting-cultivation region."),
    "logging": ("Clear-cut / timber harvest",
                "Strong canopy loss with bright soil or debris; the annual land-cover map still shows trees, so the cut is recent."),
    "degradation": ("Degradation / selective logging",
                    "Canopy damage detected but the land is still mostly classed as trees."),
    "uncertain": ("Uncertain", "Land cover after the change is cloud or unclassified."),
}


def in_northeast_india(lat: float, lon: float) -> bool:
    return 21.5 <= lat <= 29.6 and 88.0 <= lon <= 97.5


def _lulc_grid(lat, lon, year, transform, shape, cache_path):
    if cache_path.exists():
        with rasterio.open(cache_path) as src:
            return src.read(1), int(src.tags().get("year", year))
    catalog = pystac_client.Client.open(STAC_URL, modifier=planetary_computer.sign_inplace)
    year = max(2017, min(year, 2023))  # IO LULC v02 covers 2017-2023
    d = 0.02
    items = [it for it in catalog.search(collections=["io-lulc-annual-v02"], bbox=[lon - d, lat - d, lon + d, lat + d],
                                         datetime=f"{year}-01-01/{year}-12-31").items() if it.id.endswith(str(year))]
    if not items:
        raise RuntimeError("no land-cover tile")
    arr = read_to_grid(items[0].assets["data"].href, transform, shape[0], Resampling.nearest, nodata=None)
    with rasterio.open(cache_path, "w", driver="GTiff", height=shape[0], width=shape[1], count=1, dtype="uint8",
                       crs="EPSG:3857", transform=transform, compress="deflate") as dst:
        dst.write(arr.astype("uint8")[None])
        dst.update_tags(year=str(year))
    return arr, year


def classify_patch(lulc_counts: dict[int, int], dnbr: float, after_brightness: float, ndvi_drop: float,
                   area_ha: float, rectangularity: float, northeast: bool) -> str:
    total = sum(lulc_counts.values()) or 1
    share = {k: v / total for k, v in lulc_counts.items()}
    dominant = max(share, key=share.get) if share else 10
    # a burn scar is dark (charred); a fresh clear-cut also has a high dNBR but is bright (soil, debris)
    burned = dnbr > BURN_DNBR and after_brightness < 0.045
    strong_loss = ndvi_drop > 0.15
    if share.get(7, 0) >= 0.3:
        return "infrastructure"
    if dominant in (1, 4):
        return "river"
    if dominant == 8:
        return "mining"
    if dominant in (9, 10):
        return "uncertain"
    if dominant == 5:
        if area_ha >= 5 and rectangularity >= 0.8:
            return "plantation"
        if northeast:
            return "jhum_fire" if burned else "jhum"
        return "agriculture"
    if dominant == 11:
        if northeast:
            return "jhum_fire" if burned else "jhum"
        return "fire" if burned else "clearing"
    # land-cover map still says trees: change too recent for the annual map, or partial canopy loss
    if burned:
        return "fire"
    if strong_loss:
        return "jhum" if northeast else "logging"
    return "degradation"


def estimate_drivers(pair_dir, img_a, img_b, pred, valid, transform, crs, px_m2, lat, lon, year_b) -> dict:
    northeast = in_northeast_india(lat, lon)
    lulc, lulc_year = _lulc_grid(lat, lon, year_b, transform, pred.shape, pair_dir / "lulc_after.tif")
    dnbr = img_a[7] - img_b[7]  # NBR before - NBR after
    ndvi_drop = img_a[6] - img_b[6]
    visible_after = img_b[0:3].mean(axis=0)
    labels, n = ndimage.label(pred & valid, structure=np.ones((3, 3)))
    if n == 0:
        return {"patches": [], "summary": [], "lulc_year": lulc_year, "northeast_india": northeast,
                "method": __doc__.strip().splitlines()[0]}
    idx = np.arange(1, n + 1)
    sizes = ndimage.sum_labels(np.ones_like(labels), labels, idx)
    objs = ndimage.find_objects(labels)
    patches = []
    for lab, size, sl in zip(idx, sizes, objs):
        if size < MIN_PATCH_PX:
            continue
        m = labels[sl] == lab
        vals, counts = np.unique(lulc[sl][m], return_counts=True)
        lc = {int(v): int(c) for v, c in zip(vals, counts)}
        area_ha = float(size) * px_m2 / 1e4
        rect = float(size) / (m.shape[0] * m.shape[1])
        mean_dnbr = float(np.mean(dnbr[sl][m]))
        brightness = float(np.mean(visible_after[sl][m]))
        mean_ndvi_drop = float(np.mean(ndvi_drop[sl][m]))
        key = classify_patch(lc, mean_dnbr, brightness, mean_ndvi_drop, area_ha, rect, northeast)
        cy, cx = ndimage.center_of_mass(m)
        px_x, px_y = sl[1].start + cx, sl[0].start + cy
        x, y = transform * (px_x, px_y)
        (plon,), (plat,) = warp_transform(crs, "EPSG:4326", [x], [y])
        top = max(lc, key=lc.get)
        patches.append({"driver": key, "area_ha": round(area_ha, 2), "lat": round(plat, 5), "lon": round(plon, 5),
                        "dnbr": round(mean_dnbr, 3), "ndvi_drop": round(mean_ndvi_drop, 3), "now_land_cover": LULC.get(top, "unknown"),
                        "rectangularity": round(rect, 2)})
    total = sum(p["area_ha"] for p in patches) or 1.0
    agg: dict[str, dict] = {}
    for p in patches:
        a = agg.setdefault(p["driver"], {"area_ha": 0.0, "patches": 0})
        a["area_ha"] += p["area_ha"]
        a["patches"] += 1
    summary = sorted(({"key": k, "label": DRIVER_INFO[k][0], "evidence": DRIVER_INFO[k][1],
                       "area_ha": round(v["area_ha"], 2), "share_percent": round(100 * v["area_ha"] / total, 1),
                       "patches": v["patches"]} for k, v in agg.items()),
                     key=lambda d: -d["area_ha"])
    patches.sort(key=lambda p: -p["area_ha"])
    for p in patches:
        p["driver_label"] = DRIVER_INFO[p["driver"]][0]
    return {"summary": summary, "patches": patches[:15], "patch_count": len(patches), "lulc_year": lulc_year,
            "northeast_india": northeast,
            "method": "Rule-based estimate from Impact Observatory 10 m land cover after the change, burn signal "
                      "(dNBR) and patch shape. Probable drivers only, not verified on the ground."}
