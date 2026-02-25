# Claude-Codex 多智能体协作系统

一个基于 TypeScript/Node.js 的多智能体协作系统，实现了 Claude（管理者）和 Codex（执行者）的智能协作模式。**专为嵌入式软件开发优化**，同时支持通用软件开发任务。

## ⚡ 快速开始 - 3 步开始使用

**想直接提出需求让系统工作？**非常简单！

### 方法一：交互式命令行（推荐）

**Windows 用户（最简单）：**
```bash
# 双击运行批处理文件
run-cli.bat

# 首次运行会自动安装依赖，然后启动 CLI
```

**所有平台：**
```bash
# 安装依赖
npm install

# 启动 CLI 工具
npm run cli

# 然后：
# 1. 选择任务类型（1-8）
# 2. 输入需求描述
# 3. 自动生成代码到 generated_code/ 目录
```

### 方法二：一条命令搞定

```bash
# 格式：npm run cli -- <任务类型> "<需求描述>"

# 示例：开发 GPIO 驱动
npm run cli -- 1 "开发 STM32F4 GPIO 驱动，支持引脚初始化和电平控制"

# 示例：FreeRTOS 任务
npm run cli -- 4 "创建 LED 任务和串口任务，使用队列通信"

# 示例：Modbus 协议
npm run cli -- 6 "实现 Modbus RTU 从站"
```

📖 **详细使用说明**：查看 [QUICKSTART.md](./QUICKSTART.md)

---

## 📋 系统概述

本系统采用**管理者-执行者模式**，Claude 作为管理者负责需求分析、任务规划和质量控制，Codex 作为执行者负责具体任务的实现。

### 🎯 主要应用领域：车载控制器 & 机器人控制器

系统专为**车载控制器**和**机器人控制器**的嵌入式软件开发优化，支持：

#### 🚗 车载控制器开发
- ✅ **CAN总线通信** - CANopen、J1939协议栈
- ✅ **车载ECU开发** - 发动机控制、底盘控制、车身电子
- ✅ **AUTOSAR架构** - BSW层、RTE层、应用层开发
- ✅ **功能安全** - ISO 26262标准、安全机制实现
- ✅ **诊断协议** - UDS、OBD-II诊断服务
- ✅ **实时控制** - 电机控制、传感器融合、执行器驱动

#### 🤖 机器人控制器开发
- ✅ **运动控制** - PID控制、轨迹规划、逆运动学
- ✅ **传感器集成** - 激光雷达、IMU、摄像头、编码器
- ✅ **通信协议** - Modbus、EtherCAT、RS485、CAN
- ✅ **RTOS任务管理** - FreeRTOS多任务调度、资源管理
- ✅ **实时性能优化** - 中断处理、DMA传输、CPU优化
- ✅ **安全机制** - 故障检测、紧急停止、看门狗

#### 🔧 通用嵌入式功能
- ✅ **STM32/ARM 驱动** - GPIO、UART、I2C、SPI、PWM
- ✅ **Bootloader** - 固件OTA更新、安全启动
- ✅ **HAL层设计** - 硬件抽象，提高可移植性
- ✅ **性能优化** - 查找表、循环展开、内存优化

### 核心特性

- ✅ **管理者-执行者模式**：清晰的角色分工
- ✅ **命令系统**：`/ask`、`/pend`、`/status`、`/audit` 等命令
- ✅ **异步消息队列**：支持智能体间异步通信
- ✅ **任务调度器**：自动任务优先级排序和分配
- ✅ **审计引擎**：代码质量自动审计和评分
- ✅ **类型安全**：完整的 TypeScript 类型定义
- ✅ **可扩展**：易于添加新的智能体类型

## 🏗️ 系统架构

```
Claude Manager (管理者)
├── 分析需求，制定计划
├── /ask codex "后端任务..." → Codex 执行
├── /pend codex → 回收结果
└── 交叉审计 + 最终验收

Codex Worker (执行者)
├── 接收任务
├── 执行实现
└── 返回结果
```

## 📦 安装

