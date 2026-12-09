"""Download and analyse the four demo sites shown on the Live Analysis page.

Usage (from the repo root):  backend/.venv/Scripts/python ml/setup_demo_pairs.py
Takes about 1-2 minutes per site. Data: Sentinel-2 via Microsoft Planetary Computer, Hansen GFC labels.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ml"))

from forestlens.fetch import fetch_pair  # noqa: E402
from forestlens.inference import analyze_pair  # noqa: E402

# (id, name, lat, lon, inside the model's validated domain?, season)
# Northeast India tiles are centred on the 5 km window with the most 2020-2023 Hansen loss inside each
# dashboard AOI, and use dry-season (Nov-Feb) composites because Jun-Aug is monsoon cloud.
SITES = [
    ("ukraine_polissia", "Polissia, Ukraine", 51.30, 28.10, True, "summer"),
    ("harz", "Harz, Germany", 51.78, 10.62, True, "summer"),
    ("sweden_ljusdal", "Ljusdal, Sweden", 61.85, 16.05, True, "summer"),
    ("brazil_novo_progresso", "Novo Progresso, Brazil", -7.0, -55.6, False, "summer"),
    ("ne_kaziranga_karbi", "Kaziranga-Karbi, Assam", 26.3278, 93.2242, False, "dry"),
    ("ne_garo_hills", "Garo Hills, Meghalaya", 25.4932, 90.4132, False, "dry"),
    ("ne_dampa_lushai", "Dampa-Lushai, Mizoram", 23.5273, 92.2288, False, "dry"),
    ("ne_dihing_patkai", "Dihing Patkai, Assam", 27.1738, 95.6658, False, "dry"),
    ("ne_meghalaya_jaintia", "West Jaintia Hills, Meghalaya", 25.2462, 92.5038, False, "dry"),
    ("ne_manipur_churachandpur", "Churachandpur, Manipur", 24.1538, 93.4488, False, "dry"),
    ("ne_assam_dima_hasao", "Dima Hasao, Assam", 25.5788, 93.1187, False, "dry"),
    ("ne_arunachal_subansiri", "Lower Subansiri, Arunachal", 27.7788, 93.9187, False, "dry"),
    ("ne_nagaland_mon", "Mon, Nagaland", 26.8438, 95.1538, False, "dry"),
    ("ne_tripura_dhalai", "Dhalai, Tripura", 23.7388, 91.9612, False, "dry"),
]


def main():
    out = ROOT / "data" / "pairs"
    for pid, name, lat, lon, validated, season in SITES:
        if (out / pid / "after.tif").exists():
            print("exists ", pid)
        else:
            print("fetch  ", name, flush=True)
            fetch_pair(pid, name, lat, lon, 2020, 2024, 512, out, validated_region=validated, season=season)
        r = analyze_pair(out / pid)
        m = r.get("metrics_vs_hansen", {})
        print(f"  loss {r['forest_loss_percent']}% ({r['forest_loss_area_ha']} ha)  F1 {m.get('f1')}  IoU {m.get('iou')}")


if __name__ == "__main__":
    main()
