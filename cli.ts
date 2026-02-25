#!/usr/bin/env node
/**
 * 嵌入式开发 CLI 工具
 * 直接输入需求，自动生成嵌入式代码
 */

import * as readline from 'readline';
import * as fs from 'fs';
import * as path from 'path';
import { 
  ClaudeManager, 
  CodexWorker,
  MessageQueue,
  TaskScheduler,
  AgentRole,
  AgentType,
  TaskType
} from './src';

// 创建命令行接口
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// 任务类型映射
const TASK_TYPE_MAP: Record<string, TaskType> = {
  '1': TaskType.EMBEDDED_DRIVER,
  '2': TaskType.EMBEDDED_HAL,
  '3': TaskType.EMBEDDED_FIRMWARE,
  '4': TaskType.EMBEDDED_RTOS,
  '5': TaskType.EMBEDDED_BOOTLOADER,
  '6': TaskType.EMBEDDED_PROTOCOL,
  '7': TaskType.EMBEDDED_PERIPHERAL,
  '8': TaskType.EMBEDDED_OPTIMIZATION
};

const TASK_TYPE_NAMES: Record<string, string> = {
  '1': 'GPIO/UART/I2C/SPI 驱动开发',
  '2': 'HAL 硬件抽象层设计',
  '3': '固件主程序开发',
  '4': 'FreeRTOS 任务开发',
  '5': 'Bootloader 开发',
  '6': '通信协议实现 (CAN/Modbus)',
  '7': '外设控制 (传感器/执行器)',
  '8': '性能优化',
  '9': '🌟 自由模式（任意需求，智能识别）'
};

// 智能体实例
let claudeManager: ClaudeManager;
let codexWorker: CodexWorker;
let messageQueue: MessageQueue;
let taskScheduler: TaskScheduler;

// 初始化系统
async function initializeSystem(): Promise<void> {
  console.log('═'.repeat(70));
  console.log('🚀 正在初始化多智能体协作系统...\n');
  
  // 1. 创建消息队列
  console.log('📬 [系统] 创建消息队列...');
  messageQueue = new MessageQueue();
  console.log('   ✅ 消息队列已创建\n');
  
  // 2. 创建任务调度器
  console.log('📋 [系统] 创建任务调度器...');
  taskScheduler = new TaskScheduler();
  console.log('   ✅ 任务调度器已创建\n');
  
  // 3. 创建 Claude Manager
  console.log('🤖 [Claude Manager] 正在启动...');
  console.log('   角色: 管理者（需求分析、任务分配、质量审计）');
  claudeManager = new ClaudeManager(
    {
      id: 'claude-manager',
      name: 'Claude Manager',
      role: AgentRole.CLAUDE,
      type: AgentType.MANAGER,
      capabilities: ['requirement_analysis', 'code_auditing'],
      maxConcurrentTasks: 10
    },
    messageQueue,
    taskScheduler
  );
  await claudeManager.initialize();
  console.log('   ✅ Claude Manager 已启动并就绪\n');
  
  // 4. 创建 Codex Worker
  console.log('🔧 [Codex Worker] 正在启动...');
  console.log('   角色: 执行者（代码生成、驱动开发）');
  codexWorker = new CodexWorker(
    {
      id: 'codex-worker',
      name: 'Codex Worker',
      role: AgentRole.CODEX,
      type: AgentType.WORKER,
      capabilities: ['embedded_development'],
      maxConcurrentTasks: 5
    },
    messageQueue
  );
  await codexWorker.initialize();
  console.log('   ✅ Codex Worker 已启动并就绪\n');
  
  // 5. 建立智能体连接
  console.log('🔗 [系统] 建立智能体协作连接...');
  claudeManager.registerWorker(codexWorker.config.id, codexWorker.config.name);
  codexWorker.setManager(claudeManager.config.id);
  console.log('   ✅ Claude Manager ↔ Codex Worker 连接已建立\n');
  
  console.log('═'.repeat(70));
  console.log('✅ 多智能体系统初始化完成！');
  console.log('═'.repeat(70));
  console.log();
}

