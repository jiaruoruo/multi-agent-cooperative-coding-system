```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kalman Filter (Linear) - 完整可运行示例

本文件包含：
1) 通用线性卡尔曼滤波器实现（预测 + 更新）
2) 必要的输入校验与错误处理
3) 一个可运行的演示：1D 匀速运动（状态=[位置, 速度]），仅观测位置

依赖：
- Python 3.9+
- numpy

运行：
python kalman_filter_demo.py
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

import numpy as np


class KalmanFilterError(Exception):
    """Kalman Filter相关错误。"""


def _as_2d(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为二维数组。"""
    if not isinstance(a, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(a)}")
    if a.ndim != 2:
        raise ValueError(f"{name} must be 2D array, got shape={a.shape}")
    return a


def _as_col(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为列向量 shape=(n,1)。"""
    if not isinstance(a, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(a)}")
    if a.ndim == 1:
        a = a.reshape(-1, 1)
    if a.ndim != 2 or a.shape[1] != 1:
        raise ValueError(f"{name} must be a column vector (n,1), got shape={a.shape}")
    return a


def _is_symmetric(m: np.ndarray, tol: float = 1e-9) -> bool:
    return np.allclose(m, m.T, atol=tol, rtol=0.0)


def _ensure_psd(m: np.ndarray, name: str, tol: float = 1e-12) -> None:
    """
    检查矩阵是否近似对称半正定（PSD）。
    对于卡尔曼滤波中的协方差矩阵，应为对称半正定。
    """
    if not _is_symmetric(m):
        raise ValueError(f"{name} must be symmetric, got non-symmetric matrix.")
    # 允许微小数值误差（比如 -1e-12）
    eigvals = np.linalg.eigvalsh(m)
    if np.min(eigvals) < -tol:
        raise ValueError(f"{name} must be positive semi-definite. min_eigenvalue={eigvals.min():.3e}")


@dataclass
class KalmanFilter:
    """
    线性卡尔曼滤波器（离散时间）：

    状态转移：
      x_k = F x_{k-1} + B u_k + w_k,   w_k ~ N(0, Q)

    观测模型：
      z_k = H x_k + v_k,              v_k ~ N(0, R)

    属性：
      x: 当前状态估计 (n,1)
      P: 当前协方差 (n,n)
      F: 状态转移矩阵 (n,n)
      H: 观测矩阵 (m,n)
      Q: 过程噪声协方差 (n,n)
      R: 观测噪声协方差 (m,m)
      B: 控制矩阵 (n,l) 可选
    """

    x: np.ndarray
    P: np.ndarray
    F: np.ndarray
    H: np.ndarray
    Q: np.ndarray
    R: np.ndarray
    B: Optional[np.ndarray] = None

    def __post_init__(self) -> None:
        # --- 形状校验 ---
        self.x = _as_col(self.x, "x")
        self.P = _as_2d(self.P, "P")
        self.F = _as_2d(self.F, "F")
        self.H = _as_2d(self.H, "H")
        self.Q = _as_2d(self.Q, "Q")
        self.R = _as_2d(self.R, "R")
        if self.B is not None:
            self.B = _as_2d(self.B, "B")

        n = self.x.shape[0]
        if self.P.shape != (n, n):
            raise ValueError(f"P shape must be {(n, n)}, got {self.P.shape}")
        if self.F.shape != (n, n):
            raise ValueError(f"F shape must be {(n, n)}, got {self.F.shape}")
        if self.Q.shape != (n, n):
            raise ValueError(f"Q shape must be {(n, n)}, got {self.Q.shape}")

        m = self.H.shape[0]
        if self.H.shape[1] != n:
            raise ValueError(f"H shape must be (m,n) with n={n}, got {self.H.shape}")
        if self.R.shape != (m, m):
            raise ValueError(f"R shape must be {(m, m)}, got {self.R.shape}")

        if self.B is not None:
            if self.B.shape[0] != n:
                raise ValueError(f"B must have n rows (n={n}), got {self.B.shape}")

        # --- 协方差基本合法性检查（对称半正定）---
        _ensure_psd(self.P, "P")
        _ensure_psd(self.Q, "Q")
        _ensure_psd(self.R, "R")

    @property
    def state_dim(self) -> int:
        return self.x.shape[0]

    @property
    def meas_dim(self) -> int:
        return self.H.shape[0]

    def predict(self, u: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        预测步骤：
          x <- F x + B u
          P <- F P F^T + Q

        参数：
          u: 控制输入列向量 (l,1) 或 (l,)

        返回：
          (x, P) 更新后的状态与协方差
        """
        if u is not None:
            if self.B is None:
                raise KalmanFilterError("Control input u provided but B is None.")
            u = _as_col(np.asarray(u), "u")
            l = self.B.shape[1]
            if u.shape != (l, 1):
                raise ValueError(f"u shape must be {(l, 1)}, got {u.shape}")
            self.x = self.F @ self.x + self.B @ u
        else:
            self.x = self.F @ self.x

        self.P = self.F @ self.P @ self.F.T + self.Q

        # 数值稳定：强制对称化（避免浮点误差导致的非对称）
        self.P = 0.5 * (self.P + self.P.T)
        return self.x, self.P

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步骤（Joseph form 稳定写法）：
          y = z - H x
          S = H P H^T + R
          K = P H^T S^{-1}
          x = x + K y
          P = (I - K H) P (I - K H)^T + K R K^T

        参数：
          z: 测量值列向量 (m,1) 或 (m,)

        返回：
          (x, P) 更新后的状态与协方差
        """
        z = _as_col(np.asarray(z), "z")
        m = self.meas_dim
        if z.shape != (m, 1):
            raise ValueError(f"z shape must be {(m, 1)}, got {z.shape}")

        # 创新（残差）
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = 0.5 * (S + S.T)  # 对称化

        # 求解 K = P H^T S^{-1}，避免显式求逆，用 solve 更稳定
        try:
            PHt = self.P @ self.H.T
            # 解 S^T X^T = (PHt)^T 等价于 X = PHt @ inv(S)
            K = np.linalg.solve(S, PHt.T).T
        except np.linalg.LinAlgError as e:
            raise KalmanFilterError(f"Innovation covariance S is singular/ill-conditioned: {e}") from e

        # 更新状态
        self.x = self.x + K @ y

        # Joseph form 更新协方差（数值更稳定，保持对称半正定性更好）
        I = np.eye(self.state_dim)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = 0.5 * (self.P + self.P.T)  # 再次对称化

        return self.x, self.P


def demo_constant_velocity_1d(seed: int = 7) -> None:
    """
    演示：1D 匀速模型
      状态 x = [position, velocity]^T
      观测 z = position + noise

    我们生成一段带噪观测，并用卡尔曼滤波估计位置与速度。
    """
    rng = np.random.default_rng(seed)

    # 时间步长
    dt = 1.0

    # 状态维度 n=2，观测维度 m=1
    F = np.array([[1.0, dt],
                  [0.0, 1.0]])
    H = np.array([[1.0, 0.0]])

    # 过程噪声协方差 Q：
    # 假设加速度噪声方差为 sigma_a^2，则离散化后：
    # Q = sigma_a^2 * [[dt^4/4, dt^3/2],
    #                  [dt^3/2, dt^2  ]]
    sigma_a = 0.2
    Q = (sigma_a ** 2) * np.array([[dt**4 / 4.0, dt**3 / 2.0],
                                   [dt**3 / 2.0, dt**2]])

    # 观测噪声
    sigma_z = 1.0
    R = np.array([[sigma_z ** 2]])

    # 初始状态（可不准确）
    x0 = np.array([0.0, 1.0]).reshape(-1, 1)

    # 初始协方差：表示对初值不确定性
    P0 = np.diag([10.0, 10.0])

    kf = KalmanFilter(x=x0, P=P0, F=F, H=H, Q=Q, R=R)

    # 生成真值轨迹与观测
    steps = 30
    true_pos = 0.0
    true_vel = 1.2  # 真速度
    positions = []
    measurements = []

    for _ in range(steps):
        # 真值更新（这里不加过程噪声，便于观察滤波效果）
        true_pos = true_pos + true_vel * dt
        positions.append(true_pos)

        # 带噪测量
        z = true_pos + rng.normal(0.0, sigma_z)
        measurements.append(z)

    # 滤波
    est = []
    for k in range(steps):
        kf.predict()
        kf.update(np.array([measurements[k]]))
        est.append(kf.x.copy())

    est = np.hstack(est)  # shape=(2, steps)

    # 打印部分结果
    print("k | true_pos | meas_z  | est_pos | est_vel")
    print("--+----------+---------+---------+--------")
    for k in range(steps):
        print(
            f"{k:2d}|"
            f"{positions[k]:10.4f}|"
            f"{measurements[k]:9.4f}|"
            f"{est[0, k]:9.4f}|"
            f"{est[1, k]:8.4f}"
        )


if __name__ == "__main__":
    try:
        demo_constant_velocity_1d()
    except (KalmanFilterError, ValueError, TypeError) as e:
        # 统一兜底错误处理：实际项目中可替换为日志系统
        print(f"Error: {e}")
        raise
```