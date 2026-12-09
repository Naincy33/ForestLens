"""Turn 6-band Sentinel-2 reflectance into the 10-channel input the pretrained model expects.

Matches the training pipeline of Moriae1337/satellite-forest-change-detection:
- bands B2, B3, B4, B8, B11, B12 as surface reflectance (DN / 10000, harmonized)
- indices NDVI, NBR, NDMI, NBR2 (normalized differences, as Earth Engine computes them)
- no further normalization; NaN / inf replaced by 0
"""
from __future__ import annotations

import numpy as np


def normalized_difference(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore", invalid="ignore"):
        return (a - b) / (a + b)


def add_indices(bands6: np.ndarray) -> np.ndarray:
    """(6, H, W) reflectance -> (10, H, W) with NDVI, NBR, NDMI, NBR2 appended."""
    b2, b3, b4, b8, b11, b12 = bands6
    ndvi = normalized_difference(b8, b4)
    nbr = normalized_difference(b8, b12)
    ndmi = normalized_difference(b8, b11)
    nbr2 = normalized_difference(b11, b12)
    return np.concatenate([bands6, np.stack([ndvi, nbr, ndmi, nbr2])], axis=0).astype(np.float32)


def to_reflectance(bands6: np.ndarray) -> np.ndarray:
    """Accept either DN (0..10000+) or reflectance (0..1.x) and return reflectance."""
    arr = bands6.astype(np.float32)
    finite = arr[np.isfinite(arr)]
    if finite.size and np.nanpercentile(finite, 99) > 2.0:
        arr = arr / 10000.0
    return arr


def prepare(image: np.ndarray, nodata: float | None = None) -> tuple[np.ndarray, np.ndarray]:
    """Return (model_input (10,H,W), valid_mask (H,W)) from a 6- or 10-band array."""
    arr = image.astype(np.float32)
    if nodata is not None:
        arr[arr == nodata] = np.nan
    if arr.shape[0] == 6:
        arr = add_indices(to_reflectance(arr))
    elif arr.shape[0] == 10:
        arr[:6] = to_reflectance(arr[:6])
    else:
        raise ValueError(f"Expected 6 or 10 bands, got {arr.shape[0]}")
    valid = np.all(np.isfinite(arr[:6]), axis=0) & (np.nansum(arr[:6], axis=0) > 0)
    arr = np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0)
    return np.ascontiguousarray(arr, dtype=np.float32), valid


def rgb_preview(image10: np.ndarray, valid: np.ndarray | None = None, gain: float = 3.5) -> np.ndarray:
    """(10 or 6, H, W) reflectance -> (H, W, 3) uint8 true-colour preview."""
    rgb = np.stack([image10[2], image10[1], image10[0]], axis=-1)
    rgb = np.clip(rgb * gain, 0, 1) ** (1 / 1.2)
    out = (rgb * 255).astype(np.uint8)
    if valid is not None:
        out[~valid] = 0
    return out
