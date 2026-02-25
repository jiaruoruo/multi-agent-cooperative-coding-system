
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
