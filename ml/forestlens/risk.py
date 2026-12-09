"""Forest vulnerability (risk) model + conservation recommendations.

Unit of analysis: 160 m x 160 m cells (16 x 16 px) inside each analysed site.
Features (all measured up to a reference year t, so they can be built for any year):
  forest share, tree cover 2000, past loss (all years up to t), recent loss (t-3..t) in the cell and within
  ~1 km, distance into the forest from the nearest non-forest, distance to recent loss, elevation, slope,
  distance to built-up area and share of open land (crops / grass-shrub) within ~1 km (Impact Observatory LULC).
Target: Hansen loss in the next 4 years (t+1..t+4) covers >= 2 % of the cell.

Validation (never presented as certainty):
  * temporal: train with t = 2015 (target 2016-19), test with t = 2019 (target 2020-23) on the same sites;
  * spatial: leave-one-site-out, each site predicted by a model that never saw it.
Final model: trained on t = 2015 and t = 2019, applied to t = 2023 -> relative vulnerability for 2024-2027.
Zones are relative ranks over all forested cells: Very High = top 10 %, High = next 15 %, Medium = next 25 %,
Low = remaining 50 %.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import joblib
import numpy as np
import rasterio
from PIL import Image
from rasterio.warp import transform as warp_transform
from scipy import ndimage
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import roc_auc_score

from .insights import CELL, _grid, _read1, dem_context, hansen_context, lulc_for_year, slope_deg

FEATURES = [
    ("forest_share", "Forest share in cell", "%"),
    ("tree_cover_2000", "Tree cover in 2000", "%"),
    ("past_loss", "Past forest loss (all years)", "% of cell"),
    ("recent_loss", "Recent loss (last 4 years)", "% of cell"),
    ("recent_loss_1km", "Recent loss within ~1 km", "% of area"),
    ("dist_nonforest", "Distance into forest", "m"),
    ("dist_recent_loss", "Distance to recent loss", "m"),
    ("elevation", "Elevation", "m"),
    ("slope", "Slope", "deg"),
    ("dist_builtup", "Distance to built-up area", "m"),
    ("open_land_1km", "Open land (crops/grass) within ~1 km", "% of area"),
]
FEATURE_KEYS = [f[0] for f in FEATURES]
FEATURE_LABELS = {k: lbl for k, lbl, _ in FEATURES}
FEATURE_UNITS = {k: u for k, _, u in FEATURES}
MIN_FOREST_SHARE = 0.2
TARGET_SHARE = 0.02
ZONE_NAMES = ["Non-forest", "Low", "Medium", "High", "Very High"]
ZONE_COLORS = {1: (46, 160, 67), 2: (242, 201, 76), 3: (242, 140, 40), 4: (217, 50, 40)}
CAP_M = 3000.0


def _cell_mean(a: np.ndarray) -> np.ndarray:
    n = a.shape[0] // CELL
    return a[: n * CELL, : n * CELL].reshape(n, CELL, n, CELL).mean(axis=(1, 3))


def _edt(mask_target: np.ndarray, ground_px: float) -> np.ndarray:
    """Distance (m) from every pixel to the nearest True pixel of mask_target (capped)."""
    if not mask_target.any():
        return np.full(mask_target.shape, CAP_M, np.float32)
    return np.minimum(ndimage.distance_transform_edt(~mask_target) * ground_px, CAP_M).astype(np.float32)


class SiteContext:
    """Static rasters for one site (cached on disk by insights.py)."""

    def __init__(self, pair_dir: Path):
        self.pair_dir = Path(pair_dir)
        meta = json.loads((self.pair_dir / "meta.json").read_text())
        self.meta = meta
        self.lat, self.lon = meta["lat"], meta["lon"]
        self.transform, self.crs, self.size = _grid(self.pair_dir)
        res = json.loads((self.pair_dir / "result" / "result.json").read_text())
        self.px_m2 = res["pixel_area_m2"]
        self.ground_px = math.sqrt(self.px_m2)
        self.lossyear, self.tc2000 = hansen_context(self.pair_dir, self.lat, self.lon, self.transform, self.size)
        from rasterio.transform import array_bounds
        from rasterio.warp import transform_bounds
        bbox = transform_bounds(self.crs, "EPSG:4326", *array_bounds(self.size, self.size, self.transform))
        self.dem = dem_context(self.pair_dir, bbox, self.transform, self.size)
        self.slope = slope_deg(self.dem, self.ground_px)
        self._lulc: dict[int, np.ndarray] = {}

    def lulc(self, year: int) -> np.ndarray:
        y = max(2017, min(2023, year))
        if y not in self._lulc:
            self._lulc[y], _ = lulc_for_year(self.pair_dir, self.lat, self.lon, y, self.transform, self.size)
        return self._lulc[y]

    def features(self, t: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Return (X cells x features, target or None-filled, forest_share grid) for reference year t."""
        ly, tc = self.lossyear, self.tc2000
        k = t - 2000
        forest2000 = tc >= 30
        past = forest2000 & (ly > 0) & (ly <= k)
        recent = forest2000 & (ly > k - 4) & (ly <= k)
        forest_t = forest2000 & ~past
        lulc = self.lulc(t)
        open_land = np.isin(lulc, [5, 8, 11])
        win = int(round(1000 / self.ground_px))
        f = {
            "forest_share": _cell_mean(forest_t.astype(np.float32)),
            "tree_cover_2000": _cell_mean(tc.astype(np.float32)),
            "past_loss": _cell_mean(past.astype(np.float32)) * 100,
            "recent_loss": _cell_mean(recent.astype(np.float32)) * 100,
            "recent_loss_1km": _cell_mean(ndimage.uniform_filter(recent.astype(np.float32), win)) * 100,
            "dist_nonforest": _cell_mean(_edt(~forest_t, self.ground_px)),
            "dist_recent_loss": _cell_mean(_edt(recent, self.ground_px)),
            "elevation": _cell_mean(self.dem),
            "slope": _cell_mean(self.slope),
            "dist_builtup": _cell_mean(_edt(lulc == 7, self.ground_px)),
            "open_land_1km": _cell_mean(ndimage.uniform_filter(open_land.astype(np.float32), win)) * 100,
        }
        f["forest_share"] = f["forest_share"] * 100
        X = np.stack([f[k_] for k_ in FEATURE_KEYS], axis=-1)  # (n, n, F)
        future = forest2000 & (ly > k) & (ly <= k + 4)
        y = _cell_mean(future.astype(np.float32)) >= TARGET_SHARE
        if k + 4 > 24:
            y = np.zeros_like(y)
        return X, y, f["forest_share"] / 100

    def cell_latlon(self, r: int, c: int) -> tuple[float, float]:
        x, y = self.transform * ((c + 0.5) * CELL, (r + 0.5) * CELL)
        (lon,), (lat,) = warp_transform(self.crs, "EPSG:4326", [x], [y])
        return round(lat, 5), round(lon, 5)


