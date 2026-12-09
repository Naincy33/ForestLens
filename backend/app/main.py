"""ForestLens API: serves forest change detection results to the React dashboard.

Run (from the backend folder):
    .venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import json
import re
import shutil
import sys
import uuid
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ml"))

import rasterio  # noqa: E402
from forestlens.fetch import fetch_pair  # noqa: E402
from forestlens.inference import analyze_pair, default_threshold  # noqa: E402
from forestlens.insights import inspect_point  # noqa: E402
from build_insights import build_one  # noqa: E402

DATA_DIR = Path(__import__("os").environ.get("FORESTLENS_DATA", ROOT / "data" / "pairs"))
DATA_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_MB = 200

app = FastAPI(title="ForestLens API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/files", StaticFiles(directory=DATA_DIR), name="files")


class AnalyzeRequest(BaseModel):
    pair_id: str
    threshold: float | None = Field(None, ge=0.05, le=0.95)
    force: bool = False


class FetchRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    lat: float = Field(..., ge=-60, le=75)
    lon: float = Field(..., ge=-180, le=180)
    year_a: int = Field(2020, ge=2017, le=2025)
    year_b: int = Field(2024, ge=2018, le=2025)
    size: int = Field(512, ge=256, le=1024)
    season: Literal["summer", "dry"] = "summer"  # dry = Nov-Feb, for monsoon regions


def _pair_dir(pair_id: str) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pair_id):
        raise HTTPException(400, "Invalid pair id")
    d = DATA_DIR / pair_id
    if not (d / "before.tif").exists() or not (d / "after.tif").exists():
        raise HTTPException(404, f"Pair '{pair_id}' not found")
    return d


def _meta(d: Path) -> dict:
    p = d / "meta.json"
    meta = json.loads(p.read_text()) if p.exists() else {"id": d.name, "name": d.name}
    meta["id"] = d.name
    meta["has_result"] = (d / "result" / "result.json").exists()
    meta["thumbnail_url"] = f"/files/{d.name}/after.png" if (d / "after.png").exists() else None
    if meta["has_result"]:  # small summary so the map can draw markers without running the model
        r = json.loads((d / "result" / "result.json").read_text())
        drivers = (r.get("drivers") or {}).get("summary") or []
        meta.update({
            "bounds": r.get("bounds"),
            "forest_loss_percent": r.get("forest_loss_percent"),
            "forest_loss_area_ha": r.get("forest_loss_area_ha"),
            "f1": (r.get("metrics_vs_hansen") or {}).get("f1"),
            "top_driver": drivers[0]["label"] if drivers else None,
        })
    ip = d / "result" / "insights.json"
    if ip.exists():
        ins = json.loads(ip.read_text())
        risk = ins.get("risk") or {}
        meta.update({
            "has_insights": True,
            "risk_mean_score": risk.get("mean_score"),
            "risk_very_high_ha": (risk.get("zone_ha") or {}).get("Very High"),
            "risk_high_ha": (risk.get("zone_ha") or {}).get("High"),
            "gain_ha": ins["forest"]["gain_ha"],
            "net_change_percent": ins["forest"]["net_change_percent"],
        })
    return meta


def _response(d: Path, result: dict) -> dict:
    meta = _meta(d)
    base = f"/files/{d.name}/result"
    validated = meta.get("validated_region")
    return {
        **result,
        "pair_id": d.name,
        "location": meta.get("name", d.name),
        "lat": meta.get("lat"),
        "lon": meta.get("lon"),
        "years": [meta.get("year_a"), meta.get("year_b")],
        "season": meta.get("season"),
        "validated_region": validated,
        "before_url": f"{base}/before.png",
        "after_url": f"{base}/after.png",
        "mask_url": f"{base}/mask.png",
        "overlay_url": f"{base}/overlay.png",
        "comparison_url": f"{base}/comparison.png" if (d / "result" / "comparison.png").exists() else None,
        "probability_url": f"{base}/probability.png",
        "mask_geotiff_url": f"{base}/mask.tif",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "default_threshold": default_threshold()}


@app.get("/api/pairs")
def list_pairs():
    pairs = [_meta(d) for d in DATA_DIR.iterdir()
             if d.is_dir() and (d / "before.tif").exists() and (d / "after.tif").exists()]
    # validated-region demo sites first (best results), then untested, then uploads; Ukraine leads
    order = {True: 0, False: 1, None: 2}
    pairs.sort(key=lambda p: (order.get(p.get("validated_region"), 2), not p["id"].startswith("ukraine"), p["name"]))
    return {"pairs": pairs}


@app.get("/api/insights/{pair_id}")
async def get_insights(pair_id: str):
    """Analytics, map layers, vulnerability and recommendations for one site (built on first request)."""
    d = _pair_dir(pair_id)
    p = d / "result" / "insights.json"
    if not p.exists():
        if not (d / "result" / "result.json").exists():
            raise HTTPException(404, "Not analyzed yet; POST /api/analyze first")
        try:
            await run_in_threadpool(build_one, d)
        except Exception as e:  # network or data issue
            raise HTTPException(503, f"Could not build insights: {e}")
    return json.loads(p.read_text())


@app.get("/api/risk/summary")
def risk_summary():
    """Vulnerability model: validation, feature importance and per-site zone areas."""
    p = DATA_DIR.parent / "risk" / "summary.json"
    if not p.exists():
        raise HTTPException(404, "Risk model not built yet; run ml/build_insights.py")
    s = json.loads(p.read_text())
    names = {d.name: _meta(d).get("name", d.name) for d in DATA_DIR.iterdir() if d.is_dir()}
    for k, v in s.get("sites", {}).items():
        v["name"] = names.get(k, k)
    return s


@app.get("/api/inspect/{pair_id}")
def inspect(pair_id: str, lat: float, lon: float):
    """Class, change status and metadata of the pixel at lat/lon inside a site."""
    d = _pair_dir(pair_id)
    if not (d / "result" / "layers" / "inspect.npz").exists():
        raise HTTPException(404, "No layers for this site yet; GET /api/insights first")
    out = inspect_point(d, lat, lon)
    if out is None:
        raise HTTPException(404, "Point is outside this site")
    out.update({"pair_id": pair_id, "lat": lat, "lon": lon})
    return out


@app.get("/api/results/{pair_id}")
def get_result(pair_id: str):
    d = _pair_dir(pair_id)
    p = d / "result" / "result.json"
    if not p.exists():
        raise HTTPException(404, "Not analyzed yet; POST /api/analyze first")
    return _response(d, json.loads(p.read_text()))


@app.post("/api/analyze")
async def analyze(req: AnalyzeRequest):
    d = _pair_dir(req.pair_id)
    cached = d / "result" / "result.json"
    if cached.exists() and not req.force and req.threshold is None:
        return _response(d, json.loads(cached.read_text()))
    try:
        result = await run_in_threadpool(analyze_pair, d, None, req.threshold)
    except ValueError as e:
        raise HTTPException(422, str(e))
    return _response(d, result)


@app.post("/api/fetch")
async def fetch_and_analyze(req: FetchRequest):
    """Download a new Sentinel-2 pair for any location (takes ~1-3 minutes), then analyze it."""
    if req.year_b <= req.year_a:
        raise HTTPException(400, "year_b must be after year_a")
    slug = re.sub(r"[^a-z0-9]+", "_", req.name.lower()).strip("_")[:30] or "site"
    pair_id = f"{slug}_{req.year_a}_{req.year_b}_{uuid.uuid4().hex[:6]}"
    try:
        d = await run_in_threadpool(fetch_pair, pair_id, req.name, req.lat, req.lon,
                                    req.year_a, req.year_b, req.size, DATA_DIR, False, None, req.season)
        result = await run_in_threadpool(analyze_pair, d)
    except RuntimeError as e:
        shutil.rmtree(DATA_DIR / pair_id, ignore_errors=True)
        raise HTTPException(422, str(e))
    try:  # layers + vulnerability for the new site (uses the saved model, no retraining)
        await run_in_threadpool(build_one, d)
    except Exception:
        pass
    return _response(d, result)


async def _save_upload(upload: UploadFile, dest: Path):
    size = 0
    with dest.open("wb") as f:
        while chunk := await upload.read(1 << 20):
            size += len(chunk)
            if size > MAX_UPLOAD_MB * 1024 * 1024:
                raise HTTPException(413, f"File larger than {MAX_UPLOAD_MB} MB")
            f.write(chunk)
    try:
        with rasterio.open(dest) as src:
            if src.count not in (6, 10):
                raise HTTPException(422, f"{upload.filename}: expected 6 bands (B2,B3,B4,B8,B11,B12) "
                                         f"or 10 bands, got {src.count}")
            if src.crs is None:
                raise HTTPException(422, f"{upload.filename}: GeoTIFF has no CRS")
    except rasterio.errors.RasterioIOError:
        raise HTTPException(422, f"{upload.filename}: not a readable GeoTIFF")


@app.post("/api/upload")
async def upload_pair(before: UploadFile = File(...), after: UploadFile = File(...),
                      name: str = Form("Uploaded pair"), year_a: int | None = Form(None),
                      year_b: int | None = Form(None)):
    """Upload two co-registered Sentinel-2 GeoTIFFs (6 bands B2,B3,B4,B8,B11,B12) and analyze them."""
    pair_id = f"upload_{uuid.uuid4().hex[:10]}"
    d = DATA_DIR / pair_id
    d.mkdir(parents=True)
    try:
        await _save_upload(before, d / "before.tif")
        await _save_upload(after, d / "after.tif")
        (d / "meta.json").write_text(json.dumps({"id": pair_id, "name": name[:80], "year_a": year_a,
                                                  "year_b": year_b, "source": "user upload",
                                                  "validated_region": None}))
        result = await run_in_threadpool(analyze_pair, d)
    except HTTPException:
        shutil.rmtree(d, ignore_errors=True)
        raise
    except ValueError as e:
        shutil.rmtree(d, ignore_errors=True)
        raise HTTPException(422, str(e))
    return _response(d, result)
