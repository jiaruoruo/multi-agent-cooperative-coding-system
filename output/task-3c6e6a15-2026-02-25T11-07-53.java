```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kalman Filter (Linear) - 完整可运行示例

功能：
1) 实现通用线性卡尔曼滤波（predict + update）
2) 提供一个“匀速运动模型”的演示：状态 [位置, 速度]
3) 包含必要的错误处理、维度校验与详细注释

依赖：
- Python 3.9+
- numpy
（可选）matplotlib 用于绘图展示

运行：
python kalman_filter_demo.py
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

import numpy as np


class KalmanFilterError(Exception):
    """卡尔曼滤波相关异常。"""


def _as_2d_col(x: np.ndarray, name: str) -> np.ndarray:
    """
    将向量转为二维列向量 (n, 1)。
    - 允许输入 (n,) 或 (n,1) 或 (1,n)
    """
    if not isinstance(x, np.ndarray):
        raise TypeError(f"{name} 必须是 numpy.ndarray，实际为: {type(x)}")

    if x.ndim == 1:
        return x.reshape(-1, 1)
    if x.ndim == 2:
        if x.shape[0] == 1 and x.shape[1] >= 1:
            return x.reshape(-1, 1)
        if x.shape[1] == 1:
            return x
    raise ValueError(f"{name} 必须为形状 (n,), (n,1) 或 (1,n)，实际为: {x.shape}")


def _check_square(mat: np.ndarray, name: str) -> None:
    if mat.ndim != 2 or mat.shape[0] != mat.shape[1]:
        raise ValueError(f"{name} 必须是方阵，实际为: {mat.shape}")


def _check_finite(mat: np.ndarray, name: str) -> None:
    if not np.all(np.isfinite(mat)):
        raise ValueError(f"{name} 包含非有限值（NaN/Inf）")


def _symmetrize(P: np.ndarray) -> np.ndarray:
    """数值稳定：将协方差矩阵对称化，避免浮点误差导致的轻微非对称。"""
    return 0.5 * (P + P.T)


def _is_psd(mat: np.ndarray, tol: float = 1e-12) -> bool:
    """
    近似判断矩阵是否半正定（PSD）。
    通过特征值最小值检查；对称化后再测以更稳健。
    """
    mat_sym = _symmetrize(mat)
    eigvals = np.linalg.eigvalsh(mat_sym)
    return eigvals.min() >= -tol


@dataclass
class KalmanFilter:
    """
    线性卡尔曼滤波器（离散时间）：

    状态转移：
        x_k = F x_{k-1} + B u_k + w_k,   w ~ N(0, Q)
    观测模型：
        z_k = H x_k + v_k,              v ~ N(0, R)

    参数：
    - F: (n,n) 状态转移矩阵
    - H: (m,n) 观测矩阵
    - Q: (n,n) 过程噪声协方差
    - R: (m,m) 观测噪声协方差
    - B: (n,p) 控制输入矩阵（可选）
    - x: (n,1) 当前状态估计
    - P: (n,n) 当前误差协方差
    """
    F: np.ndarray
    H: np.ndarray
    Q: np.ndarray
    R: np.ndarray
    x: np.ndarray
    P: np.ndarray
    B: Optional[np.ndarray] = None

    def __post_init__(self) -> None:
        # 基础类型与维度校验
        for name in ("F", "H", "Q", "R", "P"):
            mat = getattr(self, name)
            if not isinstance(mat, np.ndarray):
                raise TypeError(f"{name} 必须是 numpy.ndarray，实际为: {type(mat)}")
            _check_finite(mat, name)

        self.x = _as_2d_col(self.x, "x")
        _check_finite(self.x, "x")

        _check_square(self.F, "F")
        _check_square(self.Q, "Q")
        _check_square(self.R, "R")
        _check_square(self.P, "P")

        n = self.F.shape[0]
        if self.F.shape != (n, n):
            raise ValueError("F 维度不正确")
        if self.Q.shape != (n, n):
            raise ValueError(f"Q 维度必须为 ({n},{n})，实际: {self.Q.shape}")
        if self.P.shape != (n, n):
            raise ValueError(f"P 维度必须为 ({n},{n})，实际: {self.P.shape}")
        if self.x.shape != (n, 1):
            raise ValueError(f"x 维度必须为 ({n},1)，实际: {self.x.shape}")

        m, n_h = self.H.shape
        if n_h != n:
            raise ValueError(f"H 的列数必须等于状态维度 n={n}，实际 H: {self.H.shape}")
        if self.R.shape != (m, m):
            raise ValueError(f"R 维度必须为 ({m},{m})，实际: {self.R.shape}")

        if self.B is not None:
            if not isinstance(self.B, np.ndarray):
                raise TypeError(f"B 必须是 numpy.ndarray，实际为: {type(self.B)}")
            _check_finite(self.B, "B")
            if self.B.shape[0] != n:
                raise ValueError(f"B 的行数必须为 n={n}，实际: {self.B.shape}")

        # 协方差建议为对称半正定
        if not _is_psd(self.Q):
            raise KalmanFilterError("Q 不是半正定矩阵（可能导致滤波不稳定）")
        if not _is_psd(self.R):
            raise KalmanFilterError("R 不是半正定矩阵（可能导致滤波不稳定）")
        if not _is_psd(self.P):
            raise KalmanFilterError("P 不是半正定矩阵（可能导致滤波不稳定）")

        # 统一对称化
        self.Q = _symmetrize(self.Q)
        self.R = _symmetrize(self.R)
        self.P = _symmetrize(self.P)

    @property
    def n(self) -> int:
        """状态维度 n。"""
        return self.F.shape[0]

    @property
    def m(self) -> int:
        """观测维度 m。"""
        return self.H.shape[0]

    def predict(self, u: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        预测步骤：
            x <- F x + B u
            P <- F P F^T + Q

        返回：
            (x_pred, P_pred)
        """
        if u is not None:
            if self.B is None:
                raise KalmanFilterError("传入了 u，但未设置 B")
            u = _as_2d_col(np.asarray(u, dtype=float), "u")
            if self.B.shape[1] != u.shape[0]:
                raise ValueError(f"u 维度不匹配：B 为 {self.B.shape}，u 为 {u.shape}")
            self.x = self.F @ self.x + self.B @ u
        else:
            self.x = self.F @ self.x

        self.P = self.F @ self.P @ self.F.T + self.Q
        self.P = _symmetrize(self.P)

        if not np.all(np.isfinite(self.P)) or not np.all(np.isfinite(self.x)):
            raise KalmanFilterError("predict 后出现 NaN/Inf，检查模型参数与数值稳定性")

        return self.x.copy(), self.P.copy()

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步骤（使用 Joseph form 提升数值稳定性）：
            y = z - H x
            S = H P H^T + R
            K = P H^T S^-1
            x = x + K y
            P = (I - K H) P (I - K H)^T + K R K^T

        返回：
            (x_post, P_post)
        """
        z = _as_2d_col(np.asarray(z, dtype=float), "z")
        if z.shape != (self.m, 1):
            raise ValueError(f"z 维度必须为 ({self.m},1)，实际: {z.shape}")

        # 创新（残差）
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = _symmetrize(S)

        # 数值检查：S 应为正定（或至少可逆）
        try:
            # 使用 solve 替代显式求逆：K = P H^T S^{-1}
            PHt = self.P @ self.H.T
            K = np.linalg.solve(S, PHt.T).T  # 等价于 PHt @ inv(S)
        except np.linalg.LinAlgError as e:
            raise KalmanFilterError(f"创新协方差 S 不可逆/病态，无法更新：{e}") from e

        # 更新状态
        self.x = self.x + K @ y

        # Joseph form 更新协方差（更稳定）
        I = np.eye(self.n)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = _symmetrize(self.P)

        if not np.all(np.isfinite(self.P)) or not np.all(np.isfinite(self.x)):
            raise KalmanFilterError("update 后出现 NaN/Inf，检查噪声协方差与观测数据")

        return self.x.copy(), self.P.copy()


def demo_constant_velocity(seed: int = 42) -> None:
    """
    演示：一维匀速模型
    状态 x = [position, velocity]^T
    观测 z = [position]（只测位置）

    模拟“真实轨迹 + 噪声观测”，再用卡尔曼滤波估计位置与速度。
    """
    rng = np.random.default_rng(seed)

    dt = 1.0
    n_steps = 60

    # 状态转移矩阵（匀速模型）
    F = np.array([[1.0, dt],
                  [0.0, 1.0]], dtype=float)

    # 观测矩阵：只观测位置
    H = np.array([[1.0, 0.0]], dtype=float)

    # 过程噪声协方差 Q：
    # 这里假设存在“加速度白噪声”导致过程噪声，常用离散化形式：
    sigma_a = 0.2  # 加速度噪声标准差
    Q = (sigma_a ** 2) * np.array([[dt**4 / 4.0, dt**3 / 2.0],
                                  [dt**3 / 2.0, dt**2]], dtype=float)

    # 观测噪声协方差 R（位置测量噪声）
    sigma_z = 1.5
    R = np.array([[sigma_z ** 2]], dtype=float)

    # 初始状态估计与协方差
    x0 = np.array([0.0, 0.0], dtype=float)
    P0 = np.diag([10.0, 10.0]).astype(float)

    kf = KalmanFilter(F=F, H=H, Q=Q, R=R, x=x0, P=P0)

    # 构造真实轨迹（含少量随机加速度扰动）
    true_x = np.zeros((n_steps, 2), dtype=float)
    true_x[0] = np.array([0.0, 1.0])  # 初始真实位置 0，速度 1

    for k in range(1, n_steps):
        a_k = rng.normal(0.0, sigma_a)  # 随机加速度
        # 简化离散更新：v <- v + a*dt, p <- p + v*dt
        true_x[k, 1] = true_x[k - 1, 1] + a_k * dt
        true_x[k, 0] = true_x[k - 1, 0] + true_x[k, 1] * dt

    # 生成噪声观测（只测位置）
    z_meas = true_x[:, 0] + rng.normal(0.0, sigma_z, size=n_steps)

    # 运行滤波
    est_x = np.zeros((n_steps, 2), dtype=float)
    est_P = np.zeros((n_steps, 2, 2), dtype=float)

    for k in range(n_steps):
        kf.predict()
        kf.update(np.array([z_meas[k]], dtype=float))
        est_x[k] = kf.x.ravel()
        est_P[k] = kf.P

    # 输出最后一步结果
    print("Final true state      [pos, vel]:", true_x[-1])
    print("Final estimated state [pos, vel]:", est_x[-1])
    print("Final covariance P:\n", est_P[-1])

    # 可选绘图
    try:
        import matplotlib.pyplot as plt  # type: ignore
        t = np.arange(n_steps) * dt

        plt.figure(figsize=(10, 6))
        plt.subplot(2, 1, 1)
        plt.plot(t, true_x[:, 0], label="True position")
        plt.scatter(t, z_meas, s=12, alpha=0.6, label="Measured position")
        plt.plot(t, est_x[:, 0], label="KF estimated position")
        # 位置置信区间（±2σ）
        pos_std = np.sqrt(est_P[:, 0, 0])
        plt.fill_between(t, est_x[:, 0] - 2 * pos_std, est_x[:, 0] + 2 * pos_std, alpha=0.2, label="±2σ")
        plt.grid(True)
        plt.legend()

        plt.subplot(2, 1, 2)
        plt.plot(t, true_x[:, 1], label="True velocity")
        plt.plot(t, est_x[:, 1], label="KF estimated velocity")
        vel_std = np.sqrt(est_P[:, 1, 1])
        plt.fill_between(t, est_x[:, 1] - 2 * vel_std, est_x[:, 1] + 2 * vel_std, alpha=0.2, label="±2σ")
        plt.grid(True)
        plt.legend()

        plt.tight_layout()
        plt.show()
    except ImportError:
        # 不强制依赖 matplotlib：没有就只打印结果
        print("matplotlib 未安装，跳过绘图。可执行：pip install matplotlib 以查看曲线。")


if __name__ == "__main__":
    # 统一的顶层异常处理：保证脚本运行时错误信息更清晰
    try:
        demo_constant_velocity()
    except (KalmanFilterError, ValueError, TypeError) as e:
        print(f"[ERROR] {e}")
        raise
```

```txt
依赖安装：
pip install numpy
（可选）pip install matplotlib
```

如果你希望扩展到：多维状态/多传感器融合、带控制输入 u（B 矩阵）、或扩展卡尔曼滤波（EKF），把你的状态定义与观测方程发我即可。