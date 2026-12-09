"""Download the pretrained forest-change model (ONNX) and its decision threshold from HuggingFace.

Model: Attention Siamese U-Net, Moriae/ukraine-forest-change-detection (Apache-2.0 model card).
Usage:  python ml/download_model.py
"""
from pathlib import Path
from urllib.request import urlretrieve

REPO = "https://huggingface.co/Moriae/ukraine-forest-change-detection/resolve/main"
FILES = [
    "onnx/siamese_unet/siamese_unet_logits.onnx",
    "metrics/siamese_unet_val_best_threshold.json",
    "metrics/siamese_unet_test_best_threshold.json",
    "config.json",
]
OUT = Path(__file__).resolve().parent / "weights"


def main():
    OUT.mkdir(exist_ok=True)
    for f in FILES:
        dest = OUT / Path(f).name
        if dest.exists():
            print("exists ", dest.name)
            continue
        print("download", f)
        urlretrieve(f"{REPO}/{f}", dest)
    print("done ->", OUT)


if __name__ == "__main__":
    main()