def _rf() -> RandomForestClassifier:
    return RandomForestClassifier(n_estimators=300, max_depth=10, min_samples_leaf=5,
                                  class_weight="balanced_subsample", n_jobs=-1, random_state=42)


def _stack(ctxs, t):
    Xs, ys, sid = [], [], []
    for i, c in enumerate(ctxs):
        X, y, fs = c.features(t)
        m = fs >= MIN_FOREST_SHARE
        Xs.append(X[m])
        ys.append(y[m])
        sid.append(np.full(int(m.sum()), i))
    return np.concatenate(Xs), np.concatenate(ys), np.concatenate(sid)


def _capture(prob: np.ndarray, y: np.ndarray, top: float) -> float:
    """Share of future-loss cells that fall in the top `top` fraction of risk scores."""
    if y.sum() == 0:
        return float("nan")
    cut = np.quantile(prob, 1 - top)
    return float((y & (prob >= cut)).sum() / y.sum())


def train_and_predict(pair_dirs: list[Path], out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    ctxs = [SiteContext(p) for p in pair_dirs]
    X15, y15, s15 = _stack(ctxs, 2015)
    X19, y19, s19 = _stack(ctxs, 2019)

    # temporal validation
    m_t = _rf().fit(X15, y15)
    p19 = m_t.predict_proba(X19)[:, 1]
    temporal = {
        "auc": round(float(roc_auc_score(y19, p19)), 3),
        "capture_top10": round(_capture(p19, y19, 0.10), 3),
        "capture_top25": round(_capture(p19, y19, 0.25), 3),
        "base_rate": round(float(y19.mean()), 3),
        "train": "features 2015 -> loss 2016-2019", "test": "features 2019 -> loss 2020-2023",
    }
    # observed loss rate by zone in the temporal test (zones are relative ranks)
    q = np.quantile(p19, [0.5, 0.75, 0.9])
    zt = 1 + (p19 >= q[0]).astype(int) + (p19 >= q[1]) + (p19 >= q[2])
    temporal["loss_rate_by_zone"] = {ZONE_NAMES[z]: round(float(y19[zt == z].mean()), 3) for z in (1, 2, 3, 4)}
    perm = permutation_importance(m_t, X19, y19, scoring="roc_auc", n_repeats=5, random_state=0, n_jobs=-1)

    # spatial validation: leave one site out
    loso = []
    for i, c in enumerate(ctxs):
        tr15, tr19 = s15 != i, s19 != i
        te = s19 == i
        if y19[te].sum() == 0 or y19[te].all():
            continue
        m = _rf().fit(np.concatenate([X15[tr15], X19[tr19]]), np.concatenate([y15[tr15], y19[tr19]]))
        pe = m.predict_proba(X19[te])[:, 1]
        loso.append({"site": c.pair_dir.name, "auc": round(float(roc_auc_score(y19[te], pe)), 3)})
    spatial = {"mean_auc": round(float(np.mean([l["auc"] for l in loso])), 3) if loso else None, "per_site": loso}

    # final model -> 2024-2027 vulnerability
    final = _rf().fit(np.concatenate([X15, X19]), np.concatenate([y15, y19]))
    joblib.dump(final, out_dir / "risk_model.joblib")
    preds = []
    for c in ctxs:
        X, _, fs = c.features(2023)
        preds.append((c, X, fs, final.predict_proba(X.reshape(-1, X.shape[-1]))[:, 1].reshape(fs.shape)))
    all_p = np.concatenate([p[fs >= MIN_FOREST_SHARE] for _, _, fs, p in preds])
    all_X = np.concatenate([X[fs >= MIN_FOREST_SHARE] for _, X, fs, _ in preds])
    thresholds = np.quantile(all_p, [0.5, 0.75, 0.9]).tolist()

    importance = sorted(
        ({"feature": k, "label": FEATURE_LABELS[k], "unit": FEATURE_UNITS[k],
          "importance": round(float(final.feature_importances_[i]), 4),
          "permutation_auc_drop": round(float(perm.importances_mean[i]), 4)}
         for i, k in enumerate(FEATURE_KEYS)), key=lambda d: -d["importance"])

    summary = {
        "model": "Random Forest (300 trees, depth 10, balanced classes)",
        "cell_size_m": 160, "features": [{"key": k, "label": l, "unit": u} for k, l, u in FEATURES],
        "target": "Hansen forest loss covering >= 2% of the cell in the next 4 years",
        "prediction_period": "2024-2027 (features up to 2023)",
        "zones": "Relative ranks over forested cells in all sites: Very High top 10%, High next 15%, "
                 "Medium next 25%, Low remaining 50%",
        "thresholds": [round(t, 4) for t in thresholds],
        "temporal_validation": temporal, "spatial_validation": spatial,
        "importance": importance, "n_cells": int(len(all_p)),
        "caveat": "Risk scores rank where loss is more likely based on past patterns. They are not certain "
                  "predictions and have not been checked in the field.",
    }
    sites = {}
    mean_all, std_all = all_X.mean(axis=0), all_X.std(axis=0) + 1e-6
    for c, X, fs, p in preds:
        sites[c.pair_dir.name] = _site_risk(c, X, fs, p, thresholds, importance, mean_all, std_all, all_X)
    summary["sites"] = {k: {kk: v[kk] for kk in ("zone_ha", "mean_score", "very_high_share")} for k, v in sites.items()}
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2))
    return {"summary": summary, "sites": sites}


