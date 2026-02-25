import { Agent } from './base/Agent';
import { 
  IAgentConfig, 
  ITask, 
  IExecutionResult, 
  TaskType,
  TaskStatus
} from '../types';
import { MessageQueue } from '../communication/MessageQueue';
import { Protocol } from '../communication/Protocol';
import { AIService } from '../services/AIService';

/**
 * Codex 执行者智能体
 */
export class CodexWorker extends Agent {
  private messageQueue: MessageQueue;
  private managerId?: string;
  private aiService: AIService;

  constructor(
    config: IAgentConfig,
    messageQueue: MessageQueue,
    aiService: AIService
  ) {
    super(config);
    this.messageQueue = messageQueue;
    this.aiService = aiService;
  }

  /**
   * 初始化
   */
  protected async onInitialize(): Promise<void> {
    // 注册消息处理器
    this.messageQueue.registerHandler(this.config.id, async (message) => {
      await this.handleMessage(message);
    });

    console.log(`[${this.config.name}] Worker 已初始化`);
  }

  /**
   * 执行任务
   */
  protected async onExecuteTask(task: ITask): Promise<IExecutionResult> {
    console.log(`[${this.config.name}] 执行任务: ${task.description}`);

    const startTime = Date.now();

    try {
      // 🔧 所有任务类型统一调用真实AI生成代码
      console.log(`[${this.config.name}] 📝 任务类型: ${task.type}`);
      console.log(`[${this.config.name}] 🤖 调用真实AI生成代码...`);
      
      const result = await this.executeGenericTask(task);

      const executionTime = Date.now() - startTime;

      const executionResult: IExecutionResult = {
        success: true,
        data: result,
        metadata: {
          executionTime,
          worker: this.config.id,
          timestamp: new Date()
        },
        timestamp: new Date()
      };

      // 通知管理者任务完成
      if (this.managerId) {
        await this.notifyManager(task.id, executionResult);
      }

      return executionResult;

    } catch (error) {
      const executionTime = Date.now() - startTime;
      
      console.error(`[${this.config.name}] 任务执行失败:`, error);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        metadata: {
          executionTime,
          worker: this.config.id
        },
        timestamp: new Date()
      };
    }
  }

  /**
   * 执行后端开发任务
   */
  private async executeBackendTask(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行后端开发任务...`);

    // 模拟后端代码生成
    await this.simulateWork(2000);

    const code = `
// Express.js REST API 示例
import express from 'express';
import { Request, Response } from 'express';

const app = express();
app.use(express.json());

// GET 端点
app.get('/api/users', async (req: Request, res: Response) => {
  try {
    // 获取用户列表逻辑
    const users = await getUsersFromDatabase();
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST 端点
app.post('/api/users', async (req: Request, res: Response) => {
  try {
    const userData = req.body;
    const newUser = await createUser(userData);
    res.status(201).json({ success: true, data: newUser });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(\`Server running on port \${PORT}\`);
});
`;

    return {
      type: 'backend_api',
      code,
      description: '已生成 Express.js RESTful API 代码',
      files: [
        { name: 'server.ts', content: code }
      ],
      features: [
        'RESTful API 设计',
        '错误处理',
        'TypeScript 类型定义',
        'Express 中间件'
      ]
    };
  }

  /**
   * 执行代码生成任务
   */
  private async executeCodeGeneration(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行代码生成任务...`);

    await this.simulateWork(1500);

    const code = `
// 生成的代码示例
export class DataProcessor {
  private data: any[];

  constructor() {
    this.data = [];
  }

  /**
   * 添加数据
   */
  add(item: any): void {
    this.data.push(item);
  }

  /**
   * 处理数据
   */
  process(): any[] {
    return this.data.map(item => {
      // 数据处理逻辑
      return { ...item, processed: true };
    });
  }

  /**
   * 获取结果
   */
  getResults(): any[] {
    return this.data;
  }
}
`;

    return {
      type: 'code_generation',
      code,
      description: '已生成数据处理类代码',
      language: 'TypeScript'
    };
  }

  /**
   * 执行 API 设计任务
   */
  private async executeApiDesign(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行 API 设计任务...`);

    await this.simulateWork(1000);

    return {
      type: 'api_design',
      apiSpec: {
        version: '1.0.0',
        basePath: '/api/v1',
        endpoints: [
          {
            method: 'GET',
            path: '/users',
            description: '获取用户列表',
            parameters: [
              { name: 'page', type: 'number', required: false },
              { name: 'limit', type: 'number', required: false }
            ],
            response: {
              200: { description: '成功返回用户列表' },
              500: { description: '服务器错误' }
            }
          },
          {
            method: 'POST',
            path: '/users',
            description: '创建新用户',
            body: {
              username: 'string',
              email: 'string',
              password: 'string'
            },
            response: {
              201: { description: '用户创建成功' },
              400: { description: '请求参数错误' }
            }
          }
        ]
      },
      description: 'RESTful API 设计规范'
    };
  }

  /**
   * 执行数据库设计任务
   */
  private async executeDatabaseDesign(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行数据库设计任务...`);

    await this.simulateWork(1500);

    return {
      type: 'database_design',
      schema: {
        tables: [
          {
            name: 'users',
            columns: [
              { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
              { name: 'username', type: 'VARCHAR(50)', unique: true, notNull: true },
              { name: 'email', type: 'VARCHAR(100)', unique: true, notNull: true },
              { name: 'password_hash', type: 'VARCHAR(255)', notNull: true },
              { name: 'created_at', type: 'TIMESTAMP', default: 'CURRENT_TIMESTAMP' },
              { name: 'updated_at', type: 'TIMESTAMP', default: 'CURRENT_TIMESTAMP' }
            ],
            indexes: [
              { name: 'idx_username', columns: ['username'] },
              { name: 'idx_email', columns: ['email'] }
            ]
          }
        ],
        relations: []
      },
      description: '用户数据库表设计'
    };
  }

  /**
   * 执行测试生成任务
   */
  private async executeTestGeneration(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行测试生成任务...`);

    await this.simulateWork(1000);

    const testCode = `
import { describe, it, expect } from 'jest';
import { DataProcessor } from './DataProcessor';

describe('DataProcessor', () => {
  it('should add data successfully', () => {
    const processor = new DataProcessor();
    processor.add({ id: 1, name: 'test' });
    
    const results = processor.getResults();
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({ id: 1, name: 'test' });
  });

  it('should process data correctly', () => {
    const processor = new DataProcessor();
    processor.add({ id: 1, name: 'test' });
    
    const processed = processor.process();
    expect(processed[0].processed).toBe(true);
  });
});
`;

    return {
      type: 'test_generation',
      code: testCode,
      description: '已生成单元测试代码',
      framework: 'Jest'
    };
  }

  /**
   * 执行嵌入式驱动开发任务
   */
  private async executeEmbeddedDriver(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行嵌入式驱动开发任务...`);
    
    await this.simulateWork(2500);
    
    const code = `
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
`;
    
    return {
      type: 'embedded_driver',
      code,
      description: '已生成 STM32 GPIO 驱动代码',
      language: 'C',
      platform: 'STM32F4',
      features: [
        'HAL库支持',
        '时钟配置',
        '引脚初始化',
        '读写操作',
        '错误处理'
      ]
    };
  }

  /**
   * 执行嵌入式HAL层开发任务
   */
  private async executeEmbeddedHAL(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行嵌入式HAL层开发任务...`);
    
    await this.simulateWork(2000);
    
    const code = `
// 硬件抽象层 - UART接口
#ifndef __HAL_UART_H
#define __HAL_UART_H

#include <stdint.h>
#include <stdbool.h>

typedef enum {
    HAL_UART_OK = 0,
    HAL_UART_ERROR,
    HAL_UART_BUSY,
    HAL_UART_TIMEOUT
} HAL_UART_Status;

typedef struct {
    uint32_t baudrate;
    uint8_t  data_bits;
    uint8_t  stop_bits;
    uint8_t  parity;
} HAL_UART_Config;

// HAL接口函数
HAL_UART_Status HAL_UART_Init(uint8_t uart_id, const HAL_UART_Config *config);
HAL_UART_Status HAL_UART_Transmit(uint8_t uart_id, const uint8_t *data, uint16_t len, uint32_t timeout);
HAL_UART_Status HAL_UART_Receive(uint8_t uart_id, uint8_t *data, uint16_t len, uint32_t timeout);
bool HAL_UART_IsDataAvailable(uint8_t uart_id);

#endif // __HAL_UART_H
`;
    
    return {
      type: 'embedded_hal',
      code,
      description: '已生成硬件抽象层 UART 接口',
      language: 'C',
      features: [
        '统一接口',
        '平台无关',
        '易于移植',
        '配置灵活'
      ]
    };
  }

  /**
   * 执行嵌入式固件开发任务
   */
  private async executeEmbeddedFirmware(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行嵌入式固件开发任务...`);
    
    await this.simulateWork(3000);
    
    const code = `
// 嵌入式固件主程序
#include "stm32f4xx_hal.h"
#include "gpio_driver.h"
#include "uart_hal.h"

#define LED_PIN GPIO_PIN_5
#define LED_PORT GPIOA

// 系统初始化
void System_Init(void) {
    // HAL库初始化
    HAL_Init();
    
    // 系统时钟配置
    SystemClock_Config();
    
    // 外设初始化
    GPIO_Driver_Init(LED_PORT, LED_PIN, GPIO_MODE_OUTPUT_PP);
    
    HAL_UART_Config uart_config = {
        .baudrate = 115200,
        .data_bits = 8,
        .stop_bits = 1,
        .parity = 0
    };
    HAL_UART_Init(1, &uart_config);
}

// 主循环
int main(void) {
    System_Init();
    
    uint8_t rx_buffer[64];
    uint32_t counter = 0;
    
    while (1) {
        // LED闪烁
        GPIO_Driver_WritePin(LED_PORT, LED_PIN, GPIO_PIN_SET);
        HAL_Delay(500);
        GPIO_Driver_WritePin(LED_PORT, LED_PIN, GPIO_PIN_RESET);
        HAL_Delay(500);
        
        // 串口通信
        if (HAL_UART_IsDataAvailable(1)) {
            HAL_UART_Receive(1, rx_buffer, sizeof(rx_buffer), 100);
            // 处理接收数据
        }
        
        // 发送心跳
        if (++counter >= 2000) {
            counter = 0;
            const char *msg = "Heartbeat\\r\\n";
            HAL_UART_Transmit(1, (uint8_t*)msg, strlen(msg), 100);
        }
    }
}
`;
    
    return {
      type: 'embedded_firmware',
      code,
      description: '已生成嵌入式固件主程序',
      language: 'C',
      platform: 'STM32F4',
      features: [
        '系统初始化',
        'LED控制',
        'UART通信',
        '主循环设计',
        '心跳机制'
      ]
    };
  }

  /**
   * 执行RTOS任务开发
   */
  private async executeEmbeddedRTOS(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行RTOS任务开发...`);
    
    await this.simulateWork(2500);
    
    const code = `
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
`;
    
    return {
      type: 'embedded_rtos',
      code,
      description: '已生成 FreeRTOS 任务代码',
      language: 'C',
      rtos: 'FreeRTOS',
      features: [
        '多任务管理',
        '队列通信',
        '任务同步',
        '优先级调度',
        '资源共享'
      ]
    };
  }

  /**
   * 执行Bootloader开发
   */
  private async executeEmbeddedBootloader(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行Bootloader开发任务...`);
    
    await this.simulateWork(3000);
    
    const code = `
// 简单Bootloader实现
#include "stm32f4xx_hal.h"
#include "bootloader.h"

#define APP_ADDRESS     0x08008000
#define FLASH_SECTOR    FLASH_SECTOR_2

typedef void (*pFunction)(void);

// 跳转到应用程序
void Bootloader_JumpToApp(void) {
    uint32_t jumpAddress = *(__IO uint32_t*)(APP_ADDRESS + 4);
    pFunction jumpToApp = (pFunction)jumpAddress;
    
    // 禁用中断
    __disable_irq();
    
    // 设置主栈指针
    __set_MSP(*(__IO uint32_t*)APP_ADDRESS);
    
    // 跳转
    jumpToApp();
}

// Flash编程
HAL_StatusTypeDef Bootloader_FlashWrite(uint32_t address, uint8_t *data, uint32_t len) {
    HAL_StatusTypeDef status = HAL_OK;
    
    // 解锁Flash
    HAL_FLASH_Unlock();
    
    // 擦除扇区
    FLASH_EraseInitTypeDef EraseInitStruct;
    uint32_t SectorError = 0;
    
    EraseInitStruct.TypeErase = FLASH_TYPEERASE_SECTORS;
    EraseInitStruct.Sector = FLASH_SECTOR;
    EraseInitStruct.NbSectors = 1;
    EraseInitStruct.VoltageRange = FLASH_VOLTAGE_RANGE_3;
    
    if (HAL_FLASHEx_Erase(&EraseInitStruct, &SectorError) != HAL_OK) {
        status = HAL_ERROR;
    }
    
    // 编程
    for (uint32_t i = 0; i < len; i += 4) {
        uint32_t data_word = *(uint32_t*)(data + i);
        if (HAL_FLASH_Program(FLASH_TYPEPROGRAM_WORD, address + i, data_word) != HAL_OK) {
            status = HAL_ERROR;
            break;
        }
    }
    
    // 锁定Flash
    HAL_FLASH_Lock();
    
    return status;
}

// CRC校验
uint32_t Bootloader_CalculateCRC(uint32_t address, uint32_t len) {
    CRC_HandleTypeDef hcrc;
    hcrc.Instance = CRC;
    HAL_CRC_Init(&hcrc);
    
    return HAL_CRC_Calculate(&hcrc, (uint32_t*)address, len / 4);
}
`;
    
    return {
      type: 'embedded_bootloader',
      code,
      description: '已生成 Bootloader 代码',
      language: 'C',
      platform: 'STM32F4',
      features: [
        '应用程序跳转',
        'Flash编程',
        'CRC校验',
        '安全启动',
        '固件更新'
      ]
    };
  }

  /**
   * 执行通信协议实现
   */
  private async executeEmbeddedProtocol(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行通信协议实现任务...`);
    
    await this.simulateWork(2000);
    
    const code = `
// Modbus RTU 协议实现
#include <stdint.h>
#include <string.h>

#define MODBUS_SLAVE_ADDR   0x01
#define MODBUS_READ_REGS    0x03
#define MODBUS_WRITE_REG    0x06

// CRC16计算
uint16_t Modbus_CRC16(uint8_t *data, uint16_t len) {
    uint16_t crc = 0xFFFF;
    
    for (uint16_t i = 0; i < len; i++) {
        crc ^= data[i];
        for (uint8_t j = 0; j < 8; j++) {
            if (crc & 0x0001) {
                crc = (crc >> 1) ^ 0xA001;
            } else {
                crc >>= 1;
            }
        }
    }
    
    return crc;
}

// 构建读取寄存器请求
uint16_t Modbus_BuildReadRequest(uint8_t *buffer, uint8_t slave_addr, 
                                   uint16_t reg_addr, uint16_t reg_count) {
    buffer[0] = slave_addr;
    buffer[1] = MODBUS_READ_REGS;
    buffer[2] = (reg_addr >> 8) & 0xFF;
    buffer[3] = reg_addr & 0xFF;
    buffer[4] = (reg_count >> 8) & 0xFF;
    buffer[5] = reg_count & 0xFF;
    
    uint16_t crc = Modbus_CRC16(buffer, 6);
    buffer[6] = crc & 0xFF;
    buffer[7] = (crc >> 8) & 0xFF;
    
    return 8;
}

// 解析响应
bool Modbus_ParseResponse(uint8_t *response, uint16_t len, uint16_t *values) {
    // 校验CRC
    uint16_t crc_calc = Modbus_CRC16(response, len - 2);
    uint16_t crc_recv = response[len-2] | (response[len-1] << 8);
    
    if (crc_calc != crc_recv) {
        return false;
    }
    
    // 提取数据
    uint8_t byte_count = response[2];
    for (uint8_t i = 0; i < byte_count / 2; i++) {
        values[i] = (response[3 + i*2] << 8) | response[4 + i*2];
    }
    
    return true;
}
`;
    
    return {
      type: 'embedded_protocol',
      code,
      description: '已生成 Modbus RTU 协议实现',
      language: 'C',
      protocol: 'Modbus RTU',
      features: [
        'CRC16校验',
        '请求构建',
        '响应解析',
        '错误检测',
        '数据打包'
      ]
    };
  }

  /**
   * 执行外设控制开发
   */
  private async executeEmbeddedPeripheral(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行外设控制开发任务...`);
    
    await this.simulateWork(2000);
    
    const code = `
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
`;
    
    return {
      type: 'embedded_peripheral',
      code,
      description: '已生成 I2C 传感器控制代码 (BME280)',
      language: 'C',
      peripheral: 'I2C Sensor',
      features: [
        'I2C通信',
        '寄存器读写',
        '数据转换',
        '传感器初始化',
        '温度读取'
      ]
    };
  }

  /**
   * 执行性能优化
   */
  private async executeEmbeddedOptimization(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行性能优化任务...`);
    
    await this.simulateWork(2500);
    
    const code = `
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
`;
    
    return {
      type: 'embedded_optimization',
      code,
      description: '已生成嵌入式性能优化代码',
      language: 'C',
      optimizations: [
        '查找表',
        '位操作',
        'DMA传输',
        '循环展开',
        '内存对齐',
        '使用CCMRAM'
      ],
      performance_gain: '30-50% CPU使用率降低'
    };
  }

  /**
   * 执行通用任务 - 使用真实AI生成代码
   */
  private async executeGenericTask(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 执行通用任务，调用AI生成代码...`);

    try {
      // 调用真实的 AI 服务生成代码
      const generatedCode = await this.aiService.generateCodeWithGPT(task.description);
      
      console.log(`[${this.config.name}] ✅ AI代码生成完成 (${generatedCode.length} 字符)`);

      return {
        type: 'generic',
        code: generatedCode,
        result: 'AI代码生成完成',
        description: task.description,
        timestamp: new Date(),
        aiGenerated: true
      };
    } catch (error) {
      console.error(`[${this.config.name}] AI代码生成失败:`, error);
      throw error;
    }
  }

  /**
   * 模拟工作延迟
   */
  private async simulateWork(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 通知管理者
   */
  private async notifyManager(taskId: string, result: IExecutionResult): Promise<void> {
    if (!this.managerId) return;

    const message = Protocol.createMessage(
      this.config.id,
      this.managerId,
      {
        type: 'task_completed',
        taskId,
        result
      }
    );

    await this.messageQueue.send(message);
    console.log(`[${this.config.name}] 已通知管理者任务完成: ${taskId}`);
  }

  /**
   * 设置管理者 ID
   */
  setManager(managerId: string): void {
    this.managerId = managerId;
    console.log(`[${this.config.name}] 已设置管理者: ${managerId}`);
  }

  /**
   * 处理消息
   */
  private async handleMessage(message: any): Promise<void> {
    console.log(`[${this.config.name}] 收到消息:`, message.content);

    // 处理任务分配消息
    if (message.content?.task) {
      const task = message.content.task;
      console.log(`[${this.config.name}] 收到新任务: ${task.id}`);
      
      // 执行任务
      const result = await this.executeTask(task);
    }
  }

  /**
   * 关闭
   */
  protected async onShutdown(): Promise<void> {
    console.log(`[${this.config.name}] Worker 正在关闭...`);
  }
}
