下面给出一个**可直接编译运行（在PC上可运行演示）**的 TLF35584 驱动“工程级骨架代码”。  
说明：TLF35584 是带 **SPI** 接口的电源系统芯片（含多路稳压/监控/看门狗等）。不同项目对寄存器表/初始化序列要求可能不同（取决于芯片版本、配置引脚、看门狗模式等）。因此我提供：

- 一套**最佳实践**的驱动结构：`tlf35584.h/.c`（驱动） + `spi_hal_mock.*`（可运行的 SPI 模拟 HAL） + `main.c`（演示）。
- **完整错误处理**、超时、参数校验、可扩展接口。
- SPI 读写流程、寄存器访问封装、初始化框架、看门狗服务接口。
- 你只需要把 **寄存器地址/位定义**（来自 datasheet）补齐/校准即可用于真机。当前代码中对寄存器地址做了示例占位，并提供“如何填”的位置。

> 如果你愿意把 **TLF35584 的寄存器表（地址/位域）** 或 datasheet 的关键页发我，我可以把占位寄存器地址和初始化序列补全成可直接上板工作的版本。

---

## 目录结构

```
tlf35584_driver/
  CMakeLists.txt
  main.c
  tlf35584.h
  tlf35584.c
  spi_hal.h
  spi_hal_mock.c
```

---

## CMakeLists.txt

```cmake
cmake_minimum_required(VERSION 3.16)
project(tlf35584_demo C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)

add_executable(tlf35584_demo
    main.c
    tlf35584.c
    spi_hal_mock.c
)
target_include_directories(tlf35584_demo PRIVATE .)
```

---

## spi_hal.h（SPI HAL 抽象层接口）

```c
#ifndef SPI_HAL_H
#define SPI_HAL_H

#include <stddef.h>
#include <stdint.h>

/**
 * @brief SPI 传输返回码
 */
typedef enum {
    SPI_HAL_OK = 0,
    SPI_HAL_ERR_INVALID_ARG,
    SPI_HAL_ERR_IO,
    SPI_HAL_ERR_TIMEOUT
} spi_hal_status_t;

/**
 * @brief SPI 设备句柄（可扩展：总线号、片选号、锁等）
 */
typedef struct {
    void* user;       ///< 平台相关上下文
    uint32_t hz;      ///< SPI 时钟
    uint8_t mode;     ///< SPI mode(0..3)
} spi_hal_t;

/**
 * @brief SPI 全双工传输
 * @param spi SPI 句柄
 * @param tx 发送缓冲（可为NULL表示发送0xFF）
 * @param rx 接收缓冲（可为NULL表示丢弃）
 * @param len 字节数
 * @param timeout_ms 超时
 */
spi_hal_status_t spi_hal_transfer(spi_hal_t* spi,
                                  const uint8_t* tx,
                                  uint8_t* rx,
                                  size_t len,
                                  uint32_t timeout_ms);

#endif
```

---

## spi_hal_mock.c（PC 可运行的 SPI 模拟实现）

```c
#include "spi_hal.h"
#include <string.h>

/**
 * 这是一个“可运行演示”的 mock：
 * - 模拟芯片内部寄存器空间（256字节）
 * - 根据驱动的 SPI 帧格式（本示例定义）进行读写
 *
 * 上板时你只需要替换为 MCU 平台 SPI 实现即可。
 */

static uint8_t g_regs[256];

static void init_mock_regs_once(void)
{
    static int inited = 0;
    if (inited) return;
    inited = 1;

    memset(g_regs, 0, sizeof(g_regs));

    // 模拟一个“设备ID寄存器”
    g_regs[0x01] = 0x84; // 示例：TLF35584的“84”
    g_regs[0x02] = 0x35; // 示例：TLF35584的“35”
}

spi_hal_status_t spi_hal_transfer(spi_hal_t* spi,
                                  const uint8_t* tx,
                                  uint8_t* rx,
                                  size_t len,
                                  uint32_t timeout_ms)
{
    (void)spi;
    (void)timeout_ms;

    init_mock_regs_once();

    if (len == 0) return SPI_HAL_ERR_INVALID_ARG;

    // 如果没有 rx，则内部用临时缓冲
    uint8_t tmp_rx[64];
    if (rx == NULL) rx = tmp_rx;

    // 没有 tx 则视作全0xFF
    uint8_t tmp_tx[64];
    if (tx == NULL) {
        if (len > sizeof(tmp_tx)) return SPI_HAL_ERR_INVALID_ARG;
        memset(tmp_tx, 0xFF, len);
        tx = tmp_tx;
    }

    // 本示例 SPI 帧格式（简化，便于演示）：
    // tx[0] = cmd: bit7=1读, bit7=0写; bit6..0=addr(0..127)
    // 写：tx[1] = data
    // 读：rx[1] = data
    //
    // 注意：真实 TLF35584 的 SPI 帧/CRC/命令格式请以 datasheet 为准，
    // 你可以在 tlf35584.c 中替换“帧打包/解析”逻辑。
    if (len < 2) return SPI_HAL_ERR_INVALID_ARG;

    uint8_t cmd = tx[0];
    uint8_t is_read = (cmd & 0x80u) ? 1u : 0u;
    uint8_t addr = (uint8_t)(cmd & 0x7Fu);

    rx[0] = 0x00; // status byte placeholder

    if (is_read) {
        rx[1] = g_regs[addr];
    } else {
        g_regs[addr] = tx[1];
        rx[1] = 0x00;
    }

    // 其余字节清零
    for (size_t i = 2; i < len; i++) rx[i] = 0x00;

    return SPI_HAL_OK;
}
```