// 显示菜单
function showMenu(): void {
  console.log('═'.repeat(70));
  console.log('  嵌入式开发 AI 助手 - 直接输入需求，自动生成代码');
  console.log('═'.repeat(70));
  console.log('\n请选择开发任务类型:\n');
  
  console.log('  【预设任务类型】');
  Object.entries(TASK_TYPE_NAMES).slice(0, 8).forEach(([key, name]) => {
    console.log(`  ${key}. ${name}`);
  });
  
  console.log('\n  【灵活模式】');
  console.log(`  9. ${TASK_TYPE_NAMES['9']}`);
  
  console.log('\n  0. 退出系统');
  console.log();
}

// 询问用户输入
function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer.trim());
    });
  });
}

// 生成代码文件名
function generateFilename(taskType: TaskType, description: string): string {
  const timestamp = Date.now();
  const typeMap: Record<TaskType, string> = {
    [TaskType.EMBEDDED_DRIVER]: 'driver',
    [TaskType.EMBEDDED_HAL]: 'hal',
    [TaskType.EMBEDDED_FIRMWARE]: 'firmware',
    [TaskType.EMBEDDED_RTOS]: 'rtos',
    [TaskType.EMBEDDED_BOOTLOADER]: 'bootloader',
    [TaskType.EMBEDDED_PROTOCOL]: 'protocol',
    [TaskType.EMBEDDED_PERIPHERAL]: 'peripheral',
    [TaskType.EMBEDDED_OPTIMIZATION]: 'optimization',
    [TaskType.CODE_GENERATION]: 'code',
    [TaskType.BACKEND_DEVELOPMENT]: 'backend',
    [TaskType.API_DESIGN]: 'api',
    [TaskType.DATABASE_DESIGN]: 'database',
    [TaskType.TEST_GENERATION]: 'test',
    [TaskType.CODE_REVIEW]: 'review',
    [TaskType.REFACTORING]: 'refactor'
  };
  
  return `${typeMap[taskType]}_${timestamp}.c`;
}

// 执行任务
async function executeTask(taskTypeKey: string, requirement: string): Promise<void> {
  // 自由模式：让 Claude 智能判断任务类型
  let taskType: TaskType;
  let taskTypeName: string;
  
  if (taskTypeKey === '9') {
    // 自由模式 - 使用通用代码生成类型
    taskType = TaskType.CODE_GENERATION;
    taskTypeName = '自由模式（智能识别）';
  } else {
    taskType = TASK_TYPE_MAP[taskTypeKey];
    taskTypeName = TASK_TYPE_NAMES[taskTypeKey];
    
    if (!taskType) {
      console.log('❌ 无效的任务类型\n');
      return;
    }
  }
  
  console.log('\n' + '═'.repeat(70));
  console.log(`📝 用户需求: ${requirement}`);
  console.log(`🔧 任务类型: ${taskTypeName}`);
  console.log('═'.repeat(70) + '\n');
  
  // 阶段 1: Claude Manager 分析需求
  console.log('🤖 [Claude Manager] 开始工作...');
  console.log('   💭 正在分析需求...');
  console.log('   💭 制定执行计划...');
  
  const task = await claudeManager.askWorker(
    codexWorker.config.name,
    requirement
  );
  task.type = taskType;
  
  console.log(`   ✅ 已创建任务 ID: ${task.id.substring(0, 8)}...`);
  console.log(`   📤 向 Codex Worker 分配任务 (/ask 命令)\n`);
  
  // 阶段 2: Codex Worker 执行任务
  console.log('🔧 [Codex Worker] 开始工作...');
  console.log('   📥 收到来自 Claude Manager 的任务');
  console.log('   ⚙️  正在生成嵌入式代码...');
  console.log('   ⚙️  编写驱动程序...');
  
  const result = await codexWorker.executeTask(task);
  claudeManager.storeTaskResult(task.id, result);
  
  console.log('   ✅ 代码生成完成');
  console.log(`   📤 返回结果给 Claude Manager\n`);
  
  // 阶段 3: Claude Manager 审计代码
  console.log('🤖 [Claude Manager] 继续工作...');
  console.log('   🔍 正在审计代码质量...');
  console.log('   🔍 检查安全性和性能...');
  
  const audit = await claudeManager.auditResult(task, result);
  
  console.log('   ✅ 审计完成');
  console.log(`   📊 审计结果: ${audit.result}`);
  console.log(`   📊 质量得分: ${audit.score}/100`);
  
  if (audit.findings.length > 0) {
    console.log(`   💡 改进建议: ${audit.findings.length} 个`);
    audit.findings.slice(0, 3).forEach((finding: string, index: number) => {
      console.log(`      ${index + 1}. ${finding}`);
    });
  }
  console.log();
  
  // 显示结果信息
  console.log('📊 [最终结果] 生成内容:');
  if (result.data.platform) {
    console.log(`   平台: ${result.data.platform}`);
  }
  if (result.data.rtos) {
    console.log(`   RTOS: ${result.data.rtos}`);
  }
  if (result.data.protocol) {
    console.log(`   协议: ${result.data.protocol}`);
  }
  if (result.data.peripheral) {
    console.log(`   外设: ${result.data.peripheral}`);
  }
  if (result.data.features) {
    console.log(`   特性: ${result.data.features.join(', ')}`);
  }
  if (result.data.optimizations) {
    console.log(`   优化: ${result.data.optimizations.join(', ')}`);
  }
  console.log();
  
  // 保存代码到文件
  const outputDir = path.join(__dirname, 'generated_code');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const filename = generateFilename(taskType, requirement);
  const filepath = path.join(outputDir, filename);
  
  fs.writeFileSync(filepath, result.data.code || '// 代码生成失败');
  
  console.log('💾 代码已保存:');
  console.log(`   文件: ${filename}`);
  console.log(`   路径: ${filepath}`);
  console.log();
  
  // 显示代码预览
  const codeLines = (result.data.code || '').split('\n');
  console.log('📄 代码预览 (前 15 行):');
  console.log('─'.repeat(70));
  codeLines.slice(0, 15).forEach((line: string, index: number) => {
    console.log(`${String(index + 1).padStart(3, ' ')} | ${line}`);
  });
  if (codeLines.length > 15) {
    console.log('    | ...');
    console.log(`    | (共 ${codeLines.length} 行)`);
  }
  console.log('─'.repeat(70));
  console.log();
}

