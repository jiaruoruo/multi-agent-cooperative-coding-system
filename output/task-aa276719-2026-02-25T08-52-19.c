```c
/*
 * 冒泡排序（Bubble Sort）示例（C 语言）
 *
 * 特性：
 * 1) 完整可运行：从标准输入读取整数并排序输出
 * 2) 详细注释：解释关键步骤与设计考虑
 * 3) 最佳实践：函数拆分、const、size_t、边界检查、清晰输出
 * 4) 错误处理：输入校验、内存分配失败处理、参数合法性检查
 *
 * 编译：
 *   gcc -Wall -Wextra -O2 -std=c11 bubble_sort.c -o bubble_sort
 *
 * 运行示例：
 *   ./bubble_sort
 *   输入：
 *     5
 *     9 1 5 3 7
 *   输出：
 *     Sorted: 1 3 5 7 9
 */

#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>

/* 交换两个 int 的值：使用指针传入以修改原值 */
static void swap_int(int *a, int *b) {
    if (a == NULL || b == NULL) {
        return; /* 防御式编程：避免空指针解引用 */
    }
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

/*
 * 冒泡排序（升序）
 * 参数：
 *   arr: 待排序数组
 *   n  : 数组元素个数
 * 返回：
 *   true  表示成功
 *   false 表示参数不合法
 *
 * 说明：
 * - 冒泡排序时间复杂度 O(n^2)，适合小规模数据或教学演示
 * - 若某一轮没有发生交换，说明数组已排序，可提前结束（优化）
 */
static bool bubble_sort(int *arr, size_t n) {
    if (arr == NULL) {
        return false;
    }
    if (n < 2) {
        return true; /* 0 或 1 个元素天然有序 */
    }

    for (size_t i = 0; i < n - 1; ++i) {
        bool swapped = false;

        /* 每一轮会把当前最大元素“冒泡”到末尾，因此内层循环范围可缩小 */
        for (size_t j = 0; j < n - 1 - i; ++j) {
            if (arr[j] > arr[j + 1]) {
                swap_int(&arr[j], &arr[j + 1]);
                swapped = true;
            }
        }

        /* 如果这一轮没有发生交换，说明已经有序，提前结束 */
        if (!swapped) {
            break;
        }
    }

    return true;
}

/* 打印数组（用于输出结果） */
static void print_array(const int *arr, size_t n) {
    if (arr == NULL) {
        return;
    }
    for (size_t i = 0; i < n; ++i) {
        printf("%d%s", arr[i], (i + 1 == n) ? "" : " ");
    }
    putchar('\n');
}

int main(void) {
    size_t n = 0;

    /* 读取元素个数 n */
    printf("Enter number of elements: ");
    if (scanf("%zu", &n) != 1) {
        fprintf(stderr, "Error: failed to read element count.\n");
        return EXIT_FAILURE;
    }

    /* 对 n 做基本合理性限制，避免极端输入导致内存分配异常 */
    if (n == 0) {
        fprintf(stderr, "Error: element count must be > 0.\n");
        return EXIT_FAILURE;
    }
    if (n > 1000000) { /* 可按需求调整上限 */
        fprintf(stderr, "Error: element count too large.\n");
        return EXIT_FAILURE;
    }

    /* 动态分配数组 */
    int *arr = (int *)malloc(n * sizeof(int));
    if (arr == NULL) {
        fprintf(stderr, "Error: memory allocation failed.\n");
        return EXIT_FAILURE;
    }

    /* 读取 n 个整数 */
    printf("Enter %zu integers: ", n);
    for (size_t i = 0; i < n; ++i) {
        if (scanf("%d", &arr[i]) != 1) {
            fprintf(stderr, "\nError: failed to read integer at index %zu.\n", i);
            free(arr);
            return EXIT_FAILURE;
        }
    }

    /* 执行冒泡排序 */
    if (!bubble_sort(arr, n)) {
        fprintf(stderr, "Error: bubble_sort failed due to invalid parameters.\n");
        free(arr);
        return EXIT_FAILURE;
    }

    /* 输出排序结果 */
    printf("Sorted: ");
    print_array(arr, n);

    /* 释放内存 */
    free(arr);
    return EXIT_SUCCESS;
}
```