def _zones(p: np.ndarray, fs: np.ndarray, thresholds) -> np.ndarray:
    z = 1 + (p >= thresholds[0]).astype(np.uint8) + (p >= thresholds[1]) + (p >= thresholds[2])
    z[fs < MIN_FOREST_SHARE] = 0
    return z.astype(np.uint8)


def _site_risk(c: SiteContext, X, fs, p, thresholds, importance, mean_all, std_all, all_X) -> dict:
    zone = _zones(p, fs, thresholds)
    cell_ha = c.px_m2 * CELL * CELL / 1e4
    zone_ha = {ZONE_NAMES[z]: round(float((zone == z).sum() * cell_ha), 1) for z in range(5)}
    forested = zone > 0
    # heat map PNG at pixel resolution (nearest upsampling of the cells)
    rgba = np.zeros(zone.shape + (4,), np.uint8)
    for z, col in ZONE_COLORS.items():
        rgba[zone == z] = (*col, 60 if z == 1 else 170 if z == 2 else 200)
    img = Image.fromarray(rgba, "RGBA").resize((c.size, c.size), Image.NEAREST)
    layers = c.pair_dir / "result" / "layers"
    layers.mkdir(parents=True, exist_ok=True)
    img.save(layers / "risk.png", optimize=True)
    # percentiles of each cell's feature values vs the whole region (for click explanations)
    pct = np.zeros(X.shape, np.uint8)
    for i in range(X.shape[-1]):
        srt = np.sort(all_X[:, i])
        pct[..., i] = (np.searchsorted(srt, X[..., i]) / max(len(srt), 1) * 100).clip(0, 100)
    np.savez_compressed(c.pair_dir / "result" / "risk_grid.npz", zone=zone, prob=p.astype(np.float32),
                        features=X.astype(np.float32), percentiles=pct,
                        feature_names=np.array([FEATURE_LABELS[k] for k in FEATURE_KEYS]))
    # main factors for this site: importance x how unusual the site's high-risk cells are
    sel = zone >= 3 if (zone >= 3).any() else forested
    site_mean = X[sel].mean(axis=0) if sel.any() else mean_all
    zscore = (site_mean - mean_all) / std_all
    imp = {d["feature"]: d["importance"] for d in importance}
    factors = sorted(({"feature": k, "label": FEATURE_LABELS[k], "unit": FEATURE_UNITS[k],
                       "site_value": round(float(site_mean[i]), 1), "region_value": round(float(mean_all[i]), 1),
                       "direction": "higher" if zscore[i] > 0 else "lower",
                       "weight": round(float(imp[k] * abs(zscore[i])), 4)}
                      for i, k in enumerate(FEATURE_KEYS)), key=lambda d: -d["weight"])[:4]
    # top cells for field checks
    order = np.argsort(np.where(forested, p, -1).ravel())[::-1][:5]
    hotspots = []
    for idx in order:
        r, cc = divmod(int(idx), zone.shape[1])
        if zone[r, cc] < 3:
            continue
        lat, lon = c.cell_latlon(r, cc)
        hotspots.append({"lat": lat, "lon": lon, "score": round(float(p[r, cc]), 3), "zone": ZONE_NAMES[zone[r, cc]],
                         "recent_loss_1km": round(float(X[r, cc, FEATURE_KEYS.index("recent_loss_1km")]), 1)})
    recent_i, past_i = FEATURE_KEYS.index("recent_loss"), FEATURE_KEYS.index("past_loss")
    repeated = forested & (X[..., recent_i] > 2) & (X[..., past_i] - X[..., recent_i] > 2)
    edge_near = forested & (zone >= 3) & ((X[..., FEATURE_KEYS.index("dist_builtup")] < 500)
                                          | (X[..., FEATURE_KEYS.index("open_land_1km")] > 25))
    fragmented = forested & (fs < 0.6)
    return {
        "zone_ha": zone_ha,
        "mean_score": round(float(p[forested].mean()), 3) if forested.any() else 0.0,
        "very_high_share": round(float((zone == 4).sum() / max(forested.sum(), 1)), 3),
        "factors": factors,
        "hotspots": hotspots,
        "repeated_loss_ha": round(float(repeated.sum() * cell_ha), 1),
        "edge_pressure_ha": round(float(edge_near.sum() * cell_ha), 1),
        "fragmented_ha": round(float(fragmented.sum() * cell_ha), 1),
        "layer": f"/files/{c.pair_dir.name}/result/layers/risk.png",
    }


