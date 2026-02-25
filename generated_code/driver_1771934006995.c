
// STM32 GPIO 驱动示例 (C语言)
#include "stm32f4xx_hal.h"
#include "gpio_driver.h"

/**
 * @brief  GPIO初始化
 * @param  GPIOx: GPIO端口 (GPIOA, GPIOB, etc.)
 * @param  GPIO_Pin: GPIO引脚
 * @param  mode: GPIO模式
 * @retval HAL状态
 */
HAL_StatusTypeDef GPIO_Driver_Init(GPIO_TypeDef *GPIOx, uint16_t GPIO_Pin, uint32_t mode) {
    GPIO_InitTypeDef GPIO_InitStruct = {0};
    
    // 使能时钟
    if (GPIOx == GPIOA) {
        __HAL_RCC_GPIOA_CLK_ENABLE();
    } else if (GPIOx == GPIOB) {
        __HAL_RCC_GPIOB_CLK_ENABLE();
    }
    
    // 配置GPIO
    GPIO_InitStruct.Pin = GPIO_Pin;
    GPIO_InitStruct.Mode = mode;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_HIGH;
    
    HAL_GPIO_Init(GPIOx, &GPIO_InitStruct);
    
    return HAL_OK;
}

/**
 * @brief  写入GPIO引脚
 */
void GPIO_Driver_WritePin(GPIO_TypeDef *GPIOx, uint16_t GPIO_Pin, GPIO_PinState PinState) {
    HAL_GPIO_WritePin(GPIOx, GPIO_Pin, PinState);
}

/**
 * @brief  读取GPIO引脚
 */
GPIO_PinState GPIO_Driver_ReadPin(GPIO_TypeDef *GPIOx, uint16_t GPIO_Pin) {
    return HAL_GPIO_ReadPin(GPIOx, GPIO_Pin);
}