```bash
# 克隆仓库
cd multi-agent-system

# 安装依赖
npm install

# 编译 TypeScript
npm run build
```

## 🚀 使用方式

### 🔥 方式一：CLI 命令行工具（最简单）

```bash
# 交互式使用
npm run cli

# 快速命令
npm run cli -- 1 "开发 STM32 GPIO 驱动"
npm run cli -- 4 "创建 FreeRTOS 任务"
npm run cli -- 6 "实现 Modbus 协议"
```

**支持的 8 种任务类型：**
1. GPIO/UART/I2C/SPI 驱动开发
2. HAL 硬件抽象层设计
3. 固件主程序开发
4. FreeRTOS 任务开发
5. Bootloader 开发
6. 通信协议实现 (CAN/Modbus)
7. 外设控制 (传感器/执行器)
8. 性能优化

### 📚 方式二：运行完整演示

**Windows 用户：**
```bash
# 双击运行
run-demo.bat

# 自动生成 6 个嵌入式代码示例
```

**所有平台：**
```bash
# 嵌入式开发演示（自动生成 6 个代码文件）
npm run example:embedded

# 通用工作流演示
npm run example:workflow
```

### 💻 方式三：编程方式集成

查看完整的编程方式集成示例：

```typescript
import { 
  ClaudeManager, 
  CodexWorker,
  MessageQueue,
  TaskScheduler,
  AgentRole,
  AgentType
} from './src';

// 1. 创建基础设施
const messageQueue = new MessageQueue();
const taskScheduler = new TaskScheduler();

// 2. 创建 Claude 管理者
const claudeManager = new ClaudeManager({
  id: 'claude-001',
  name: 'Claude Manager',
  role: AgentRole.CLAUDE,
  type: AgentType.MANAGER,
  capabilities: ['requirement_analysis', 'task_planning', 'auditing']
}, messageQueue, taskScheduler);

// 3. 创建 Codex Worker
const codexWorker = new CodexWorker({
  id: 'codex-001',
  name: 'Codex Worker',
  role: AgentRole.CODEX,
  type: AgentType.WORKER,
  capabilities: ['code_generation', 'backend_development']
}, messageQueue);

// 4. 初始化
await claudeManager.initialize();
await codexWorker.initialize();

// 5. 使用 /ask 命令分配任务
const task = await claudeManager.askWorker(
  'Codex Worker',
  '创建一个 REST API 用户管理接口'
);

// 6. Codex 执行任务
const result = await codexWorker.executeTask(task);

// 7. 使用 /pend 命令回收结果
const taskResult = await claudeManager.pendWorker('Codex Worker', task.id);

// 8. 审计结果
const auditReport = await claudeManager.auditResult(task, result);

// 9. 最终验收
const accepted = await claudeManager.finalAcceptance(task, result, auditReport);
```

## 🎯 核心功能

### 1. 命令系统

系统支持以下命令：

- **`/ask <worker> <task>`** - 分配任务给 Worker
- **`/pend <worker>`** - 获取 Worker 执行结果
- **`/status <agent>`** - 查询智能体状态
- **`/audit <result>`** - 执行审计
- **`/approve <taskId>`** - 批准任务
- **`/reject <taskId> <reason>`** - 拒绝任务

### 2. 任务类型

#### 嵌入式开发任务（主要）

- `EMBEDDED_DRIVER` - 驱动开发（GPIO、UART、I2C、SPI等）
- `EMBEDDED_HAL` - 硬件抽象层设计
- `EMBEDDED_FIRMWARE` - 固件主程序开发
- `EMBEDDED_RTOS` - 实时操作系统任务（FreeRTOS、RT-Thread）
- `EMBEDDED_BOOTLOADER` - Bootloader 开发
- `EMBEDDED_PROTOCOL` - 通信协议实现（Modbus、CAN等）
- `EMBEDDED_PERIPHERAL` - 外设控制（传感器、执行器）
- `EMBEDDED_OPTIMIZATION` - 性能优化

#### 通用开发任务

