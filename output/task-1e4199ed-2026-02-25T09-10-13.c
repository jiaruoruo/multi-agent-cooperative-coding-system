```c
/*
 * 鸡兔同笼（Heads and Legs）问题：
 * 已知：
 *   头的总数 heads（鸡+兔）
 *   脚的总数 legs（鸡2只脚，兔4只脚）
 * 求：
 *   鸡的数量 chickens
 *   兔的数量 rabbits
 *
 * 数学模型：
 *   chickens + rabbits = heads
 *   2*chickens + 4*rabbits = legs
 *
 * 推导：
 *   由第二式减去第一式*2：
 *     2*chickens + 4*rabbits - 2*(chickens + rabbits) = legs - 2*heads
 *     2*rabbits = legs - 2*heads
 *     rabbits = (legs - 2*heads) / 2
 *   chickens = heads - rabbits
 *
 * 可行性条件：
 *   1) heads >= 0, legs >= 0
 *   2) legs 必须为偶数（因为 2*chickens + 4*rabbits 一定是偶数）
 *   3) legs 在 [2*heads, 4*heads] 之间（全是鸡到全是兔）
 *   4) rabbits 计算结果必须是整数且 >= 0，同时 chickens >= 0
 *
 * 编译：
 *   gcc -Wall -Wextra -O2 -std=c11 -o chickrabbit chickrabbit.c
 *
 * 运行：
 *   ./chickrabbit
 */

#include <stdio.h>
#include <stdlib.h>
#include <errno.h>
#include <limits.h>

/* 从标准输入读取一个 long long，带错误处理 */
static int read_long_long(const char *prompt, long long *out) {
    char buf[128];

    if (prompt) {
        fputs(prompt, stdout);
        fflush(stdout);
    }

    if (!fgets(buf, sizeof(buf), stdin)) {
        /* 读取失败（EOF 或 I/O 错误） */
        return 0;
    }

    errno = 0;
    char *end = NULL;
    long long val = strtoll(buf, &end, 10);

    /* 没有任何数字被解析 */
    if (end == buf) return 0;

    /* 检测溢出 */
    if (errno == ERANGE) return 0;

    /* 允许末尾有空白，但不允许有其它非空白字符 */
    while (*end == ' ' || *end == '\t' || *end == '\n' || *end == '\r') {
        end++;
    }
    if (*end != '\0') return 0;

    *out = val;
    return 1;
}

/* 解决鸡兔同笼：成功返回1，失败返回0 */
static int solve_chicken_rabbit(long long heads, long long legs,
                                long long *chickens, long long *rabbits) {
    /* 基本合法性检查 */
    if (heads < 0 || legs < 0) return 0;

    /* 脚数必须为偶数 */
    if ((legs % 2) != 0) return 0;

    /* 边界：最少 2*heads（全鸡），最多 4*heads（全兔） */
    /* 注意溢出：使用 long long 并进行简单保护 */
    if (heads > LLONG_MAX / 4) return 0; /* 防止 4*heads 溢出 */

    long long min_legs = 2 * heads;
    long long max_legs = 4 * heads;

    if (legs < min_legs || legs > max_legs) return 0;

    /*
     * rabbits = (legs - 2*heads)/2
     * 由于 legs 和 2*heads 都是偶数，因此差值为偶数，除2应为整数
     */
    long long diff = legs - 2 * heads;
    if ((diff % 2) != 0) return 0;

    long long r = diff / 2;
    long long c = heads - r;

    if (r < 0 || c < 0) return 0;

    *rabbits = r;
    *chickens = c;
    return 1;
}

int main(void) {
    long long heads = 0;
    long long legs = 0;

    if (!read_long_long("请输入头的总数 heads（非负整数）：", &heads)) {
        fprintf(stderr, "输入 heads 解析失败，请输入有效的整数。\n");
        return EXIT_FAILURE;
    }
    if (!read_long_long("请输入脚的总数 legs（非负整数）：", &legs)) {
        fprintf(stderr, "输入 legs 解析失败，请输入有效的整数。\n");
        return EXIT_FAILURE;
    }

    long long chickens = 0, rabbits = 0;
    if (!solve_chicken_rabbit(heads, legs, &chickens, &rabbits)) {
        fprintf(stderr,
                "无解：请检查输入是否满足条件（legs为偶数，且 2*heads <= legs <= 4*heads）。\n");
        return EXIT_FAILURE;
    }

    printf("解：鸡 = %lld，兔 = %lld\n", chickens, rabbits);
    return EXIT_SUCCESS;
}
```