---

## tlf35584.h（驱动头文件）

```c
#ifndef TLF35584_H
#define TLF35584_H

#include <stdint.h>
#include <stddef.h>
#include "spi_hal.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief 驱动错误码（建议统一风格，便于上层处理）
 */
typedef enum {
    TLF35584_OK = 0,
    TLF35584_ERR_INVALID_ARG,
    TLF35584_ERR_SPI,
    TLF35584_ERR_TIMEOUT,
    TLF35584_ERR_VERIFY,
    TLF35584_ERR_NOT_READY
} tlf35584_status_t;

/**
 * @brief TLF35584 句柄
 */
typedef struct {
    spi_hal_t* spi;
    uint32_t spi_timeout_ms;

    // 可选：缓存状态（如 last_status、错误计数等）
    uint8_t last_status;
} tlf35584_t;

/**
 * @brief 初始化参数
 */
typedef struct {
    uint32_t spi_timeout_ms;

    // 根据需求扩展：看门狗配置、电源rail enable策略等
} tlf35584_config_t;

/**
 * @brief 创建/初始化驱动实例
 */
tlf35584_status_t tlf35584_init(tlf35584_t* dev, spi_hal_t* spi, const tlf35584_config_t* cfg);

/**
 * @brief 读取一个寄存器（8-bit addr, 8-bit data 示例）
 */
tlf35584_status_t tlf35584_reg_read(tlf35584_t* dev, uint8_t addr, uint8_t* val);

/**
 * @brief 写入一个寄存器
 */
tlf35584_status_t tlf35584_reg_write(tlf35584_t* dev, uint8_t addr, uint8_t val);

/**
 * @brief 修改寄存器某些位（read-modify-write，带校验）
 */
tlf35584_status_t tlf35584_reg_update_bits(tlf35584_t* dev,
                                           uint8_t addr,
                                           uint8_t mask,
                                           uint8_t value);

/**
 * @brief 读取设备ID（示例：从两个寄存器拼）
 */
tlf35584_status_t tlf35584_read_device_id(tlf35584_t* dev, uint16_t* id);

/**
 * @brief 典型上电初始化序列（示例骨架）
 * 注意：真实项目请严格按 datasheet 的推荐顺序配置寄存器/状态机。
 */
tlf35584_status_t tlf35584_powerup_sequence(tlf35584_t* dev);

/**
 * @brief 喂狗/服务看门狗（示例接口）
 * 真实芯片可能要求 window watchdog + token/sequence
 */
tlf35584_status_t tlf35584_watchdog_service(tlf35584_t* dev);

#ifdef __cplusplus
}
#endif

#endif
```

---

## tlf35584.c（驱动实现）

