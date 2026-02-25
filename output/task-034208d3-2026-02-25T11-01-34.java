```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kalman Filter (Linear) - 完整可运行示例

功能：
1) 提供通用的线性卡尔曼滤波器实现（预测/更新）
2) 演示在 1D 匀速模型下，对带噪位置观测进行滤波
3) 包含必要的参数校验、维度检查与数值稳定性处理（Joseph 形式更新）

运行方式：
    python kalman_filter_demo.py

依赖：
    numpy
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple
import numpy as np


class KalmanFilterError(Exception):
    """卡尔曼滤波相关错误。"""
    pass


def _as_2d(a: np.ndarray, name: str) -> np.ndarray:
    """确保输入为二维数组。"""
    if not isinstance(a, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(a)}")
    if a.ndim == 1:
        return a.reshape(-1, 1)
    if a.ndim != 2:
        raise ValueError(f"{name} must be 1D or 2D array, got {a.ndim}D")
    return a


def _check_square(a: np.ndarray, name: str) -> None:
    """检查矩阵是否为方阵。"""
    if a.shape[0] != a.shape[1]:
        raise ValueError(f"{name} must be square, got shape={a.shape}")


def _is_symmetric(a: np.ndarray, tol: float = 1e-10) -> bool:
    """判断矩阵是否近似对称。"""
    return np.allclose(a, a.T, atol=tol, rtol=0.0)


def _make_symmetric(a: np.ndarray) -> np.ndarray:
    """将矩阵数值上对称化（避免浮点误差导致的非对称）。"""
    return 0.5 * (a + a.T)


@dataclass
class KalmanFilter:
    """
    线性卡尔曼滤波器（离散时间）：

    状态转移：
        x_k = F x_{k-1} + B u_k + w_k,  w_k ~ N(0, Q)
    观测模型：
        z_k = H x_k + v_k,              v_k ~ N(0, R)

    主要方法：
        predict(u=None): 预测
        update(z):       融合观测更新
    """
    F: np.ndarray  # 状态转移矩阵 (n, n)
    H: np.ndarray  # 观测矩阵 (m, n)
    Q: np.ndarray  # 过程噪声协方差 (n, n)
    R: np.ndarray  # 观测噪声协方差 (m, m)
    x: np.ndarray  # 当前状态估计 (n, 1)
    P: np.ndarray  # 当前估计协方差 (n, n)
    B: Optional[np.ndarray] = None  # 控制矩阵 (n, l) 可选

    def __post_init__(self) -> None:
        # 统一成二维矩阵/列向量
        self.F = _as_2d(self.F, "F")
        self.H = _as_2d(self.H, "H")
        self.Q = _as_2d(self.Q, "Q")
        self.R = _as_2d(self.R, "R")
        self.x = _as_2d(self.x, "x")
        self.P = _as_2d(self.P, "P")
        if self.B is not None:
            self.B = _as_2d(self.B, "B")

        # 维度检查
        n = self.F.shape[0]
        _check_square(self.F, "F")
        _check_square(self.Q, "Q")
        _check_square(self.P, "P")
        _check_square(self.R, "R")

        if self.F.shape != (n, n):
            raise KalmanFilterError("F shape mismatch.")
        if self.Q.shape != (n, n):
            raise KalmanFilterError("Q shape mismatch.")
        if self.P.shape != (n, n):
            raise KalmanFilterError("P shape mismatch.")

        m = self.H.shape[0]
        if self.H.shape[1] != n:
            raise KalmanFilterError(f"H must have shape (m,n); got {self.H.shape}, n={n}")
        if self.R.shape != (m, m):
            raise KalmanFilterError(f"R must have shape (m,m); got {self.R.shape}, m={m}")

        if self.x.shape != (n, 1):
            raise KalmanFilterError(f"x must be (n,1); got {self.x.shape}, n={n}")

        if self.B is not None:
            if self.B.shape[0] != n:
                raise KalmanFilterError(f"B must have n rows; got {self.B.shape}, n={n}")

        # 对称性与数值基本检查（不强制正定，但应至少对称）
        if not _is_symmetric(self.P):
            self.P = _make_symmetric(self.P)
        if not _is_symmetric(self.Q):
            self.Q = _make_symmetric(self.Q)
        if not _is_symmetric(self.R):
            self.R = _make_symmetric(self.R)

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

        参数：
            u: 控制输入 (l,1) 或 (l,)；若 B 为 None 则忽略

        返回：
            (x, P) 预测后的状态与协方差（同时写回对象内部）
        """
        if u is not None:
            u = _as_2d(np.asarray(u, dtype=float), "u")
            if self.B is None:
                raise KalmanFilterError("Control input u provided but B is None.")
            if u.shape[1] != 1:
                raise KalmanFilterError(f"u must be a column vector, got shape={u.shape}")
            if self.B.shape[1] != u.shape[0]:
                raise KalmanFilterError(f"B and u dimension mismatch: B={self.B.shape}, u={u.shape}")
            self.x = self.F @ self.x + self.B @ u
        else:
            self.x = self.F @ self.x

        self.P = self.F @ self.P @ self.F.T + self.Q
        self.P = _make_symmetric(self.P)  # 防止数值误差引入非对称
        return self.x.copy(), self.P.copy()

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步骤（融合观测）：
            y = z - Hx                       (创新)
            S = HPH^T + R                    (创新协方差)
            K = P H^T S^{-1}                 (卡尔曼增益)
            x = x + K y
            P = (I-KH)P(I-KH)^T + K R K^T    (Joseph 形式，数值更稳定)

        参数：
            z: 观测向量 (m,1) 或 (m,)

        返回：
            (x, P) 更新后的状态与协方差（同时写回对象内部）
        """
        z = _as_2d(np.asarray(z, dtype=float), "z")
        if z.shape == (self.m,):  # 不太会走到这里，因为 _as_2d 会 reshape
            z = z.reshape(-1, 1)
        if z.shape != (self.m, 1):
            raise KalmanFilterError(f"z must be (m,1); got {z.shape}, m={self.m}")

        # 创新
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = _make_symmetric(S)

        # 计算 S 的逆：优先用 solve 更稳健；必要时回退到 pinv
        try:
            # K = P H^T S^{-1} 等价于解线性方程 S^T X^T = (H P^T)^T
            # 这里直接解 S X = (H P)^T，然后转置
            PHt = self.P @ self.H.T  # (n,m)
            K = np.linalg.solve(S, PHt.T).T  # (n,m)
        except np.linalg.LinAlgError:
            # S 奇异或病态时使用伪逆（可能降低精度，但保证可用）
            K = (self.P @ self.H.T) @ np.linalg.pinv(S)

        # 更新状态
        self.x = self.x + K @ y

        # Joseph 形式更新协方差，保证数值上更接近对称半正定
        I = np.eye(self.n)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = _make_symmetric(self.P)

        return self.x.copy(), self.P.copy()


def demo_constant_velocity_1d(seed: int = 42) -> None:
    """
    演示：1D 匀速模型
        状态 x = [position, velocity]^T
        观测 z = position

    我们生成一段“真实轨迹”，加入观测噪声，然后用 KF 估计位置/速度。
    """
    rng = np.random.default_rng(seed)

    dt = 1.0

    # 状态转移矩阵 F（匀速模型）
    F = np.array([
        [1.0, dt],
        [0.0, 1.0],
    ])

    # 观测矩阵 H（只测位置）
    H = np.array([[1.0, 0.0]])

    # 过程噪声协方差 Q（可理解为加速度噪声映射到位置/速度）
    # 常见构造：假设加速度噪声方差为 sigma_a^2
    sigma_a = 0.2
    q11 = 0.25 * dt**4 * sigma_a**2
    q12 = 0.5 * dt**3 * sigma_a**2
    q22 = dt**2 * sigma_a**2
    Q = np.array([
        [q11, q12],
        [q12, q22],
    ])

    # 观测噪声协方差 R（位置测量噪声）
    sigma_z = 1.5
    R = np.array([[sigma_z**2]])

    # 初始状态与协方差
    x0 = np.array([[0.0], [1.0]])  # 初始位置0，速度1
    P0 = np.diag([10.0, 10.0])     # 初始不确定性较大

    kf = KalmanFilter(F=F, H=H, Q=Q, R=R, x=x0, P=P0)

    # 生成真实轨迹与观测
    steps = 30
    true_x = np.zeros((steps, 2))
    z_meas = np.zeros((steps, 1))

    x_true = x0.copy()
    for k in range(steps):
        # 真实系统推进（这里也加一点过程扰动，模拟真实不确定性）
        # 过程噪声：简单起见直接从 N(0,Q) 采样并加到状态
        w = rng.multivariate_normal(mean=np.zeros(2), cov=Q).reshape(2, 1)
        x_true = F @ x_true + w
        true_x[k] = x_true.ravel()

        # 观测：位置 + 噪声
        v = rng.normal(loc=0.0, scale=sigma_z)
        z_meas[k, 0] = (H @ x_true)[0, 0] + v

    # 滤波
    est = np.zeros((steps, 2))
    for k in range(steps):
        kf.predict()
        kf.update(z_meas[k])
        est[k] = kf.x.ravel()

    # 输出结果（控制台打印部分结果）
    print("k | true_pos  meas_pos  est_pos   true_vel  est_vel")
    print("-" * 58)
    for k in range(steps):
        print(
            f"{k:2d} | "
            f"{true_x[k,0]:8.3f}  {z_meas[k,0]:8.3f}  {est[k,0]:8.3f}   "
            f"{true_x[k,1]:8.3f}  {est[k,1]:8.3f}"
        )

    # 若你希望画图，可取消下面注释（需要 matplotlib）
    # import matplotlib.pyplot as plt
    # t = np.arange(steps)
    # plt.figure()
    # plt.plot(t, true_x[:, 0], label="true position")
    # plt.scatter(t, z_meas[:, 0], s=15, label="measured position", alpha=0.7)
    # plt.plot(t, est[:, 0], label="estimated position")
    # plt.legend()
    # plt.title("Kalman Filter - 1D Constant Velocity (Position)")
    # plt.show()


if __name__ == "__main__":
    try:
        demo_constant_velocity_1d()
    except (KalmanFilterError, ValueError, TypeError, np.linalg.LinAlgError) as e:
        # 统一的错误处理：打印清晰错误信息并以非 0 退出码退出
        raise SystemExit(f"Error: {e}") from e
```