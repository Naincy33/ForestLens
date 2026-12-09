"""Build analytics, map layers, the vulnerability model and recommendations for all analysed sites.

    python ml/build_insights.py            # all sites in data/pairs
Outputs: data/pairs/<site>/result/insights.json + result/layers/*.png, data/risk/{summary.json,risk_model.joblib}
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ml"))

from forestlens.insights import build_site_layers  # noqa: E402
from forestlens.risk import action_summary, predict_site, recommendations, train_and_predict  # noqa: E402

DATA = Path(os.environ.get("FORESTLENS_DATA", ROOT / "data" / "pairs"))
RISK_DIR = DATA.parent / "risk"


def in_northeast(meta: dict) -> bool:
    return 20.6 <= meta.get("lat", 0) <= 29.9 and 87.4 <= meta.get("lon", 0) <= 98.2


def write_insights(pair_dir: Path, risk: dict | None) -> dict:
    meta = json.loads((pair_dir / "meta.json").read_text())
    result = json.loads((pair_dir / "result" / "result.json").read_text())
    ins = build_site_layers(pair_dir)
    if risk:
        ins["risk"] = risk
        ins["layers"]["risk"] = risk["layer"]
    ins["recommendations"] = recommendations(ins, risk, result)
    ins["action_summary"] = action_summary(meta["name"], ins, risk, ins["recommendations"])
    (pair_dir / "result" / "insights.json").write_text(json.dumps(ins, indent=1))
    return ins


def build_one(pair_dir: Path) -> dict:
    """For a single new site: layers + risk from the saved model (no retraining)."""
    meta = json.loads((pair_dir / "meta.json").read_text())
    risk = None
    if in_northeast(meta):
        build_site_layers(pair_dir)  # caches context rasters used by the risk features
        risk = predict_site(pair_dir, RISK_DIR)
    return write_insights(pair_dir, risk)


def main():
    sites = [p for p in sorted(DATA.iterdir()) if (p / "result" / "result.json").exists()]
    ne = [p for p in sites if in_northeast(json.loads((p / "meta.json").read_text()))]
    print(f"{len(sites)} sites, {len(ne)} in Northeast India")
    for p in sites:  # context rasters + layers first (network, cached)
        build_site_layers(p)
        print("  layers", p.name, flush=True)
    out = train_and_predict(ne, RISK_DIR)
    s = out["summary"]
    print("temporal AUC", s["temporal_validation"]["auc"], "| capture top25%", s["temporal_validation"]["capture_top25"],
          "| spatial AUC", s["spatial_validation"]["mean_auc"])
    print("loss rate by zone", s["temporal_validation"]["loss_rate_by_zone"])
    print("importance", [(d["feature"], d["importance"]) for d in s["importance"][:5]])
    for p in sites:
        ins = write_insights(p, out["sites"].get(p.name))
        print("  insights", p.name, "|", ins["action_summary"][:150], flush=True)


if __name__ == "__main__":
    main()
