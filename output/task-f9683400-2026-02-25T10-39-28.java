下面给出一个**完整可运行**的“画圆”算法示例，使用经典的 **中点画圆算法（Midpoint Circle Algorithm / Bresenham Circle）**。代码使用 Python + Tkinter 在窗口中绘制圆，并包含**详细注释、最佳实践结构、必要的错误处理**。

> 运行方式：确保本机有 Python 3（一般自带 Tkinter）。将代码保存为 `draw_circle.py` 后执行：`python draw_circle.py`

```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
使用中点画圆算法（Midpoint Circle Algorithm / Bresenham Circle）在 Tkinter Canvas 上绘制圆。

特点：
- 完整可运行（Python 3 + Tkinter）
- 详细注释
- 最佳实践：函数拆分、类型标注、输入校验、异常处理
- 必要错误处理：参数校验、Canvas 边界检查、主程序异常兜底
"""

from __future__ import annotations

import sys
import tkinter as tk
from dataclasses import dataclass
from typing import Iterable, Tuple, Optional


Point = Tuple[int, int]


@dataclass(frozen=True)
class Circle:
    """圆的数据结构。"""
    cx: int
    cy: int
    r: int


class CircleDrawer:
    """
    在 Tkinter Canvas 上绘制像素级圆（用小矩形模拟像素点）。
    """

    def __init__(self, canvas: tk.Canvas, pixel_size: int = 1) -> None:
        if pixel_size <= 0:
            raise ValueError("pixel_size 必须为正整数。")
        self.canvas = canvas
        self.pixel_size = pixel_size

    def draw_circle_midpoint(
        self,
        circle: Circle,
        color: str = "black",
        clip_to_canvas: bool = True,
    ) -> None:
        """
        使用中点画圆算法绘制圆的轮廓。

        :param circle: Circle(cx, cy, r)
        :param color: 绘制颜色
        :param clip_to_canvas: 是否对超出画布的点进行裁剪（避免无效绘制）
        """
        self._validate_circle(circle)

        # 生成圆周上的像素点
        points = list(self._midpoint_circle_points(circle.cx, circle.cy, circle.r))

        # 绘制点（像素点用小矩形表示）
        for x, y in points:
            if clip_to_canvas and not self._in_canvas(x, y):
                continue
            self._draw_pixel(x, y, color=color)

    def _draw_pixel(self, x: int, y: int, color: str = "black") -> None:
        """
        绘制一个“像素点”（用小矩形模拟）。
        pixel_size=1 时相当于 1x1 的点；更大时点更明显。
        """
        ps = self.pixel_size
        # create_rectangle(x1, y1, x2, y2) 的右下角是包含式/不包含式在不同实现略有差异
        # 这里用 x+ps, y+ps 保证可见。
        self.canvas.create_rectangle(x, y, x + ps, y + ps, outline=color, fill=color)

    def _in_canvas(self, x: int, y: int) -> bool:
        """
        判断点是否在画布范围内。
        """
        width = int(self.canvas.cget("width"))
        height = int(self.canvas.cget("height"))
        return 0 <= x < width and 0 <= y < height

    @staticmethod
    def _validate_circle(circle: Circle) -> None:
        """
        基础参数校验，避免算法出现无意义或错误行为。
        """
        if not isinstance(circle.cx, int) or not isinstance(circle.cy, int) or not isinstance(circle.r, int):
            raise TypeError("Circle 的 cx/cy/r 必须为 int。")
        if circle.r <= 0:
            raise ValueError("半径 r 必须为正整数。")

    @staticmethod
    def _midpoint_circle_points(cx: int, cy: int, r: int) -> Iterable[Point]:
        """
        中点画圆算法：
        利用 8 对称性，只计算 1/8 圆弧上的点，然后映射到其它象限。

        返回：圆周上的点集合（可能包含重复点，通常不影响绘制）
        """
        x = 0
        y = r

        # 决策参数（中点算法的核心）
        # 初始：p0 = 1 - r
        p = 1 - r

        # x 从 0 递增到 y（覆盖 45°）
        while x <= y:
            # 8 对称点
            yield from CircleDrawer._eight_symmetric_points(cx, cy, x, y)

            x += 1
            if p < 0:
                # 中点在圆内：选择 E（x+1, y）
                p = p + 2 * x + 1
            else:
                # 中点在圆外/边上：选择 SE（x+1, y-1）
                y -= 1
                p = p + 2 * x + 1 - 2 * y

    @staticmethod
    def _eight_symmetric_points(cx: int, cy: int, x: int, y: int) -> Iterable[Point]:
        """
        将 1/8 圆弧点 (x, y) 映射到 8 个对称点。
        """
        return (
            (cx + x, cy + y),
            (cx - x, cy + y),
            (cx + x, cy - y),
            (cx - x, cy - y),
            (cx + y, cy + x),
            (cx - y, cy + x),
            (cx + y, cy - x),
            (cx - y, cy - x),
        )


def main() -> int:
    """
    主程序入口：
    - 创建窗口与画布
    - 绘制示例圆
    - 运行事件循环
    """
    try:
        root = tk.Tk()
        root.title("Midpoint Circle Drawing Demo")

        canvas_width = 600
        canvas_height = 400

        canvas = tk.Canvas(root, width=canvas_width, height=canvas_height, bg="white")
        canvas.pack(fill=tk.BOTH, expand=True)

        drawer = CircleDrawer(canvas=canvas, pixel_size=2)

        # 示例：绘制多个圆
        circles = [
            Circle(cx=300, cy=200, r=150),
            Circle(cx=300, cy=200, r=100),
            Circle(cx=300, cy=200, r=50),
        ]

        colors = ["#1f77b4", "#ff7f0e", "#2ca02c"]

        for c, col in zip(circles, colors):
            drawer.draw_circle_midpoint(c, color=col, clip_to_canvas=True)

        # 额外：画出圆心（方便观察）
        drawer._draw_pixel(300, 200, color="red")

        root.mainloop()
        return 0

    except (ValueError, TypeError, tk.TclError) as e:
        # 常见错误：参数不合法、Tk 初始化失败、Canvas 相关异常等
        print(f"错误：{e}", file=sys.stderr)
        return 1
    except Exception as e:
        # 兜底：避免程序无提示崩溃（生产环境可改为日志记录）
        print(f"未知错误：{e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
```

如果你希望输出的是“纯算法”（只返回点坐标列表、不依赖 GUI），或希望在 OpenCV / Pygame / Web Canvas 上绘制，我也可以按你的目标环境改写。