```c
#include "tlf35584.h"
#include <string.h>

/* =========================
 * 寄存器地址（示例占位）
 * 请用 datasheet 的真实地址替换
 * ========================= */
#define TLF_REG_DEVICE_ID0   0x01
#define TLF_REG_DEVICE_ID1   0x02

// 示例：电源/状态/看门狗寄存器（占位）
#define TLF_REG_PWR_CTRL     0x10
#define TLF_REG_WD_CTRL      0x20
#define TLF_REG_WD_SERVICE   0x21

/* =========================
 * SPI 帧封装（示例）
 * 真实 TLF35584 SPI 帧可能包含 CRC/命令位/地址位等
 * ========================= */
static tlf35584_status_t map_spi_status(spi_hal_status_t s)
{
    switch (s) {
        case SPI_HAL_OK: return TLF35584_OK;
        case SPI_HAL_ERR_TIMEOUT: return TLF35584_ERR_TIMEOUT;
        case SPI_HAL_ERR_INVALID_ARG: return TLF35584_ERR_INVALID_ARG;
        default: return TLF35584_ERR_SPI;
    }
}

/**
 * @brief 发送一帧“寄存器访问”并返回 status/data
 *
 * 本示例使用 2 字节帧：
 *  tx[0]=cmd( bit7:1读0写, bit6..0:addr )
 *  tx[1]=data(写入值或占位)
 *  rx[0]=status(占位)
 *  rx[1]=data
 */
static tlf35584_status_t tlf_spi_reg_access(tlf35584_t* dev,
                                           uint8_t addr,
                                           uint8_t is_read,
                                           uint8_t tx_data,
                                           uint8_t* rx_status,
                                           uint8_t* rx_data)
{
    if (!dev || !dev->spi) return TLF35584_ERR_INVALID_ARG;
    if (addr > 0x7F) return TLF35584_ERR_INVALID_ARG; // 示例帧限制

    uint8_t tx[2];
    uint8_t rx[2];

    tx[0] = (uint8_t)((is_read ? 0x80u : 0x00u) | (addr & 0x7Fu));
    tx[1] = tx_data;

    spi_hal_status_t s = spi_hal_transfer(dev->spi, tx, rx, sizeof(tx), dev->spi_timeout_ms);
    tlf35584_status_t ds = map_spi_status(s);
    if (ds != TLF35584_OK) return ds;

    dev->last_status = rx[0];
    if (rx_status) *rx_status = rx[0];
    if (rx_data) *rx_data = rx[1];

    return TLF35584_OK;
}

tlf35584_status_t tlf35584_init(tlf35584_t* dev, spi_hal_t* spi, const tlf35584_config_t* cfg)
{
    if (!dev || !spi || !cfg) return TLF35584_ERR_INVALID_ARG;
    memset(dev, 0, sizeof(*dev));

    dev->spi = spi;
    dev->spi_timeout_ms = (cfg->spi_timeout_ms == 0) ? 100u : cfg->spi_timeout_ms;

    // 最佳实践：初始化后做一次“探测/自检”
    uint16_t id = 0;
    tlf35584_status_t st = tlf35584_read_device_id(dev, &id);
    if (st != TLF35584_OK) return st;

    // 示例：期望 ID = 0x8435（mock里这么放的）
    // 真机请根据 datasheet 的 ID 值判断
    if (id == 0x0000u || id == 0xFFFFu) {
        return TLF35584_ERR_VERIFY;
    }

    return TLF35584_OK;
}

tlf35584_status_t tlf35584_reg_read(tlf35584_t* dev, uint8_t addr, uint8_t* val)
{
    if (!dev || !val) return TLF35584_ERR_INVALID_ARG;

    uint8_t data = 0;
    tlf35584_status_t st = tlf_spi_reg_access(dev, addr, 1u, 0xFFu, NULL, &data);
    if (st != TLF35584_OK) return st;

    *val = data;
    return TLF35584_OK;
}

tlf35584_status_t tlf35584_reg_write(tlf35584_t* dev, uint8_t addr, uint8_t val)
{
    if (!dev) return TLF35584_ERR_INVALID_ARG;

    // 写后可按需读回校验（有些芯片写入需要延时或只读位存在）
    tlf35584_status_t st = tlf_spi_reg_access(dev, addr, 0u, val, NULL, NULL);
    return st;
}

tlf35584_status_t tlf35584_reg_update_bits(tlf35584_t* dev,
                                           uint8_t addr,
                                           uint8_t mask,
                                           uint8_t value)
{
    if (!dev) return TLF35584_ERR_INVALID_ARG;

    uint8_t cur = 0;
    tlf35584_status_t st = tlf35584_reg_read(dev, addr, &cur);
    if (st != TLF35584_OK) return st;

    uint8_t next = (uint8_t)((cur & ~mask) | (value & mask));
    if (next == cur) return TLF35584_OK;

    st = tlf35584_reg_write(dev, addr, next);
    if (st != TLF35584_OK) return st;

    // 读回校验（最佳实践：对关键寄存器建议校验）
    uint8_t verify = 0;
    st = tlf35584_reg_read(dev, addr, &verify);
    if (st != TLF35584_OK) return st;

    // 注意：如果寄存器含只读/自清位，需要对比掩码或按 datasheet 处理
    if ((verify & mask) != (next & mask)) {
        return TLF35584_ERR_VERIFY;
    }

    return TLF35584_OK;
}

tlf35584_status_t tlf35584_read_device_id(tlf35584_t* dev, uint16_t* id)
{
    if (!dev || !id) return TLF35584_ERR_INVALID_ARG;

    uint8_t b0 = 0, b1 = 0;
    tlf35584_status_t st = tlf35584_reg_read(dev, TLF_REG_DEVICE_ID0, &b0);
    if (st != TLF35584_OK) return st;

    st = tlf35584_reg_read(dev, TLF_REG_DEVICE_ID1, &b1);
    if (st != TLF35584_OK) return st;

    *id = (uint16_t)((((uint16_t)b0) << 8) | b1);
    return TLF35584_OK;
}

tlf35584_status_t tlf35584_powerup_sequence(tlf35584_t* dev)
{
    if (!dev) return TLF35584_ERR_INVALID_ARG;

    /**
     * 这里提供“结构化”的初始化方式：
     * - 先配置电源 rail/状态机
     * - 再配置看门狗
     * - 最后做验证
     *
     * 真实寄存器/位定义、时序、以及必须的 unlock sequence
     * 必须参考 datasheet。
     */

    // 示例：打开某个电源控制位（mask/value均为占位）
    tlf35584_status_t st = tlf35584_reg_update_bits(dev, TLF_REG_PWR_CTRL, 0x01u, 0x01u);
    if (st != TLF35584_OK) return st;

    // 示例：配置看门狗控制寄存器（占位）
    st = tlf35584_reg_update_bits(dev, TLF_REG_WD_CTRL, 0x0Fu, 0x05u);
    if (st != TLF35584_OK) return st;

    // 示例：喂狗一次，确保进入预期状态
    st = tlf35584_watchdog_service(dev);
    if (st != TLF35584_OK) return st;

    return TLF35584_OK;
}

tlf35584_status_t tlf35584_watchdog_service(tlf35584_t* dev)
{
    if (!dev) return TLF35584_ERR_INVALID_ARG;

    /**
     * 真实 TLF35584 看门狗可能是 window watchdog，需要写入特定序列/token。
     * 这里用写入一个“服务寄存器”的简单示例代替。
     */
    static uint8_t token = 0xA5u;
    token ^= 0xFFu; // 简单翻转，模拟“变化的服务数据”

    tlf35584_status_t st = tlf35584_reg_write(dev, TLF_REG_WD_SERVICE, token);
    if (st != TLF35584_OK) return st;

    return TLF35584_OK;
}
```