def predict_site(pair_dir: Path, model_dir: Path) -> dict | None:
    """Apply the saved model to a new site (used after /api/fetch)."""
    model_path, summary_path = model_dir / "risk_model.joblib", model_dir / "summary.json"
    if not model_path.exists():
        return None
    model = joblib.load(model_path)
    summary = json.loads(summary_path.read_text())
    c = SiteContext(pair_dir)
    X, _, fs = c.features(2023)
    p = model.predict_proba(X.reshape(-1, X.shape[-1]))[:, 1].reshape(fs.shape)
    flat = X[fs >= MIN_FOREST_SHARE]
    if not len(flat):
        flat = X.reshape(-1, X.shape[-1])
    return _site_risk(c, X, fs, p, summary["thresholds"], summary["importance"], flat.mean(axis=0),
                      flat.std(axis=0) + 1e-6, flat)


# ------------------------------------------------------------------------------------------------ recommendations
def recommendations(insight: dict, risk: dict | None, result: dict) -> list[dict]:
    recs = []
    drivers = {d["key"]: d for d in (result.get("drivers") or {}).get("summary", [])}
    if risk:
        vh, hi = risk["zone_ha"].get("Very High", 0), risk["zone_ha"].get("High", 0)
        if vh + hi > 0:
            recs.append({
                "type": "field_verification", "priority": "High" if vh > 20 else "Medium",
                "title": "Field-verify high-risk zones",
                "action": "Send a field team or request high-resolution imagery for the top-ranked cells first.",
                "evidence": [f"{vh} ha Very High and {hi} ha High vulnerability (2024-2027 ranking)",
                             f"Top cell risk score {risk['hotspots'][0]['score']}" if risk["hotspots"] else ""],
                "locations": risk["hotspots"][:3],
            })
        if risk["repeated_loss_ha"] > 0:
            recs.append({
                "type": "frequent_review", "priority": "High" if risk["repeated_loss_ha"] > 50 else "Medium",
                "title": "Review satellite imagery every season",
                "action": "Re-run change detection each dry season (Nov-Feb) instead of every few years.",
                "evidence": [f"{risk['repeated_loss_ha']} ha of forest cells lost canopy both before 2019 and in 2020-2023"],
                "locations": [],
            })
        if risk["edge_pressure_ha"] > 0:
            recs.append({
                "type": "edge_monitoring", "priority": "Medium",
                "title": "Watch forest edges near settlements and farmland",
                "action": "Monitor high-risk forest within 500 m of built-up land or next to open farmland.",
                "evidence": [f"{risk['edge_pressure_ha']} ha of High/Very High cells near built-up land or open land",
                             f"{insight['builtup_ha']} ha built-up area mapped in the tile"],
                "locations": [],
            })
    fire_ha = sum(drivers[k]["area_ha"] for k in ("fire", "jhum_fire") if k in drivers)
    if insight["burn_scar_ha"] > 1 or fire_ha > 1:
        recs.append({
            "type": "fire", "priority": "High" if insight["burn_scar_ha"] > 20 else "Medium",
            "title": "Fire preparedness and early warning",
            "action": "Alert local fire watch and community groups before the fire season (Jan-Apr in Northeast India); check burn scars on the map.",
            "evidence": [f"{insight['burn_scar_ha']} ha burn scars (dNBR > 0.27) between the two dates",
                         f"{round(fire_ha, 1)} ha of detected loss attributed to fire or slash-and-burn" if fire_ha else ""],
            "locations": [],
        })
    degr = drivers.get("degradation", {}).get("area_ha", 0)
    frag = risk["fragmented_ha"] if risk else 0
    if degr > 2 or frag > 20:
        recs.append({
            "type": "restoration", "priority": "Medium" if degr > 10 else "Low",
            "title": "Assess degraded and fragmented forest for restoration",
            "action": "Check partly-cleared and fragmented patches for natural regeneration or assisted restoration.",
            "evidence": [f"{round(degr, 1)} ha of loss looks like degradation / partial canopy loss",
                         f"{frag} ha of forest cells are fragmented (20-60% forest)" if frag else ""],
            "locations": [],
        })
    jhum = sum(drivers[k]["share_percent"] for k in ("jhum", "jhum_fire") if k in drivers)
    if jhum >= 40:
        recs.append({
            "type": "community", "priority": "Medium",
            "title": "Work with communities on shifting cultivation cycles",
            "action": "Engage village councils on longer fallow periods and fire lines around jhum plots.",
            "evidence": [f"{round(jhum, 1)}% of detected loss looks like shifting cultivation (jhum)"],
            "locations": [],
        })
    order = {"High": 0, "Medium": 1, "Low": 2}
    for r in recs:
        r["evidence"] = [e for e in r["evidence"] if e]
    return sorted(recs, key=lambda r: order[r["priority"]])


def action_summary(name: str, insight: dict, risk: dict | None, recs: list[dict]) -> str:
    f = insight["forest"]
    parts = [f"{name}: {f['loss_ha']} ha forest loss and {f['gain_ha']} ha candidate regrowth "
             f"({f['net_change_percent']}% net) between {insight['periods']['t1']} and {insight['periods']['t2']}."]
    if risk:
        parts.append(f"{risk['zone_ha'].get('Very High', 0)} ha ranked Very High vulnerability for 2024-2027.")
    if recs:
        parts.append("Priority: " + "; ".join(r["title"].lower() for r in recs[:3]) + ".")
    return " ".join(parts)
