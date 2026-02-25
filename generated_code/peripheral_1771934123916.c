
// I2C传感器控制 (以BME280为例)
#include "stm32f4xx_hal.h"

#define BME280_I2C_ADDR     0x76 << 1
#define BME280_REG_TEMP     0xFA
#define BME280_REG_PRESS    0xF7
#define BME280_REG_HUM      0xFD

extern I2C_HandleTypeDef hi2c1;

// 读取寄存器
HAL_StatusTypeDef BME280_ReadReg(uint8_t reg, uint8_t *data, uint16_t len) {
    return HAL_I2C_Mem_Read(&hi2c1, BME280_I2C_ADDR, reg, 
                            I2C_MEMADD_SIZE_8BIT, data, len, 100);
}

// 写入寄存器
HAL_StatusTypeDef BME280_WriteReg(uint8_t reg, uint8_t data) {
    return HAL_I2C_Mem_Write(&hi2c1, BME280_I2C_ADDR, reg,
                             I2C_MEMADD_SIZE_8BIT, &data, 1, 100);
}

// 读取温度
float BME280_ReadTemperature(void) {
    uint8_t data[3];
    int32_t adc_T;
    
    BME280_ReadReg(BME280_REG_TEMP, data, 3);
    
    adc_T = (data[0] << 12) | (data[1] << 4) | (data[2] >> 4);
    
    // 温度补偿计算
    float temp = adc_T / 5120.0f;
    
    return temp;
}

// 初始化传感器
void BME280_Init(void) {
    // 配置传感器参数
    BME280_WriteReg(0xF2, 0x01);  // 湿度采样
    BME280_WriteReg(0xF4, 0x27);  // 温度/压力采样，正常模式
    BME280_WriteReg(0xF5, 0xA0);  // 配置寄存器
    
    HAL_Delay(100);
}
