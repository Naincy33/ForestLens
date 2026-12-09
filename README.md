# ForestLens

Forest change detection from two Sentinel-2 images of the same place at two dates.

- **Model:** pretrained Attention Siamese U-Net (ONNX) from
  [Moriae/ukraine-forest-change-detection](https://huggingface.co/Moriae/ukraine-forest-change-detection)
  ([code](https://github.com/Moriae1337/satellite-forest-change-detection)). It was trained on Ukrainian forests
  and validated in Germany and Sweden. **We did not train it.**
- **Data:** Sentinel-2 L2A from Microsoft Planetary Computer (free, no account). Images are June–August composites
  with SCL cloud masking, matching how the model was trained. Northeast India uses November–February composites
  (the monsoon makes June–August too cloudy).
- **Reference labels:** Hansen Global Forest Change 2024 v1.12. These are ~30 m, so results are an approximate check.

## Run locally (Windows)

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -r backend\requirements.txt
backend\.venv\Scripts\python ml\download_model.py        # 63 MB ONNX model
backend\.venv\Scripts\python ml\setup_demo_pairs.py      # demo sites, ~1-2 min each
backend\.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The website has two tabs:

- **Northeast Forest Map:** satellite map of the 8 Northeast states with a risk marker per analysed site
  (red ≥ 5 % forest lost, orange 2–5 %, yellow < 2 %). Click a site to zoom in: the before, after, detected-loss or
  vs-Hansen image is laid on the map at its real location, loss patches are coloured by probable driver, and a side
  panel shows a before/after swipe and the driver breakdown. **Analyse a new spot** runs the model on any point you
  click (dry season, 2020 → 2024).
- **Change Analysis:** the full viewer for any site, with accuracy, threshold re-run and uploads.
To point the website at a deployed backend, set `VITE_API_URL` (see `frontend/.env.example`).

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/pairs` | List image pairs |
| POST | `/api/analyze` `{pair_id, threshold?}` | Run the model and return stats plus image URLs |
| POST | `/api/fetch` `{name, lat, lon, year_a, year_b}` | Download a new pair for any location (~1 min), then analyse it |
| POST | `/api/upload` (form: `before`, `after` GeoTIFF, 6 bands B2,B3,B4,B8,B11,B12) | Analyse your own pair |
| GET | `/files/...` | Result PNGs and the mask GeoTIFF |

## How results are calculated

- **Model input:** per date, 6 bands as reflectance plus NDVI, NBR, NDMI and NBR2 (10 channels). The image is
  processed in 256×256 tiles with blended overlap.
- **Loss mask:** pixels with change probability ≥ 0.40, the threshold chosen on the model's validation set.
- **Forest loss %** = loss pixels inside forest ÷ forest pixels at the first date. Forest = Hansen tree cover 2000
  ≥ 30 % minus earlier loss; for uploads without labels, NDVI > 0.6.
- **Area** = pixels × true ground pixel area. EPSG:3857 pixels are scaled by cos²(latitude).
- **Accuracy:** Precision, Recall, F1 and IoU against Hansen loss for the years after the first date. A second score
  uses only Hansen loss with a visible NDVI drop, which is the label rule used in training.

## Probable drivers (rule-based, not a trained model)

For each detected loss patch (≥ 8 pixels) the backend estimates a probable reason from:

1. **What the land became:** Impact Observatory 10 m annual land cover (latest year ≤ 2023, from Planetary Computer):
   crops, grass/shrub, built area, bare ground, water or still trees.
2. **Burn signal:** drop in NBR (dNBR > 0.27) on a dark after-image means a burn scar; a bright one means a fresh cut.
3. **Shape and size:** large, near-rectangular blocks (≥ 5 ha) now crops suggest plantations.
4. **Region:** in Northeast India, open land in the hills is labelled shifting cultivation (jhum).

Labels: shifting cultivation (with or without burning), forest fire, agriculture, plantation, settlement/infrastructure,
mining/landslide, river erosion, clear-cut, clearing to grass/shrub, degradation. These are **estimates** from
indirect evidence and have not been checked on the ground. Code: `ml/forestlens/drivers.py`.

## Measured results (2020 → 2024, 512×512 px sites, threshold 0.40)

| Site | Region type | F1 vs Hansen | IoU vs Hansen | F1 (NDVI-confirmed labels) |
|---|---|---|---|---|
| Polissia, Ukraine | validated | 0.80 | 0.67 | 0.74 |
| Ljusdal, Sweden | validated | 0.54 | 0.37 | 0.63 |
| Harz, Germany | validated | 0.49 | 0.32 | 0.67 |
| Novo Progresso, Brazil | **untested** | 0.02 | 0.01 | 0.03 |

### Northeast India (dry-season composites, Nov 2019–Feb 2020 vs Nov 2023–Feb 2024, Hansen loss 2020–2023)

June–August is monsoon cloud in Northeast India, so these sites use dry-season composites. Each tile is centred on
the 5 km window with the most 2020–2023 Hansen loss inside the dashboard AOI. **Untested region and season** for
this model.

| Site | Model forest loss | Precision | Recall | F1 vs Hansen | IoU | F1 (NDVI-confirmed) |
|---|---|---|---|---|---|---|
| Garo Hills, Meghalaya | 8.18% (106.9 ha) | 0.62 | 0.30 | 0.41 | 0.25 | 0.58 |
| Dampa-Lushai, Mizoram | 3.15% (60.4 ha) | 0.85 | 0.21 | 0.33 | 0.20 | 0.63 |
| Dihing Patkai, Assam | 1.97% (36.4 ha) | 0.72 | 0.32 | 0.44 | 0.28 | 0.65 |
| Kaziranga-Karbi, Assam | 1.29% (19.6 ha) | 0.64 | 0.07 | 0.12 | 0.07 | 0.50 |
| West Jaintia Hills, Meghalaya | 8.45% (154.8 ha) | 0.59 | 0.41 | 0.48 | 0.32 | 0.54 |
| Churachandpur, Manipur | 3.94% (59.0 ha) | 0.63 | 0.21 | 0.31 | 0.19 | 0.47 |
| Dima Hasao, Assam | 3.35% (49.2 ha) | 0.63 | 0.12 | 0.20 | 0.11 | 0.48 |
| Lower Subansiri, Arunachal | 2.44% (42.5 ha) | 0.76 | 0.26 | 0.38 | 0.24 | 0.52 |
| Mon, Nagaland | 2.11% (33.9 ha) | 0.66 | 0.10 | 0.17 | 0.09 | 0.39 |
| Dhalai, Tripura | 0.49% (7.6 ha) | 0.58 | 0.02 | 0.03 | 0.02 | 0.26 |

When the model flags loss, it is usually right (precision 0.58–0.85). It misses much of the Hansen loss because
many shifting-cultivation (jhum) plots cleared in 2020–22 had regrown by early 2024, so they no longer look
cleared in the after image. Against loss that is still visible (NDVI-confirmed), F1 is 0.26–0.65 (0.47–0.65 on all but Tripura and Nagaland).

The model works well on clear-cuts in European temperate forest. In Harz it misses bark-beetle stands that were
already dead (brown) in 2020. It does **not** transfer to the Amazon site: much of the Hansen loss there is not
visible in summer composites, possibly degradation or understory fire.

## Analytics, vulnerability and recommendations

After the demo sites are analysed, build the extra layers and the risk model (about 5-10 min the first time,
mostly downloading Hansen, Copernicus DEM and land-cover tiles; cached afterwards):

```powershell
backend\.venv\Scripts\python ml\build_insights.py
```

- **Map layers per site** (`result/layers/*.png`): NDVI before/after/change, forest at each date, loss / candidate
  gain / stable forest, land use, built-up area (settlements), burn scars and the vulnerability heatmap. Roads come
  from the Esri transportation tile layer.
- **Candidate gain** = NDVI rise above 0.2 to over 0.65 on land that was not forest at the first date. It is a
  candidate only (`ml/forestlens/insights.py`).
- **Vulnerability model** (`ml/forestlens/risk.py`): Random Forest on 160 m cells with past and recent Hansen loss,
  distance to forest edge and recent loss, tree cover, elevation, slope, distance to built-up land and open land
  nearby. Validated on a later period (train 2015 -> test 2020-23 loss: AUC 0.69, Very High cells lost forest
  2.3x as often as Low cells) and on unseen sites (leave-one-site-out AUC 0.62). Zones are relative ranks for
  2024-2027, not certainties.
- **Recommendations**: rule-based actions (field verification, seasonal review, fire preparedness, restoration,
  edge monitoring, community engagement), each with the evidence that triggered it.

| Method | Path | What it does |
|---|---|---|
| GET | `/api/insights/{pair_id}` | Forest per period, gain, net change, loss history, data quality, layers, risk, recommendations |
| GET | `/api/risk/summary` | Model validation, feature importance, zone areas per site |
| GET | `/api/inspect/{pair_id}?lat=&lon=` | Class, change status and metadata of one clicked pixel |
