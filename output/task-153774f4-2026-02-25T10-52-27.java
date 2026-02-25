```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kalman Filter (线性卡尔曼滤波) 示例：一维匀速运动模型（位置+速度）

特点：
- 完整可运行：包含模拟数据生成、滤波、结果打印
- 详细注释：解释每一步的数学意义与工程注意事项
- 最佳实践：类型标注、数据校验、数值稳定性（Joseph 形式更新）
- 错误处理：维度检查、正定性检查、输入合法性检查
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple
import numpy as np


class KalmanFilterError(ValueError):
    """卡尔曼滤波器输入/状态错误。"""


def _as_2d(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为二维矩阵。"""
    a = np.asarray(a, dtype=float)
    if a.ndim != 2:
        raise KalmanFilterError(f"{name} must be 2D array, got shape={a.shape}")
    return a


def _as_1d(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为一维向量。"""
    a = np.asarray(a, dtype=float)
    if a.ndim != 1:
        raise KalmanFilterError(f"{name} must be 1D array, got shape={a.shape}")
    return a


def _check_square(a: np.ndarray, name: str) -> None:
    if a.shape[0] != a.shape[1]:
        raise KalmanFilterError(f"{name} must be square, got shape={a.shape}")


def _check_symmetric(a: np.ndarray, name: str, tol: float = 1e-10) -> None:
    if not np.allclose(a, a.T, atol=tol, rtol=0):
        raise KalmanFilterError(f"{name} must be symmetric within tol={tol}")


def _check_positive_semidefinite(a: np.ndarray, name: str, tol: float = 1e-12) -> None:
    """
    检查矩阵是否为半正定（协方差矩阵应满足）。
    允许数值误差导致的微小负特征值。
    """
    # eigvalsh 仅用于对称/厄米矩阵，更稳定
    w = np.linalg.eigvalsh(a)
    if np.min(w) < -tol:
        raise KalmanFilterError(f"{name} must be positive semidefinite, min eigenvalue={np.min(w)}")


@dataclass
class KalmanFilter:
    """
    标准离散时间线性卡尔曼滤波器：

    状态方程：
        x_k = F x_{k-1} + B u_k + w_k,   w_k ~ N(0, Q)
    观测方程：
        z_k = H x_k + v_k,              v_k ~ N(0, R)

    其中：
      x: 状态向量 (n,)
      P: 状态协方差 (n,n)
      F: 状态转移矩阵 (n,n)
      B: 控制矩阵 (n,m) 可选
      u: 控制输入 (m,) 可选
      Q: 过程噪声协方差 (n,n)
      H: 观测矩阵 (p,n)
      R: 观测噪声协方差 (p,p)
    """

    F: np.ndarray
    H: np.ndarray
    Q: np.ndarray
    R: np.ndarray
    x: np.ndarray
    P: np.ndarray
    B: Optional[np.ndarray] = None

    def __post_init__(self) -> None:
        # 统一成 numpy 数组并校验维度
        self.F = _as_2d(self.F, "F")
        self.H = _as_2d(self.H, "H")
        self.Q = _as_2d(self.Q, "Q")
        self.R = _as_2d(self.R, "R")
        self.P = _as_2d(self.P, "P")
        self.x = _as_1d(self.x, "x")

        n = self.F.shape[0]
        _check_square(self.F, "F")
        _check_square(self.Q, "Q")
        _check_square(self.P, "P")
        _check_square(self.R, "R")

        if self.F.shape != (n, n):
            raise KalmanFilterError("F shape inconsistent")
        if self.Q.shape != (n, n):
            raise KalmanFilterError(f"Q must be shape {(n, n)}, got {self.Q.shape}")
        if self.P.shape != (n, n):
            raise KalmanFilterError(f"P must be shape {(n, n)}, got {self.P.shape}")
        if self.x.shape != (n,):
            raise KalmanFilterError(f"x must be shape {(n,)}, got {self.x.shape}")

        p = self.H.shape[0]
        if self.H.shape[1] != n:
            raise KalmanFilterError(f"H must be shape {(p, n)}, got {self.H.shape}")
        if self.R.shape != (p, p):
            raise KalmanFilterError(f"R must be shape {(p, p)}, got {self.R.shape}")

        if self.B is not None:
            self.B = _as_2d(self.B, "B")
            if self.B.shape[0] != n:
                raise KalmanFilterError(f"B must have {n} rows, got {self.B.shape[0]}")

        # 协方差矩阵应对称半正定
        for mat, name in [(self.Q, "Q"), (self.R, "R"), (self.P, "P")]:
            _check_symmetric(mat, name)
            _check_positive_semidefinite(mat, name)

    @property
    def dim_x(self) -> int:
        return self.x.shape[0]

    @property
    def dim_z(self) -> int:
        return self.H.shape[0]

    def predict(self, u: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        预测步（Time Update）：
            x = F x + B u
            P = F P F^T + Q
        """
        if u is not None:
            u = _as_1d(u, "u")
            if self.B is None:
                raise KalmanFilterError("Control input u provided but B is None")
            if u.shape[0] != self.B.shape[1]:
                raise KalmanFilterError(f"u size must be {self.B.shape[1]}, got {u.shape[0]}")
            self.x = self.F @ self.x + self.B @ u
        else:
            self.x = self.F @ self.x

        self.P = self.F @ self.P @ self.F.T + self.Q

        # 数值上保持对称（避免浮点误差）
        self.P = 0.5 * (self.P + self.P.T)
        return self.x.copy(), self.P.copy()

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步（Measurement Update）：
            y  = z - H x                 (残差/创新)
            S  = H P H^T + R             (残差协方差)
            K  = P H^T S^{-1}            (卡尔曼增益)
            x  = x + K y
            P  = (I - K H) P             (基础形式)

        为增强数值稳定性，采用 Joseph 形式：
            P = (I-KH) P (I-KH)^T + K R K^T
        """
        z = _as_1d(z, "z")
        if z.shape[0] != self.dim_z:
            raise KalmanFilterError(f"z must be shape {(self.dim_z,)}, got {z.shape}")

        # 创新
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = 0.5 * (S + S.T)  # 保持对称

        # S 必须可逆（实际工程可改用 pseudo-inverse 或正则化）
        try:
            S_inv = np.linalg.inv(S)
        except np.linalg.LinAlgError as e:
            raise KalmanFilterError("Innovation covariance S is singular; cannot invert") from e

        # 卡尔曼增益
        K = self.P @ self.H.T @ S_inv

        # 状态更新
        self.x = self.x + K @ y

        # Joseph 形式更新协方差（更稳定、保证半正定性更好）
        I = np.eye(self.dim_x)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = 0.5 * (self.P + self.P.T)

        return self.x.copy(), self.P.copy()


def simulate_constant_velocity_1d(
    n_steps: int,
    dt: float,
    x0: np.ndarray,
    accel_std: float,
    meas_std: float,
    seed: int = 7,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    模拟一维匀速（实际带随机加速度扰动）的真实轨迹与位置观测。

    状态 x = [position, velocity]^T
    动力学：x_k = F x_{k-1} + w_k
    其中 w_k 由随机加速度 a 通过离散化映射得到：
        position += 0.5 * a * dt^2
        velocity += a * dt
    """
    if n_steps <= 0:
        raise ValueError("n_steps must be positive")
    if dt <= 0:
        raise ValueError("dt must be positive")
    x0 = _as_1d(x0, "x0")
    if x0.shape != (2,):
        raise ValueError("x0 must be shape (2,) for [pos, vel]")
    if accel_std < 0 or meas_std < 0:
        raise ValueError("accel_std and meas_std must be non-negative")

    rng = np.random.default_rng(seed)
    xs_true = np.zeros((n_steps, 2), dtype=float)
    zs = np.zeros((n_steps, 1), dtype=float)

    x = x0.astype(float).copy()
    for k in range(n_steps):
        # 随机加速度扰动
        a = rng.normal(0.0, accel_std)
        x[0] = x[0] + x[1] * dt + 0.5 * a * dt * dt
        x[1] = x[1] + a * dt
        xs_true[k] = x

        # 仅观测位置
        z = x[0] + rng.normal(0.0, meas_std)
        zs[k, 0] = z

    return xs_true, zs


def main() -> None:
    # ------------- 1) 生成模拟数据 -------------
    dt = 1.0
    n_steps = 50
    x0_true = np.array([0.0, 1.0])  # 初始真实状态：位置0，速度1

    accel_std = 0.2  # 过程噪声（加速度扰动）标准差
    meas_std = 2.0   # 测量噪声（位置观测）标准差

    xs_true, zs = simulate_constant_velocity_1d(
        n_steps=n_steps,
        dt=dt,
        x0=x0_true,
        accel_std=accel_std,
        meas_std=meas_std,
        seed=42,
    )

    # ------------- 2) 构建卡尔曼滤波器模型 -------------
    # 状态 x = [pos, vel]
    F = np.array([
        [1.0, dt],
        [0.0, 1.0],
    ])

    # 只测量位置：z = [pos]
    H = np.array([
        [1.0, 0.0],
    ])

    # 过程噪声协方差 Q：
    # 若假设连续时间白噪声加速度，离散化后常用：
    # Q = sigma_a^2 * [[dt^4/4, dt^3/2],
    #                  [dt^3/2, dt^2   ]]
    q = accel_std ** 2
    Q = q * np.array([
        [dt**4 / 4.0, dt**3 / 2.0],
        [dt**3 / 2.0, dt**2],
    ])

    # 测量噪声协方差 R
    R = np.array([[meas_std ** 2]])

    # 初始估计（故意与真实有偏差）
    x_init = np.array([5.0, 0.0])
    P_init = np.diag([10.0**2, 5.0**2])  # 初始不确定性较大

    kf = KalmanFilter(F=F, H=H, Q=Q, R=R, x=x_init, P=P_init)

    # ------------- 3) 运行滤波 -------------
    xs_est = np.zeros((n_steps, 2), dtype=float)

    for k in range(n_steps):
        # 预测
        kf.predict()

        # 更新：当前时刻位置观测
        z_k = zs[k].reshape(-1)  # shape (1,)
        kf.update(z_k)

        xs_est[k] = kf.x

    # ------------- 4) 输出结果 -------------
    # 打印部分结果（位置/速度）
    print(" k | true_pos  meas_pos   est_pos  | true_vel   est_vel")
    print("-" * 62)
    for k in range(0, n_steps, 5):
        true_pos = xs_true[k, 0]
        meas_pos = zs[k, 0]
        est_pos = xs_est[k, 0]
        true_vel = xs_true[k, 1]
        est_vel = xs_est[k, 1]
        print(f"{k:2d} | {true_pos:8.3f} {meas_pos:9.3f} {est_pos:9.3f} | {true_vel:8.3f} {est_vel:8.3f}")

    # 计算简单误差指标
    pos_rmse = float(np.sqrt(np.mean((xs_est[:, 0] - xs_true[:, 0]) ** 2)))
    vel_rmse = float(np.sqrt(np.mean((xs_est[:, 1] - xs_true[:, 1]) ** 2)))
    print("\nRMSE:")
    print(f"  position RMSE = {pos_rmse:.4f}")
    print(f"  velocity RMSE = {vel_rmse:.4f}")


if __name__ == "__main__":
    main()
```

运行方式：保存为 `kalman_filter.py`，执行：
```bash
python3 kalman_filter.py
```

如果你希望变成“通用 N 维 + 多传感器 + 缺失观测（z 为 None）”版本，告诉我状态维度/观测维度和模型形式即可。