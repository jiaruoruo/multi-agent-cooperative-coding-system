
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