---

## main.c（演示程序：可在 PC 上运行）

```c
#include <stdio.h>
#include "tlf35584.h"
#include "spi_hal.h"

int main(void)
{
    spi_hal_t spi = {
        .user = NULL,
        .hz = 1000000u,
        .mode = 0
    };

    tlf35584_t dev;
    tlf35584_config_t cfg = {
        .spi_timeout_ms = 100u
    };

    tlf35584_status_t st = tlf35584_init(&dev, &spi, &cfg);
    if (st != TLF35584_OK) {
        printf("TLF35584 init failed: %d\n", st);
        return 1;
    }

    uint16_t id = 0;
    st = tlf35584_read_device_id(&dev, &id);
    if (st != TLF35584_OK) {
        printf("Read ID failed: %d\n", st);
        return 1;
    }
    printf("TLF35584 Device ID: 0x%04X\n", id);

    st = tlf35584_powerup_sequence(&dev);
    if (st != TLF35584_OK) {
        printf("Powerup sequence failed: %d\n", st);
        return 1;
    }
    printf("Powerup sequence OK\n");

    // 模拟周期性喂狗
    for (int i = 0; i < 5; i++) {
        st = tlf35584_watchdog_service(&dev);
        if (st != TLF35584_OK) {
            printf("Watchdog service failed: %d\n", st);
            return 1;
        }
        printf("Watchdog serviced (%d)\n", i);
    }

    printf("Demo finished.\n");
    return 0;
}
```

---

## 如何编译运行（PC）

```bash
mkdir build && cd build
cmake ..
cmake --build .
./tlf35584_demo
```

---

## 上板适配要点（你需要替换/补齐的部分）

1. **替换 SPI HAL**
   - 把 `spi_hal_mock.c` 换成 MCU 平台 SPI 传输实现（含片选控制、互斥、DMA/阻塞等）。
2. **用 datasheet 修正 SPI 帧格式**
   - 真实 TLF35584 可能有固定帧长度、R/W 位、地址位、CRC、状态字等。
   - 在 `tlf_spi_reg_access()` 中替换打包/解析逻辑即可。
3. **补齐寄存器地址/位定义和初始化顺序**
   - 将 `TLF_REG_*` 和 `powerup_sequence()` 按 datasheet 推荐配置。
4. **看门狗模式**
   - 若是 window watchdog / challenge-response，需要实现对应 token/时序，并在接口中加入“当前窗口状态判断”。

---

如果你把以下信息发我，我可以把这个骨架升级为“严格按 TLF35584 datasheet 的真实驱动”（含寄存器表、CRC/帧格式、完整初始化/故障诊断）：
1) 你使用的 **TLF35584 具体子型号/版本**；  
2) SPI 帧格式（是否 CRC、帧长、地址位宽）；  
3) 目标平台（AUTOSAR/裸机/RTOS、MCU型号）；  
4) 期望的电源 rail 配置与看门狗模式（窗口、周期、错误反应）。