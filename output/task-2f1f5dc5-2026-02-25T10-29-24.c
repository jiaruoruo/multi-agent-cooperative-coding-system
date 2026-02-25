```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
High-pass Filter Implementation (Butterworth, IIR)

Features:
- Supports multi-channel signals (shape: [n_samples] or [n_samples, n_channels])
- Uses a Butterworth high-pass filter with zero-phase filtering (filtfilt) to avoid phase distortion
- Includes robust parameter validation and error handling
- Provides a runnable demo in __main__

Dependencies:
- numpy
- scipy

Install:
  pip install numpy scipy
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple, Union

import numpy as np
from scipy.signal import butter, filtfilt


ArrayLike = Union[np.ndarray]


class HighPassFilterError(ValueError):
    """Raised when high-pass filter configuration or input data is invalid."""


@dataclass(frozen=True)
class HighPassFilterConfig:
    """
    Configuration for a Butterworth high-pass filter.

    Attributes:
        fs: Sampling rate in Hz. Must be > 0.
        cutoff: Cutoff frequency in Hz. Must satisfy 0 < cutoff < fs/2.
        order: Filter order (positive integer). Common values: 2~8.
        axis: Axis along which to filter (default 0: time axis).
        padlen: Optional override for filtfilt padding length; None uses scipy default.
    """
    fs: float
    cutoff: float
    order: int = 4
    axis: int = 0
    padlen: Optional[int] = None


def _validate_config(cfg: HighPassFilterConfig) -> None:
    """Validate filter configuration and raise HighPassFilterError if invalid."""
    if not np.isfinite(cfg.fs) or cfg.fs <= 0:
        raise HighPassFilterError(f"Sampling rate fs must be a positive finite number, got: {cfg.fs}")

    if not np.isfinite(cfg.cutoff) or cfg.cutoff <= 0:
        raise HighPassFilterError(f"Cutoff must be a positive finite number, got: {cfg.cutoff}")

    nyq = cfg.fs / 2.0
    if cfg.cutoff >= nyq:
        raise HighPassFilterError(
            f"Cutoff must be less than Nyquist frequency (fs/2 = {nyq:.3f} Hz), got: {cfg.cutoff}"
        )

    if not isinstance(cfg.order, int) or cfg.order <= 0:
        raise HighPassFilterError(f"Filter order must be a positive integer, got: {cfg.order}")

    if cfg.padlen is not None:
        if not isinstance(cfg.padlen, int) or cfg.padlen < 0:
            raise HighPassFilterError(f"padlen must be a non-negative integer or None, got: {cfg.padlen}")


def _validate_signal(x: np.ndarray, axis: int) -> None:
    """Validate input signal array."""
    if not isinstance(x, np.ndarray):
        raise HighPassFilterError("Input signal must be a numpy.ndarray.")

    if x.size == 0:
        raise HighPassFilterError("Input signal is empty.")

    if not np.issubdtype(x.dtype, np.number):
        raise HighPassFilterError(f"Input signal dtype must be numeric, got: {x.dtype}")

    if not np.all(np.isfinite(x)):
        raise HighPassFilterError("Input signal contains NaN or Inf.")

    # Normalize axis
    if axis < -x.ndim or axis >= x.ndim:
        raise HighPassFilterError(f"Invalid axis {axis} for input with ndim={x.ndim}.")


def design_highpass(cfg: HighPassFilterConfig) -> Tuple[np.ndarray, np.ndarray]:
    """
    Design a digital Butterworth high-pass filter.

    Returns:
        (b, a): Numerator and denominator IIR filter coefficients.
    """
    _validate_config(cfg)

    # Normalize cutoff to (0, 1) where 1 corresponds to Nyquist.
    wn = cfg.cutoff / (cfg.fs / 2.0)

    # butter returns IIR coefficients (b, a)
    b, a = butter(N=cfg.order, Wn=wn, btype="highpass", analog=False, output="ba")
    return b, a


def apply_highpass(
    x: ArrayLike,
    cfg: HighPassFilterConfig,
) -> np.ndarray:
    """
    Apply the high-pass filter to a signal using zero-phase filtering.

    Args:
        x: Input signal array. Shape can be [n_samples] or [n_samples, n_channels], etc.
        cfg: HighPassFilterConfig.

    Returns:
        Filtered signal as numpy.ndarray (float64).

    Raises:
        HighPassFilterError: On invalid inputs or filtering issues.
    """
    _validate_config(cfg)

    x_arr = np.asarray(x)
    _validate_signal(x_arr, cfg.axis)

    # Convert to float64 for numerical stability
    x_arr = x_arr.astype(np.float64, copy=False)

    b, a = design_highpass(cfg)

    # filtfilt padding requirements: input length must be > padlen.
    # If user provided padlen, validate it against signal length.
    n = x_arr.shape[cfg.axis]
    if cfg.padlen is not None and n <= cfg.padlen:
        raise HighPassFilterError(
            f"Signal length along axis {cfg.axis} must be greater than padlen={cfg.padlen}, got length={n}."
        )

    try:
        y = filtfilt(b, a, x_arr, axis=cfg.axis, padlen=cfg.padlen)
    except Exception as e:
        # Wrap any scipy/numpy error into a domain-specific exception for clarity.
        raise HighPassFilterError(f"Filtering failed: {e}") from e

    return y


def _demo() -> None:
    """
    Runnable demo:
    - Create a signal consisting of a low-frequency trend + high-frequency tone + noise
    - Apply high-pass filter to remove low-frequency trend
    """
    import math

    # ----- Create synthetic signal -----
    fs = 200.0  # Hz
    t = np.arange(0, 5.0, 1.0 / fs)  # 5 seconds

    # Low-frequency drift (0.5 Hz) + high-frequency component (20 Hz) + noise
    drift = 1.5 * np.sin(2.0 * math.pi * 0.5 * t)
    tone = 0.7 * np.sin(2.0 * math.pi * 20.0 * t)
    noise = 0.2 * np.random.default_rng(0).standard_normal(t.shape)

    x = drift + tone + noise

    # ----- Configure and apply high-pass filter -----
    cfg = HighPassFilterConfig(
        fs=fs,
        cutoff=5.0,   # remove < 5 Hz components (drift)
        order=4,
        axis=0,
    )

    y = apply_highpass(x, cfg)

    # ----- Print quick stats -----
    print("Demo completed.")
    print(f"Input:  mean={x.mean(): .4f}, std={x.std(): .4f}")
    print(f"Output: mean={y.mean(): .4f}, std={y.std(): .4f}")

    # Optional plotting (only if matplotlib is available)
    try:
        import matplotlib.pyplot as plt

        plt.figure(figsize=(10, 4))
        plt.plot(t, x, label="Original", linewidth=1)
        plt.plot(t, y, label="High-pass filtered", linewidth=1)
        plt.xlabel("Time (s)")
        plt.ylabel("Amplitude")
        plt.title("High-pass Filter Demo (Butterworth + filtfilt)")
        plt.legend()
        plt.tight_layout()
        plt.show()
    except ImportError:
        print("matplotlib not installed; skipping plot. (pip install matplotlib)")


if __name__ == "__main__":
    _demo()
```

运行方式：
1. 安装依赖：`pip install numpy scipy`（可选：`pip install matplotlib`用于画图）
2. 保存为 `highpass_filter.py`
3. 执行：`python highpass_filter.py`