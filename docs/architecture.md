# 系统架构设计文档

## 1. 概述

Claude-Codex 多智能体协作系统是一个基于 TypeScript 的分布式智能体系统，采用管理者-执行者架构模式，实现了 AI 智能体之间的高效协作。

## 2. 架构模式

### 2.1 管理者-执行者模式（Manager-Worker Pattern）

```
┌─────────────────────────────────────────────────┐
│                 Claude Manager                   │
│          (需求分析、规划、审计、验收)             │
└──────────────────┬──────────────────────────────┘
                   │
                   │ /ask, /pend, /audit
                   │
         ┌─────────┴─────────┐
         │                   │
    ┌────▼────┐         ┌────▼────┐
    │ Codex   │         │ Codex   │
    │ Worker1 │         │ Worker2 │
    └─────────┘         └─────────┘
```

**优势：**
- 清晰的职责分离
- 可扩展的 Worker 数量
- 集中的质量控制
- 灵活的任务分配

### 2.2 通信架构

```
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│   Claude     │◄────►│   Message    │◄────►│    Codex     │
│   Manager    │      │    Queue     │      │    Worker    │
└──────────────┘      └──────────────┘      └──────────────┘
       │                      │                      │
       │                      │                      │
       ▼                      ▼                      ▼
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│    Task      │      │   Protocol   │      │   Execution  │
│  Scheduler   │      │   Parser     │      │   Results    │
└──────────────┘      └──────────────┘      └──────────────┘
```

## 3. 核心组件

### 3.1 智能体层（Agent Layer）

#### 3.1.1 Agent 基类
```typescript
abstract class Agent {
  - config: IAgentConfig
  - isInitialized: boolean
  - currentTasks: Map<string, ITask>
  
  + initialize(): Promise<void>
  + executeTask(task: ITask): Promise<IExecutionResult>
  + getStatus(): AgentStatus
  + shutdown(): Promise<void>
  
  # abstract onInitialize(): Promise<void>
  # abstract onExecuteTask(task: ITask): Promise<IExecutionResult>
  # abstract onShutdown(): Promise<void>
}
```

#### 3.1.2 Claude Manager
**职责：**
- 需求分析与理解
- 执行计划制定
- 任务分配与调度
- 结果审计
- 最终验收

**核心方法：**
- `analyzeRequirement()` - 分析需求
- `createPlan()` - 制定计划
- `askWorker()` - 分配任务
- `pendWorker()` - 回收结果
- `auditResult()` - 审计结果
- `finalAcceptance()` - 最终验收

#### 3.1.3 Codex Worker
**职责：**
- 接收并执行任务
- 代码生成
- API 设计
- 数据库设计
- 测试生成

**核心方法：**
- `executeBackendTask()` - 后端开发
- `executeCodeGeneration()` - 代码生成
- `executeApiDesign()` - API 设计
- `executeDatabaseDesign()` - 数据库设计
- `executeTestGeneration()` - 测试生成

### 3.2 通信层（Communication Layer）

#### 3.2.1 Protocol（协议）
定义智能体间的通信规范：
- 命令格式标准化
- 消息封装
- 命令解析

#### 3.2.2 MessageQueue（消息队列）
实现异步消息传递：
- 消息排队
- 处理器注册
- 异步分发

#### 3.2.3 CommandParser（命令解析器）
解析和处理命令：
- `/ask` - 任务分配
- `/pend` - 结果回收
- `/status` - 状态查询
- `/audit` - 审计执行

### 3.3 任务层（Task Layer）

#### 3.3.1 Task（任务）
```typescript
class Task {
  - id: string
  - type: TaskType
  - description: string
  - priority: TaskPriority
  - status: TaskStatus
  - result?: any
  
  + updateStatus(status: TaskStatus): void
  + assignTo(agentId: string): void
  + setResult(result: any): void
}
```

#### 3.3.2 TaskScheduler（任务调度器）
- 任务队列管理
- 优先级排序
- 状态跟踪
- 统计信息

### 3.4 审计层（Audit Layer）

#### 3.4.1 AuditEngine（审计引擎）
**审计项：**
1. 执行成功性检查
2. 结果完整性验证
3. 代码质量分析
4. 安全性检查
5. 性能评估

**评分机制：**
- 基础分：100分
- 发现 CRITICAL 问题：扣50分
- 发现 HIGH 问题：扣20分
- 发现 MEDIUM 问题：扣10分
- 发现 LOW 问题：扣5分

**审计结果：**
- `PASS` - 得分 >= 70，无严重问题
- `WARNING` - 得分 < 70 或有 HIGH 问题
- `FAIL` - 得分 < 50 或有 CRITICAL 问题

## 4. 数据流

### 4.1 标准工作流数据流

```
用户需求
    │
    ▼
┌───────────────────────────┐
│ 1. Claude 需求分析        │
│    - 分析任务类型          │
│    - 评估复杂度            │
│    - 识别所需能力          │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 2. Claude 制定计划        │
│    - 拆解任务              │
│    - 分配优先级            │
│    - 选择执行者            │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 3. /ask 命令              │
│    - 创建任务对象          │
│    - 发送消息              │
│    - 加入调度队列          │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 4. Codex 执行任务         │
│    - 接收任务              │
│    - 执行实现              │
│    - 生成结果              │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 5. /pend 命令             │
│    - 回收结果              │
│    - 更新任务状态          │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 6. Claude 审计            │
│    - 代码质量检查          │
│    - 安全性审计            │
│    - 性能评估              │
│    - 生成审计报告          │
└───────────┬───────────────┘
            │
            ▼
┌───────────────────────────┐
│ 7. Claude 最终验收        │
│    - 检查审计结果          │
│    - 验证任务完成          │
│    - 确认结果有效性        │
└───────────┬───────────────┘
            │
            ▼
        最终结果
```

## 5. 扩展性设计

### 5.1 添加新的 Worker 类型

```typescript
class NewWorker extends Agent {
  // 实现特定功能
}
```

### 5.2 添加新的任务类型

```typescript
enum TaskType {
  // ... 现有类型
  NEW_TASK_TYPE = 'NEW_TASK_TYPE'
}
```

### 5.3 自定义审计规则

```typescript
class CustomAuditEngine extends AuditEngine {
  // 添加自定义审计逻辑
}
```

## 6. 性能考虑

### 6.1 并发控制
- Manager 最大并发：10个任务
- Worker 最大并发：5个任务

### 6.2 消息队列
- 内存队列：适合小规模
- 可扩展至 Redis/RabbitMQ：适合大规模

### 6.3 任务超时
- 默认执行超时：30秒
- 可配置超时时间

## 7. 安全性

### 7.1 代码审计
- 危险函数检测（eval、exec等）
- 注入攻击检查
- 权限验证

### 7.2 任务隔离
- 独立执行环境
- 资源限制
- 错误隔离

## 8. 未来扩展

### 8.1 短期计划
- [ ] 持久化任务状态
- [ ] Web UI 界面
- [ ] 实时监控面板
- [ ] 更多 Worker 类型

### 8.2 长期计划
- [ ] 分布式部署
- [ ] 智能体学习能力
- [ ] 自适应任务分配
- [ ] 多层级管理架构

## 9. 总结

本系统采用清晰的分层架构和管理者-执行者模式，实现了：
- ✅ 高内聚、低耦合的模块设计
- ✅ 灵活的扩展机制
- ✅ 完善的质量控制
- ✅ 异步高效的通信
- ✅ 类型安全的实现

适用于需要多个 AI 智能体协作完成复杂任务的场景。
