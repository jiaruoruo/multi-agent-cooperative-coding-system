
// FreeRTOS任务示例
#include "FreeRTOS.h"
#include "task.h"
#include "queue.h"
#include "semphr.h"

// 任务句柄
TaskHandle_t xLedTaskHandle = NULL;
TaskHandle_t xUartTaskHandle = NULL;

// 队列句柄
QueueHandle_t xDataQueue = NULL;

// LED任务
void vLedTask(void *pvParameters) {
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xFrequency = pdMS_TO_TICKS(1000);
    
    for (;;) {
        // LED切换
        HAL_GPIO_TogglePin(GPIOA, GPIO_PIN_5);
        
        // 延时到下一个周期
        vTaskDelayUntil(&xLastWakeTime, xFrequency);
    }
}

// UART任务
void vUartTask(void *pvParameters) {
    uint8_t rx_data[64];
    
    for (;;) {
        // 等待串口数据
        if (HAL_UART_Receive(&huart1, rx_data, sizeof(rx_data), 100) == HAL_OK) {
            // 发送到队列
            xQueueSend(xDataQueue, &rx_data, portMAX_DELAY);
        }
        
        // 让出CPU
        taskYIELD();
    }
}

// RTOS初始化
void RTOS_Init(void) {
    // 创建队列
    xDataQueue = xQueueCreate(10, sizeof(uint8_t) * 64);
    
    // 创建任务
    xTaskCreate(vLedTask, "LED", 128, NULL, 1, &xLedTaskHandle);
    xTaskCreate(vUartTask, "UART", 256, NULL, 2, &xUartTaskHandle);
    
    // 启动调度器
    vTaskStartScheduler();
}
