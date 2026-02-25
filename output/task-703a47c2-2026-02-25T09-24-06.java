```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
一个完整可运行的卡尔曼滤波（Kalman Filter）示例（Python / NumPy）

特点：
1) 通用线性卡尔曼滤波实现（离散时间、线性高斯系统）
2) 详细注释、最佳实践（类型标注、输入校验、异常处理、清晰结构）
3) 自带一个可运行 demo：对“匀速运动的一维位置/速度”进行滤波
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple
import numpy as np


class KalmanFilterError(Exception):
    """卡尔曼滤波相关错误。"""


def _as_2d_matrix(x: np.ndarray, name: str) -> np.ndarray:
    """确保输入为二维矩阵。"""
    if not isinstance(x, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(x)}")
    if x.ndim != 2:
        raise ValueError(f"{name} must be 2D, got shape {x.shape}")
    return x


def _as_1d_or_2d_vector(x: np.ndarray, name: str) -> np.ndarray:
    """
    允许输入 shape=(n,) 或 (n,1) 或 (1,n)。
    内部统一转换为列向量 (n,1)。
    """
    if not isinstance(x, np.ndarray):
        raise TypeError(f"{name} must be a numpy.ndarray, got {type(x)}")
    if x.ndim == 1:
        return x.reshape(-1, 1)
    if x.ndim == 2:
        if x.shape[0] == 1 and x.shape[1] >= 1:
            return x.reshape(-1, 1)
        if x.shape[1] == 1 and x.shape[0] >= 1:
            return x
    raise ValueError(f"{name} must be a vector with shape (n,), (n,1) or (1,n), got {x.shape}")


def _is_square(a: np.ndarray) -> bool:
    return a.ndim == 2 and a.shape[0] == a.shape[1]


def _check_finite(a: np.ndarray, name: str) -> None:
    if not np.isfinite(a).all():
        raise ValueError(f"{name} contains NaN or Inf.")


def _symmetrize(a: np.ndarray) -> np.ndarray:
    """数值上保证对称（常用于协方差矩阵的数值稳定）。"""
    return 0.5 * (a + a.T)


@dataclass
class KalmanFilter:
    """
    线性卡尔曼滤波器（离散时间）
    系统模型：
        x_k = F x_{k-1} + B u_k + w_k,   w_k ~ N(0, Q)
        z_k = H x_k + v_k,              v_k ~ N(0, R)

    变量含义：
        x: 状态向量 (n,1)
        P: 状态协方差 (n,n)
        F: 状态转移矩阵 (n,n)
        B: 控制矩阵 (n,m) 可选
        u: 控制输入 (m,1) 可选
        Q: 过程噪声协方差 (n,n)
        H: 观测矩阵 (k,n)
        R: 观测噪声协方差 (k,k)
    """

    # 系统矩阵
    F: np.ndarray
    H: np.ndarray
    Q: np.ndarray
    R: np.ndarray
    # 初始状态
    x: np.ndarray
    P: np.ndarray
    # 可选控制项
    B: Optional[np.ndarray] = None

    def __post_init__(self) -> None:
        """初始化后进行严格的维度和数值检查。"""
        self.F = _as_2d_matrix(self.F, "F")
        self.H = _as_2d_matrix(self.H, "H")
        self.Q = _as_2d_matrix(self.Q, "Q")
        self.R = _as_2d_matrix(self.R, "R")
        self.P = _as_2d_matrix(self.P, "P")
        self.x = _as_1d_or_2d_vector(self.x, "x")

        _check_finite(self.F, "F")
        _check_finite(self.H, "H")
        _check_finite(self.Q, "Q")
        _check_finite(self.R, "R")
        _check_finite(self.P, "P")
        _check_finite(self.x, "x")

        n = self.F.shape[0]
        if self.F.shape != (n, n):
            raise ValueError(f"F must be square (n,n). Got {self.F.shape}")
        if self.x.shape != (n, 1):
            raise ValueError(f"x must have shape (n,1) with n={n}. Got {self.x.shape}")
        if self.P.shape != (n, n):
            raise ValueError(f"P must have shape (n,n) with n={n}. Got {self.P.shape}")
        if self.Q.shape != (n, n):
            raise ValueError(f"Q must have shape (n,n) with n={n}. Got {self.Q.shape}")

        k = self.H.shape[0]
        if self.H.shape[1] != n:
            raise ValueError(f"H must have shape (k,n). Got {self.H.shape}, expected n={n}")
        if self.R.shape != (k, k):
            raise ValueError(f"R must have shape (k,k) with k={k}. Got {self.R.shape}")

        if self.B is not None:
            self.B = _as_2d_matrix(self.B, "B")
            _check_finite(self.B, "B")
            if self.B.shape[0] != n:
                raise ValueError(f"B must have shape (n,m). Got {self.B.shape}, expected n={n}")

        if not _is_square(self.P) or not _is_square(self.Q) or not _is_square(self.R):
            raise ValueError("P, Q, R must be square matrices.")

        # 协方差矩阵一般应为半正定，对称；这里做对称化以增强数值稳定性
        self.P = _symmetrize(self.P)
        self.Q = _symmetrize(self.Q)
        self.R = _symmetrize(self.R)

    @property
    def n(self) -> int:
        """状态维度 n。"""
        return self.F.shape[0]

    @property
    def k(self) -> int:
        """观测维度 k。"""
        return self.H.shape[0]

    def predict(self, u: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        预测步骤：
            x = F x + B u
            P = F P F^T + Q

        参数：
            u: 控制输入向量 (m,1) 或 (m,)

        返回：
            (x, P): 预测后的状态与协方差（内部状态也会更新）
        """
        # 状态预测
        if self.B is not None:
            if u is None:
                raise KalmanFilterError("Control input u is required because B is provided.")
            u_vec = _as_1d_or_2d_vector(np.asarray(u), "u")
            m = self.B.shape[1]
            if u_vec.shape != (m, 1):
                raise ValueError(f"u must have shape (m,1) with m={m}. Got {u_vec.shape}")
            _check_finite(u_vec, "u")
            self.x = self.F @ self.x + self.B @ u_vec
        else:
            if u is not None:
                raise KalmanFilterError("u is provided but B is None; cannot apply control input.")
            self.x = self.F @ self.x

        # 协方差预测
        self.P = self.F @ self.P @ self.F.T + self.Q
        self.P = _symmetrize(self.P)

        return self.x.copy(), self.P.copy()

    def update(self, z: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        更新步骤（测量校正）：
            y = z - H x                   # 创新（残差）
            S = H P H^T + R               # 创新协方差
            K = P H^T S^{-1}              # 卡尔曼增益
            x = x + K y
            P = (I - K H) P (I - K H)^T + K R K^T    # Joseph 形式，更稳定

        参数：
            z: 观测向量 (k,1) 或 (k,)

        返回：
            (x, P): 更新后的状态与协方差（内部状态也会更新）
        """
        z = _as_1d_or_2d_vector(np.asarray(z), "z")
        if z.shape != (self.k, 1):
            raise ValueError(f"z must have shape (k,1) with k={self.k}. Got {z.shape}")
        _check_finite(z, "z")

        # 创新/残差
        y = z - (self.H @ self.x)

        # 创新协方差
        S = self.H @ self.P @ self.H.T + self.R
        S = _symmetrize(S)

        # 数值稳定：避免直接求逆，使用 solve 解线性方程
        # 需要解：K = P H^T S^{-1} => K^T = S^{-T} H P^T = solve(S, (H P)^T)
        try:
            HP = self.H @ self.P
            K_T = np.linalg.solve(S, HP).T  # (n,k)
            K = K_T
        except np.linalg.LinAlgError as e:
            raise KalmanFilterError(f"Failed to solve for Kalman gain (S may be singular). {e}") from e

        # 状态更新
        self.x = self.x + K @ y

        # 协方差更新（Joseph 形式，保持对称/半正定更稳定）
        I = np.eye(self.n)
        KH = K @ self.H
        self.P = (I - KH) @ self.P @ (I - KH).T + K @ self.R @ K.T
        self.P = _symmetrize(self.P)

        return self.x.copy(), self.P.copy()


def demo_constant_velocity_1d(seed: int = 42) -> None:
    """
    Demo：一维匀速模型
        状态 x = [position, velocity]^T
        观测 z = [position]（只能测到位置）
    """
    rng = np.random.default_rng(seed)

    # 离散时间间隔
    dt = 1.0

    # 状态转移矩阵 F
    F = np.array([
        [1.0, dt],
        [0.0, 1.0],
    ])

    # 观测矩阵 H（只观测位置）
    H = np.array([[1.0, 0.0]])

    # 过程噪声协方差 Q（假设加速度噪声）
    # 常见的 CV 模型过程噪声（加速度白噪声）离散化形式：
    # Q = sigma_a^2 * [[dt^4/4, dt^3/2],
    #                  [dt^3/2, dt^2]]
    sigma_a = 0.4
    Q = (sigma_a**2) * np.array([
        [dt**4 / 4.0, dt**3 / 2.0],
        [dt**3 / 2.0, dt**2],
    ])

    # 观测噪声协方差 R（位置测量噪声）
    sigma_z = 1.5
    R = np.array([[sigma_z**2]])

    # 初始状态与协方差（可以根据经验设定）
    x0 = np.array([0.0, 1.0])  # 初始位置 0，速度 1
    P0 = np.diag([10.0, 10.0])

    kf = KalmanFilter(F=F, H=H, Q=Q, R=R, x=x0, P=P0)

    # 生成一段“真实轨迹”与“带噪观测”
    steps = 30
    true_x = np.zeros((steps, 2))
    meas_z = np.zeros((steps, 1))
    est_x = np.zeros((steps, 2))

    # 真实初值
    x_true = np.array([[0.0], [1.2]])

    for t in range(steps):
        # 真实系统演化：加入过程噪声（这里用简单方式模拟）
        # 注：这只是 demo 的噪声生成方式；实际中 w_k 应满足 Q 的统计特性
        a_noise = rng.normal(0.0, sigma_a)
        x_true = np.array([
            [x_true[0, 0] + x_true[1, 0] * dt + 0.5 * a_noise * dt**2],
            [x_true[1, 0] + a_noise * dt],
        ])

        # 观测：位置 + 测量噪声
        z = np.array([[x_true[0, 0] + rng.normal(0.0, sigma_z)]])

        # 记录
        true_x[t, :] = x_true.ravel()
        meas_z[t, :] = z.ravel()

        # 卡尔曼滤波：predict + update
        kf.predict()
        x_est, _ = kf.update(z)

        est_x[t, :] = x_est.ravel()

    # 输出结果（不依赖任何第三方绘图库，保证“完整可运行”）
    np.set_printoptions(precision=3, suppress=True)
    print("t | true_pos  meas_pos  est_pos   true_vel  est_vel")
    print("--+-------------------------------------------------")
    for t in range(steps):
        print(
            f"{t:2d}| "
            f"{true_x[t,0]:8.3f}  {meas_z[t,0]:8.3f}  {est_x[t,0]:8.3f}  "
            f"{true_x[t,1]:8.3f}  {est_x[t,1]:8.3f}"
        )


def main() -> None:
    try:
        demo_constant_velocity_1d()
    except (KalmanFilterError, ValueError, TypeError) as e:
        # 必要的错误处理：明确打印错误并以非零状态退出（这里用 raise 也可）
        print(f"[ERROR] {e}")
        raise


if __name__ == "__main__":
    main()
```

运行方式：
- 保存为 `kalman_filter.py`
- 执行：`python3 kalman_filter.py`

如果你希望我把它改成“支持多传感器观测”、“扩展卡尔曼滤波（EKF）/无迹卡尔曼滤波（UKF）”、或加上 matplotlib 可视化，也可以继续提需求。