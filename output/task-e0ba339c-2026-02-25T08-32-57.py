```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Bubble Sort（冒泡排序）示例程序

特性：
1) 完整可运行：可直接执行，支持命令行输入
2) 详细注释：解释关键步骤与实现细节
3) 最佳实践：类型注解、清晰的函数设计、main 入口、避免副作用
4) 错误处理：对输入与类型进行校验，提供友好错误信息
"""

from __future__ import annotations

from typing import List, Sequence, TypeVar, Callable, Optional


T = TypeVar("T")


def bubble_sort(
    items: Sequence[T],
    *,
    key: Optional[Callable[[T], object]] = None,
    reverse: bool = False
) -> List[T]:
    """
    使用冒泡排序对序列进行排序，并返回一个新的列表（不修改原序列）。

    参数：
        items: 需要排序的序列（如 list/tuple 等）
        key: 类似于内置 sorted 的 key，用于指定排序关键字
        reverse: 是否降序排序

    返回：
        排序后的新列表

    异常：
        TypeError: items 不是可迭代序列，或元素无法比较
        ValueError: items 为 None
    """
    if items is None:
        raise ValueError("items 不能为 None")

    # 将输入转为 list，保证我们在内部可交换元素且不影响外部对象
    arr: List[T] = list(items)

    # 处理 key：若未传入则使用元素本身作为比较依据
    if key is None:
        def key_func(x: T) -> object:
            return x
    else:
        key_func = key

    n = len(arr)
    if n < 2:
        return arr  # 长度为 0 或 1，无需排序

    # 冒泡排序核心：
    # 每一趟遍历会把“当前最大/最小（取决于 reverse）”的元素冒泡到末尾
    for i in range(n - 1):
        swapped = False  # 若本趟无交换，说明已经有序，可提前结束

        # 内层遍历到 n-1-i，因为末尾 i 个元素已在正确位置
        for j in range(0, n - 1 - i):
            try:
                left = key_func(arr[j])
                right = key_func(arr[j + 1])
                # 根据 reverse 决定是否交换：
                # 升序：left > right 则交换
                # 降序：left < right 则交换
                should_swap = (left > right) if not reverse else (left < right)
            except Exception as exc:
                # 捕获比较/取 key 可能抛出的异常，转成更易理解的错误信息
                raise TypeError(
                    f"元素在比较/计算 key 时失败：{exc}. "
                    f"请确保元素可比较，或提供正确的 key 函数。"
                ) from exc

            if should_swap:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swapped = True

        if not swapped:
            # 如果一趟下来没有任何交换，说明数组已经有序
            break

    return arr


def parse_int_list(user_input: str) -> List[int]:
    """
    将用户输入的字符串解析为整数列表。

    支持格式示例：
    - "3 1 2"
    - "3,1,2"
    - " 3, 1, 2 "

    异常：
        ValueError: 输入为空或包含无法解析为整数的内容
    """
    if user_input is None:
        raise ValueError("输入不能为空")

    s = user_input.strip()
    if not s:
        raise ValueError("输入不能为空，请输入若干整数，例如：3 1 2 或 3,1,2")

    # 统一分隔符：将逗号替换为空格，然后按空格切分
    parts = s.replace(",", " ").split()

    numbers: List[int] = []
    for p in parts:
        try:
            numbers.append(int(p))
        except ValueError as exc:
            raise ValueError(f"无法解析为整数：{p}") from exc

    return numbers


def main() -> None:
    """
    程序入口：
    1) 从命令行读取一组整数
    2) 执行冒泡排序
    3) 输出结果
    """
    print("请输入若干整数（用空格或逗号分隔），例如：3 1 2 或 3,1,2")
    raw = input("> ")

    try:
        nums = parse_int_list(raw)
        sorted_nums = bubble_sort(nums)  # 默认升序
        sorted_nums_desc = bubble_sort(nums, reverse=True)  # 降序示例

        print(f"原始数据：{nums}")
        print(f"升序结果：{sorted_nums}")
        print(f"降序结果：{sorted_nums_desc}")

    except (ValueError, TypeError) as exc:
        # 必要的错误处理：提供清晰提示，并以非 0 语义结束（此处仅打印）
        print(f"错误：{exc}")


if __name__ == "__main__":
    main()
```