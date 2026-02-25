/**
 * 嵌入式软件开发演示
 * 展示 Claude Manager 和 Codex Worker 在嵌入式开发场景中的协作
 */

import { 
  ClaudeManager, 
  CodexWorker,
  MessageQueue,
  TaskScheduler,
  AgentRole,
  AgentType,
  TaskType,
  TaskPriority
} from '../src';

async function main() {
  console.log('='.repeat(70));
  console.log('Claude-Codex 多智能体协作系统 - 嵌入式软件开发演示');
  console.log('='.repeat(70));
  console.log();

  // 1. 创建基础设施
  const messageQueue = new MessageQueue();
  const taskScheduler = new TaskScheduler();

  // 2. 创建 Claude 管理者
  const claudeManager = new ClaudeManager(
    {
      id: 'claude-embedded-manager',
      name: 'Claude Embedded Manager',
      role: AgentRole.CLAUDE,
      type: AgentType.MANAGER,
      capabilities: [
        'embedded_requirement_analysis',
        'hardware_planning',
        'firmware_architecture',
        'code_auditing'
      ],
      maxConcurrentTasks: 10
    },
    messageQueue,
    taskScheduler
  );

  // 3. 创建 Codex Worker（嵌入式专用）
  const codexWorker = new CodexWorker(
    {
      id: 'codex-embedded-worker',
      name: 'Codex Embedded Worker',
      role: AgentRole.CODEX,
      type: AgentType.WORKER,
      capabilities: [
        'embedded_driver_development',
        'hal_layer_design',
        'firmware_development',
        'rtos_programming',
        'bootloader_development',
        'protocol_implementation',
        'peripheral_control',
        'performance_optimization'
      ],
      maxConcurrentTasks: 5
    },
    messageQueue
  );

  // 4. 初始化智能体
  console.log('📋 步骤 1: 初始化嵌入式开发智能体\n');
  await claudeManager.initialize();
  await codexWorker.initialize();
  
  claudeManager.registerWorker(codexWorker.config.id, codexWorker.config.name);
  codexWorker.setManager(claudeManager.config.id);
  console.log();

  // ========== 场景 1: GPIO 驱动开发 ==========
  console.log('🔧 场景 1: STM32 GPIO 驱动开发\n');
  console.log('需求: 为 STM32F4 开发 GPIO 驱动程序');
  console.log();

  const driverTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '为 STM32F4 开发 GPIO 驱动，支持引脚初始化、读写操作，使用 HAL 库'
  );
  driverTask.type = TaskType.EMBEDDED_DRIVER;

  const driverResult = await codexWorker.executeTask(driverTask);
  claudeManager.storeTaskResult(driverTask.id, driverResult);

  console.log(`✅ GPIO 驱动生成完成`);
  console.log(`   平台: ${driverResult.data.platform}`);
  console.log(`   特性: ${driverResult.data.features.join(', ')}`);
  console.log();

  // ========== 场景 2: FreeRTOS 任务开发 ==========
  console.log('🔧 场景 2: FreeRTOS 多任务开发\n');
  console.log('需求: 开发 FreeRTOS 任务，包括 LED 控制和 UART 通信');
  console.log();

  const rtosTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '开发 FreeRTOS 任务系统，包含 LED 任务和 UART 任务，使用队列通信'
  );
  rtosTask.type = TaskType.EMBEDDED_RTOS;

  const rtosResult = await codexWorker.executeTask(rtosTask);
  claudeManager.storeTaskResult(rtosTask.id, rtosResult);

  console.log(`✅ RTOS 任务生成完成`);
  console.log(`   RTOS: ${rtosResult.data.rtos}`);
  console.log(`   特性: ${rtosResult.data.features.join(', ')}`);
  console.log();

  // ========== 场景 3: Bootloader 开发 ==========
  console.log('🔧 场景 3: Bootloader 开发\n');
  console.log('需求: 开发简单的 Bootloader，支持固件更新和 CRC 校验');
  console.log();

  const bootloaderTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '开发 STM32 Bootloader，支持应用跳转、Flash 编程和 CRC 校验'
  );
  bootloaderTask.type = TaskType.EMBEDDED_BOOTLOADER;

  const bootloaderResult = await codexWorker.executeTask(bootloaderTask);
  claudeManager.storeTaskResult(bootloaderTask.id, bootloaderResult);

  console.log(`✅ Bootloader 生成完成`);
  console.log(`   平台: ${bootloaderResult.data.platform}`);
  console.log(`   特性: ${bootloaderResult.data.features.join(', ')}`);
  console.log();

  // ========== 场景 4: Modbus 协议实现 ==========
  console.log('🔧 场景 4: Modbus RTU 协议实现\n');
  console.log('需求: 实现 Modbus RTU 协议，支持寄存器读写和 CRC16 校验');
  console.log();

  const protocolTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '实现 Modbus RTU 协议，包含 CRC16 计算、请求构建和响应解析'
  );
  protocolTask.type = TaskType.EMBEDDED_PROTOCOL;

  const protocolResult = await codexWorker.executeTask(protocolTask);
  claudeManager.storeTaskResult(protocolTask.id, protocolResult);

  console.log(`✅ Modbus 协议实现完成`);
  console.log(`   协议: ${protocolResult.data.protocol}`);
  console.log(`   特性: ${protocolResult.data.features.join(', ')}`);
  console.log();

  // ========== 场景 5: I2C 传感器控制 ==========
  console.log('🔧 场景 5: I2C 传感器控制\n');
  console.log('需求: 开发 BME280 温湿度传感器控制程序');
  console.log();

  const peripheralTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '开发 BME280 传感器 I2C 控制程序，实现温度读取功能'
  );
  peripheralTask.type = TaskType.EMBEDDED_PERIPHERAL;

  const peripheralResult = await codexWorker.executeTask(peripheralTask);
  claudeManager.storeTaskResult(peripheralTask.id, peripheralResult);

  console.log(`✅ 传感器控制程序生成完成`);
  console.log(`   外设: ${peripheralResult.data.peripheral}`);
  console.log(`   特性: ${peripheralResult.data.features.join(', ')}`);
  console.log();

  // ========== 场景 6: 性能优化 ==========
  console.log('🔧 场景 6: 嵌入式性能优化\n');
  console.log('需求: 优化嵌入式代码，降低 CPU 使用率和内存占用');
  console.log();

  const optimizationTask = await claudeManager.askWorker(
    codexWorker.config.name,
    '提供嵌入式性能优化方案，包括查找表、DMA、循环展开等技术'
  );
  optimizationTask.type = TaskType.EMBEDDED_OPTIMIZATION;

  const optimizationResult = await codexWorker.executeTask(optimizationTask);
  claudeManager.storeTaskResult(optimizationTask.id, optimizationResult);

  console.log(`✅ 性能优化方案生成完成`);
  console.log(`   优化技术: ${optimizationResult.data.optimizations.join(', ')}`);
  console.log(`   性能提升: ${optimizationResult.data.performance_gain}`);
  console.log();

  // ========== 审计所有任务 ==========
  console.log('📊 执行代码审计\n');
  
  const tasks = [
    { task: driverTask, result: driverResult },
    { task: rtosTask, result: rtosResult },
    { task: bootloaderTask, result: bootloaderResult }
  ];

  for (const { task, result } of tasks) {
    const audit = await claudeManager.auditResult(task, result);
    console.log(`任务: ${task.description.substring(0, 40)}...`);
    console.log(`  审计结果: ${audit.result} | 得分: ${audit.score}/100`);
    
    if (audit.findings.length > 0) {
      console.log(`  发现 ${audit.findings.length} 个问题`);
    }
  }
  console.log();

  // ========== 统计信息 ==========
  console.log('📈 嵌入式开发统计信息\n');
  
  const stats = taskScheduler.getStatistics();
  console.log(`总任务数: ${stats.total}`);
  console.log(`已完成: ${stats.completed}`);
  console.log(`待处理: ${stats.pending}`);
  console.log();

  console.log('代码生成覆盖:');
  console.log('  ✅ GPIO 驱动开发');
  console.log('  ✅ FreeRTOS 任务');
  console.log('  ✅ Bootloader');
  console.log('  ✅ 通信协议 (Modbus)');
  console.log('  ✅ 外设控制 (I2C)');
  console.log('  ✅ 性能优化');
  console.log();

  // ========== 保存生成的代码 ==========
  console.log('💾 保存生成的代码到文件\n');
  
  const fs = require('fs');
  const path = require('path');
  
  // 创建输出目录
  const outputDir = path.join(__dirname, '../generated_code');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // 保存各个模块的代码
  const codeFiles = [
    { name: 'gpio_driver.c', content: driverResult.data.code, desc: 'GPIO驱动' },
    { name: 'freertos_tasks.c', content: rtosResult.data.code, desc: 'FreeRTOS任务' },
    { name: 'bootloader.c', content: bootloaderResult.data.code, desc: 'Bootloader' },
    { name: 'modbus_protocol.c', content: protocolResult.data.code, desc: 'Modbus协议' },
    { name: 'bme280_sensor.c', content: peripheralResult.data.code, desc: 'BME280传感器' },
    { name: 'optimization.c', content: optimizationResult.data.code, desc: '性能优化' }
  ];
  
  for (const file of codeFiles) {
    const filePath = path.join(outputDir, file.name);
    fs.writeFileSync(filePath, file.content);
    console.log(`  ✅ ${file.desc}: ${file.name}`);
  }
  
  console.log(`\n📂 所有代码已保存到: ${outputDir}`);
  console.log();

  // 关闭系统
  await codexWorker.shutdown();
  await claudeManager.shutdown();
  
  console.log('='.repeat(70));
  console.log('嵌入式开发演示完成！');
  console.log('='.repeat(70));
}

// 运行演示
main().catch(error => {
  console.error('演示过程中发生错误:', error);
  process.exit(1);
});