// 主循环
async function mainLoop(): Promise<void> {
  await initializeSystem();
  
  while (true) {
    showMenu();
    
    const choice = await question('请选择任务类型 (0-9): ');
    
    if (choice === '0') {
      console.log('\n👋 感谢使用！系统即将关闭...\n');
      await codexWorker.shutdown();
      await claudeManager.shutdown();
      rl.close();
      process.exit(0);
    }
    
    if (!TASK_TYPE_MAP[choice] && choice !== '9') {
      console.log('\n❌ 无效的选择，请重新输入\n');
      continue;
    }
    
    console.log();
    const requirement = await question('请输入您的需求描述: ');
    
    if (!requirement) {
      console.log('\n❌ 需求不能为空\n');
      continue;
    }
    
    try {
      await executeTask(choice, requirement);
    } catch (error) {
      console.error('\n❌ 执行过程中发生错误:', error);
      console.log();
    }
    
    const continueAnswer = await question('继续使用? (y/n): ');
    if (continueAnswer.toLowerCase() !== 'y') {
      console.log('\n👋 感谢使用！\n');
      await codexWorker.shutdown();
      await claudeManager.shutdown();
      rl.close();
      process.exit(0);
    }
    
    console.log('\n');
  }
}

// 快速模式 - 直接从命令行参数运行
async function quickMode(): Promise<void> {
  const args = process.argv.slice(2);
  
  if (args.length < 2) {
    console.log('用法: npm run cli -- <任务类型> "<需求描述>"');
    console.log('示例: npm run cli -- 1 "开发 STM32 GPIO 驱动"');
    console.log('\n任务类型:');
    Object.entries(TASK_TYPE_NAMES).forEach(([key, name]) => {
      console.log(`  ${key} - ${name}`);
    });
    process.exit(1);
  }
  
  await initializeSystem();
  
  const taskTypeKey = args[0];
  const requirement = args.slice(1).join(' ');
  
  await executeTask(taskTypeKey, requirement);
  
  await codexWorker.shutdown();
  await claudeManager.shutdown();
  process.exit(0);
}

// 程序入口
async function main() {
  try {
    // 检查是否有命令行参数
    if (process.argv.length > 2) {
      await quickMode();
    } else {
      await mainLoop();
    }
  } catch (error) {
    console.error('系统错误:', error);
    process.exit(1);
  }
}

// 启动程序
main();
