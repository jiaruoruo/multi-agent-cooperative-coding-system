
// 嵌入式性能优化示例

// 1. 使用查找表替代计算
const uint8_t sin_table[256] = {
    128, 131, 134, 137, /* ... 预计算的sin值 */
};

uint8_t fast_sin(uint8_t angle) {
    return sin_table[angle];
}

// 2. 位操作优化
static inline void set_bit(uint32_t *reg, uint8_t bit) {
    *reg |= (1 << bit);
}

static inline void clear_bit(uint32_t *reg, uint8_t bit) {
    *reg &= ~(1 << bit);
}

// 3. DMA传输减少CPU负载
void optimize_data_transfer(uint8_t *src, uint8_t *dst, uint32_t len) {
    // 使用DMA而不是CPU拷贝
    HAL_DMA_Start(&hdma, (uint32_t)src, (uint32_t)dst, len);
}

// 4. 循环展开
void fast_array_process(uint32_t *array, uint32_t len) {
    uint32_t i = 0;
    
    // 4次循环展开
    for (; i < len - 3; i += 4) {
        array[i] *= 2;
        array[i+1] *= 2;
        array[i+2] *= 2;
        array[i+3] *= 2;
    }
    
    // 处理剩余元素
    for (; i < len; i++) {
        array[i] *= 2;
    }
}

// 5. 内存对齐
typedef struct __attribute__((aligned(4))) {
    uint32_t timestamp;
    uint16_t sensor_data[16];
    uint8_t status;
} aligned_data_t;

// 6. 使用CCMRAM (STM32)
__attribute__((section(".ccmram")))
static uint32_t fast_buffer[256];
