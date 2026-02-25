```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kalman Filter (Linear) - 完整可运行示例

功能：
1) 实现通用线性卡尔曼滤波器（预测/更新）
2) 以“一维匀速模型(位置+速度)”为例进行仿真与滤波
3) 包含必要的错误处理与参数校验
4) 详细注释 + 最佳实践（类型标注、清晰API、可维护结构）

依赖：
- Python 3.9+
- numpy
（可选）matplotlib：用于绘图展示结果
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

import numpy as np


class KalmanFilterError(Exception):
    """卡尔曼滤波器相关异常。"""


def _as_2d(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为二维矩阵。"""
    if not isinstance(a, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(a)}")
    if a.ndim != 2:
        raise ValueError(f"{name} must be 2D, got shape {a.shape}")
    return a


def _as_colvec(v: np.ndarray, name: str) -> np.ndarray:
    """确保输入为列向量 (n,1)。"""
    if not isinstance(v, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(v)}")
    if v.ndim == 1:
        v = v.reshape(-1, 1)
    if v.ndim != 2 or v.shape[1] != 1:
        raise ValueError(f"{name} must be a column vector of shape (n,1), got {v.shape}")
    return v


def _check_square(a: np.ndarray, name: str) -> None:
    if a.shape[0] != a.shape[1]:
        raise ValueError(f"{name} must be square, got {a.shape}")


def _is_symmetric(a: np.ndarray, tol: float = 1e-9) -> bool:
    return np.allclose(a, a.T, atol=tol, rtol=0.0)


def _ensure_psd(a: np.ndarray, name: str) -> None:
    """
    粗略检查半正定：对称 + 最小特征值不小于 -tol。
    注意：这是数值上的近似校验。
    """
    if not _is_symmetric(a):
        raise ValueError(f"{name} must be symmetric.")
    eig_min = np.linalg.eigvalsh(a).min()
    if eig_min < -1e-9:
        raise ValueError(f"{name} must be positive semidefinite (min eigenvalue={eig_min}).")


@dataclass
class KalmanFilter:
    """
    线性卡尔曼滤波器（Discrete-time Linear KF）

    状态方程：
        x_k = F x_{k-1} + B u_k + w_k,    w_k ~ N(0, Q)
    观测方程：
        z_k = H x_k       + v_k,         v_k ~ N(0, R)

    成员变量：
    - x: 当前状态估计 (n,1)
    - P: 当前状态协方差 (n,n)
    - F, B, H, Q, R: 系统矩阵
    """
    x: np.ndarray  # (n,1)
    P: np.ndarray  # (n,n)
    F: np.ndarray  # (n,n)
    H: np.ndarray  # (m,n)
    Q: np.ndarray  # (n,n)
    R: np.ndarray  # (m,m)
    B: Optional[np.ndarray] = None  # (n,control_dim)

    def __post_init__(self) -> None:
        # 统一形状并做健壮性校验
        self.x = _as_colvec(self.x, "x")
        self.P = _as_2d(self.P, "P")
        self.F = _as_2d(self.F, "F")
        self.H = _as_2d(self.H, "H")
        self.Q = _as_2d(self.Q, "Q")
        self.R = _as_2d(self.R, "R")
        if self.B is not None:
            self.B = _as_2d(self.B, "B")

        n = self.x.shape[0]
        m = self.H.shape[0]

        # 维度匹配检查（防止运行中隐式广播导致错误结果）
        if self.P.shape != (n, n):
            raise ValueError(f"P shape must be {(n, n)}, got {self.P.shape}")
        if self.F.shape != (n, n):
            raise ValueError(f"F shape must be {(n, n)}, got {self.F.shape}")
        if self.Q.shape != (n, n):
            raise ValueError(f"Q shape must be {(n, n)}, got {self.Q.shape}")
        if self.H.shape[1] != n:
            raise ValueError(f"H must have n columns={n}, got {self.H.shape}")
        if self.R.shape != (m, m):
            raise ValueError(f"R shape must be {(m, m)}, got {self.R.shape}")
        if self.B is not None and self.B.shape[0] != n:
            raise ValueError(f"B must have n rows={n}, got {self.B.shape}")

        # 协方差矩阵应为对称半正定（允许数值误差）
        _ensure_psd(self.P, "P")
        _ensure_psd(self.Q, "Q")
        _ensure_psd(self.R, "R")

    @property
    def n(self) -> int:
        return self.x.shape[0]

    @property
    def m(self) -> int:
        return self.H.shape[0]

    def predict(self, u: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        预测步骤：
            x <- F x + B u
            P <- F P F^T + Q

        参数：
        - u: 控制向量 (control_dim,1) 或 (control_dim,)

        返回：
        - (x, P): 预测后的状态与协方差
        """
        # 处理控制项
        if u is not None:
            if self.B is None:
                raise KalmanFilterError("Control input u provided but B is None.")
            u = _as_colvec(np.asarray(u), "u")
            if self.B.shape[1] != u.shape[0]:
                raise ValueError(f"u dim mismatch: B is {self.B.shape}, u is {u.shape}")
            self.x = self.F @ self.x + self.B @ u
        else:
            self.x = self.F @ self.x

        # 协方差预测
        self.P = self.F @ self.P @ self.F.T + self.Q

        # 数值稳定性：强制对称化（抵消浮点误差造成的非对称）
        self.P = 0.5 * (self.P + self.P.T)
        return self.x, self.P

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步骤（Joseph form 数值更稳定）：
            y = z - Hx
            S = HPH^T + R
            K = P H^T S^-1
            x <- x + K y
            P <- (I-KH)P(I-KH)^T + K R K^T

        参数：
        - z: 观测向量 (m,1) 或 (m,)

        返回：
        - (x, P): 更新后的状态与协方差
        """
        z = _as_colvec(np.asarray(z), "z")
        if z.shape[0] != self.m:
            raise ValueError(f"z must have shape ({self.m},1), got {z.shape}")

        # 创新/残差
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = 0.5 * (S + S.T)

        # 对 S 做可逆性检查（若接近奇异，求逆可能数值不稳定）
        try:
            # 优先使用 solve 而不是显式求逆：更稳定
            # K = P H^T S^-1  =>  K^T = S^-T H P^T = solve(S, H P)^T
            PHt = self.P @ self.H.T
            K = np.linalg.solve(S, PHt.T).T
        except np.linalg.LinAlgError as e:
            raise KalmanFilterError(f"Innovation covariance S is singular/ill-conditioned: {e}") from e

        # 状态更新
        self.x = self.x + K @ y

        # Joseph form 协方差更新，保证对称/半正定更可靠
        I = np.eye(self.n)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = 0.5 * (self.P + self.P.T)
        return self.x, self.P


def simulate_constant_velocity_1d(
    num_steps: int = 60,
    dt: float = 1.0,
    true_initial_pos: float = 0.0,
    true_initial_vel: float = 1.0,
    accel_std: float = 0.2,
    meas_std: float = 2.0,
    seed: int = 7,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    仿真：一维匀速（受随机加速度扰动）+ 仅测位置

    状态 x=[pos, vel]^T
    过程噪声：加速度 a ~ N(0, accel_std^2)
    观测噪声：位置测量噪声 v ~ N(0, meas_std^2)

    返回：
    - true_states: (num_steps, 2)
    - measurements: (num_steps, 1)
    - times: (num_steps,)
    """
    if num_steps <= 0:
        raise ValueError("num_steps must be > 0")
    if dt <= 0:
        raise ValueError("dt must be > 0")
    if accel_std < 0 or meas_std < 0:
        raise ValueError("accel_std and meas_std must be >= 0")

    rng = np.random.default_rng(seed)

    x = np.array([true_initial_pos, true_initial_vel], dtype=float)
    true_states = np.zeros((num_steps, 2), dtype=float)
    measurements = np.zeros((num_steps, 1), dtype=float)
    times = np.arange(num_steps, dtype=float) * dt

    for k in range(num_steps):
        # 过程：pos += vel*dt + 0.5*a*dt^2; vel += a*dt
        a = rng.normal(0.0, accel_std)
        x[0] = x[0] + x[1] * dt + 0.5 * a * dt * dt
        x[1] = x[1] + a * dt

        true_states[k] = x
        # 观测：只测位置
        z = x[0] + rng.normal(0.0, meas_std)
        measurements[k, 0] = z

    return true_states, measurements, times


def main() -> None:
    # ========== 1) 仿真数据 ==========
    true_states, measurements, times = simulate_constant_velocity_1d(
        num_steps=80, dt=1.0, accel_std=0.25, meas_std=2.5, seed=42
    )

    dt = times[1] - times[0]

    # ========== 2) 构建KF模型 ==========
    # 状态 x=[pos, vel]^T
    F = np.array([[1.0, dt],
                  [0.0, 1.0]], dtype=float)

    # 观测 z=[pos]
    H = np.array([[1.0, 0.0]], dtype=float)

    # 过程噪声协方差 Q
    # 若过程噪声来自“白噪声加速度”，离散化后：
    # Q = sigma_a^2 * [[dt^4/4, dt^3/2],
    #                 [dt^3/2, dt^2  ]]
    sigma_a = 0.25
    Q = (sigma_a ** 2) * np.array([[dt**4 / 4.0, dt**3 / 2.0],
                                   [dt**3 / 2.0, dt**2]], dtype=float)

    # 观测噪声协方差 R
    sigma_z = 2.5
    R = np.array([[sigma_z ** 2]], dtype=float)

    # 初始估计：位置取首次测量，速度取0（保守）
    x0 = np.array([measurements[0, 0], 0.0], dtype=float).reshape(-1, 1)

    # 初始协方差：给速度较大不确定性
    P0 = np.diag([10.0, 100.0]).astype(float)

    kf = KalmanFilter(x=x0, P=P0, F=F, H=H, Q=Q, R=R)

    # ========== 3) 运行滤波 ==========
    est_states = np.zeros_like(true_states)
    est_cov_pos = np.zeros((len(times),), dtype=float)

    for k in range(len(times)):
        # 预测
        kf.predict()

        # 更新（使用测量）
        z = measurements[k]
        kf.update(z)

        est_states[k, 0] = float(kf.x[0, 0])
        est_states[k, 1] = float(kf.x[1, 0])
        est_cov_pos[k] = float(kf.P[0, 0])

    # ========== 4) 输出结果（文本） ==========
    print("Final true state   [pos, vel]:", true_states[-1])
    print("Final estimated    [pos, vel]:", est_states[-1])
    print("Final position variance P[0,0]:", est_cov_pos[-1])

    # ========== 5) 可选绘图 ==========
    try:
        import matplotlib.pyplot as plt

        plt.figure(figsize=(10, 6))
        plt.plot(times, true_states[:, 0], label="True Position", linewidth=2)
        plt.scatter(times, measurements[:, 0], label="Measurements", s=18, alpha=0.6)
        plt.plot(times, est_states[:, 0], label="KF Estimated Position", linewidth=2)
        plt.fill_between(
            times,
            est_states[:, 0] - 2.0 * np.sqrt(est_cov_pos),
            est_states[:, 0] + 2.0 * np.sqrt(est_cov_pos),
            color="C3",
            alpha=0.15,
            label="±2σ (position)",
        )
        plt.title("Kalman Filter Demo (1D Constant Velocity)")
        plt.xlabel("Time")
        plt.ylabel("Position")
        plt.grid(True, alpha=0.3)
        plt.legend()
        plt.tight_layout()
        plt.show()

    except ImportError:
        # matplotlib 非必须：没有安装时不影响核心算法运行
        print("matplotlib not installed; skip plotting.")


if __name__ == "__main__":
    main()
```

运行方式：
1. 安装依赖：`pip install numpy`（可选：`pip install matplotlib`）
2. 执行：`python kalman_filter_demo.py`