- `CODE_GENERATION` - 代码生成
- `BACKEND_DEVELOPMENT` - 后端开发
- `API_DESIGN` - API 设计
- `DATABASE_DESIGN` - 数据库设计
- `TEST_GENERATION` - 测试生成
- `CODE_REVIEW` - 代码审查
- `REFACTORING` - 代码重构

### 3. 审计功能

自动审计包括：

- ✅ 执行成功性检查
- ✅ 结果完整性验证
- ✅ 代码质量分析
- ✅ 安全性检查
- ✅ 性能评估
- ✅ 质量评分（0-100）

### 4. 工作流程

1. **需求提交** - 用户提交需求
2. **需求分析** - Claude 分析并制定计划
3. **任务分配** - 使用 `/ask` 分配给 Codex
4. **任务执行** - Codex 执行实现
5. **结果回收** - 使用 `/pend` 获取结果
6. **交叉审计** - Claude 审计代码质量
7. **最终验收** - 验证并完成任务

## 📚 项目结构

```
multi-agent-system/
├── src/
│   ├── agents/              # 智能体实现
│   │   ├── base/           # 基类和接口
│   │   ├── ClaudeManager.ts
│   │   └── CodexWorker.ts
│   ├── communication/       # 通信模块
│   │   ├── Protocol.ts
│   │   ├── MessageQueue.ts
│   │   └── CommandParser.ts
│   ├── audit/              # 审计模块
│   │   └── AuditEngine.ts
│   ├── tasks/              # 任务管理
│   │   ├── Task.ts
│   │   └── TaskScheduler.ts
│   ├── types/              # 类型定义
│   └── index.ts            # 主入口
├── examples/               # 示例代码
│   └── workflow-demo.ts
├── docs/                   # 文档
│   ├── architecture.md
│   ├── api-reference.md
│   └── workflow.md
└── package.json
```

## 🔧 开发

### 编译

```bash
npm run build
```

### 开发模式

```bash
npm run dev
```

### 运行示例

```bash
# 完整工作流演示
npm run example:workflow
```

## 📖 API 文档

详细的 API 文档请参阅：

- [架构设计](./docs/architecture.md)
- [API 参考](./docs/api-reference.md)
- [工作流说明](./docs/workflow.md)

## 🤝 扩展性

### 添加新的智能体

```typescript
import { Agent } from './agents/base/Agent';
import { ITask, IExecutionResult } from './types';

class CustomAgent extends Agent {
  protected async onInitialize(): Promise<void> {
    // 初始化逻辑
  }

  protected async onExecuteTask(task: ITask): Promise<IExecutionResult> {
    // 执行逻辑
    return {
      success: true,
      data: { /* 结果 */ },
      timestamp: new Date()
    };
  }

  protected async onShutdown(): Promise<void> {
    // 清理逻辑
  }
}
```

## 📄 许可证

MIT License

## 👥 作者

多智能体协作系统开发团队

## 🌟 典型应用场景

### 车载控制器开发
- **发动机控制单元（ECU）** - 喷油控制、点火时序、怠速控制
- **车身控制模块（BCM）** - 车灯控制、门窗控制、中控锁
- **仪表盘控制器** - CAN数据解析、界面显示、报警处理
- **电池管理系统（BMS）** - 电池监控、均衡控制、SOC计算
- **自动驾驶控制器** - 传感器融合、路径规划、决策执行

### 机器人控制器开发
- **工业机械臂** - 多轴运动控制、力矩控制、示教编程
- **AGV小车** - 导航定位、避障控制、路径跟踪
- **无人机飞控** - 姿态控制、GPS导航、遥控通信
- **服务机器人** - 语音交互、视觉识别、行为规划
- **协作机器人** - 力控制、碰撞检测、安全机制

## 💪 核心优势

1. **专业领域优化** - 针对车载和机器人控制器深度优化
2. **实时性保证** - RTOS任务管理、中断优化、确定性执行
3. **安全关键** - 符合功能安全标准、故障检测机制
4. **通信协议全** - CAN、Modbus、EtherCAT等工业协议
5. **代码质量高** - 自动审计、符合MISRA-C规范
6. **快速开发** - AI辅助生成，大幅缩短开发周期
