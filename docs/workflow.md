# 工作流说明文档

## 完整工作流程

本文档详细说明 Claude-Codex 多智能体协作系统的工作流程。

## 1. 标准协作流程

### 步骤 1: 用户提交需求
```
用户 → "创建一个用户管理的 RESTful API 后端服务"
```

### 步骤 2: Claude 分析需求
Claude Manager 接收需求后进行分析：
- 识别任务类型（后端开发）
- 评估复杂度（LOW/MEDIUM/HIGH）
- 估算执行时间
- 识别所需能力
- 评估潜在风险

### 步骤 3: Claude 制定计划
基于分析结果制定执行计划：
- 分解任务步骤
- 确定优先级
- 选择合适的 Worker

### 步骤 4: /ask 命令分配任务
```typescript
const task = await claudeManager.askWorker(
  'Codex Worker',
  '实现用户管理 API，包含 CRUD 操作'
);
```

**执行内容：**
- 解析命令字符串
- 创建 Task 对象
- 添加到任务调度器
- 发送消息到 Worker

### 步骤 5: Codex 执行任务
Codex Worker 收到任务后：
- 根据任务类型选择执行策略
- 生成代码/设计
- 返回执行结果

### 步骤 6: /pend 命令回收结果
```typescript
const result = await claudeManager.pendWorker('Codex Worker', task.id);
```

**执行内容：**
- 查询任务状态
- 获取执行结果
- 更新任务记录

### 步骤 7: Claude 审计结果
```typescript
const auditReport = await claudeManager.auditResult(task, result);
```

**审计内容：**
- 执行成功性
- 结果完整性
- 代码质量
- 安全性
- 性能

### 步骤 8: Claude 最终验收
```typescript
const accepted = await claudeManager.finalAcceptance(
  task, 
  result, 
  auditReport
);
```

**验收标准：**
- 审计通过（非 FAIL）
- 任务状态为 COMPLETED
- 结果有效且完整

## 2. 命令详解

### /ask 命令
**格式：** `/ask <worker> <task_description>`

**示例：**
```typescript
await claudeManager.askWorker(
  'Codex Worker',
  '创建用户注册 API'
);
```

**流程：**
1. 解析命令参数
2. 推断任务类型和优先级
3. 创建 Task 对象
4. 发送到 Worker
5. 返回 Task 对象

### /pend 命令
**格式：** `/pend <worker>`

**示例：**
```typescript
const result = await claudeManager.pendWorker(
  'Codex Worker',
  taskId
);
```

**流程：**
1. 查找任务
2. 检查状态
3. 返回结果或 null

### /status 命令
**格式：** `/status <agent>`

**示例：**
```typescript
const status = claudeManager.getStatus();
console.log(status);
// {
//   id: 'claude-001',
//   name: 'Claude Manager',
//   isActive: true,
//   currentTasks: 2,
//   completedTasks: 10,
//   failedTasks: 0,
//   uptime: 3600
// }
```

### /audit 命令
**格式：** `/audit <result>`

**示例：**
```typescript
const report = await claudeManager.auditResult(task, result);
```

**审计报告：**
```json
{
  "id": "audit-xxx",
  "taskId": "task-xxx",
  "result": "PASS",
  "score": 85,
  "findings": [...],
  "recommendations": [...]
}
```

## 3. 任务状态流转

```
PENDING (待处理)
    │
    ▼
IN_PROGRESS (进行中)
    │
    ├──► COMPLETED (完成) ──► AUDITING (审计中)
    │                              │
    │                              ├──► APPROVED (通过)
    │                              └──► REJECTED (拒绝)
    │
    └──► FAILED (失败)
```

## 4. 使用场景

### 场景 1: 后端开发
```typescript
// 1. 创建任务
const task = await claudeManager.askWorker(
  'Codex Worker',
  '实现用户认证 API，支持 JWT'
);

// 2. 执行
await codexWorker.executeTask(task);

// 3. 回收并审计
const result = await claudeManager.pendWorker('Codex Worker', task.id);
const audit = await claudeManager.auditResult(task, result);
```

### 场景 2: 数据库设计
```typescript
const task = await claudeManager.askWorker(
  'Codex Worker',
  '设计电商系统数据库，包含用户、商品、订单表'
);
```

### 场景 3: 测试生成
```typescript
const task = await claudeManager.askWorker(
  'Codex Worker',
  '为 UserService 生成单元测试'
);
```

## 5. 最佳实践

### 5.1 任务描述
✅ **好的描述：**
```
"实现用户注册 API，包含邮箱验证、密码加密，返回 JWT token"
```

❌ **不好的描述：**
```
"做个注册功能"
```

### 5.2 错误处理
```typescript
try {
  const task = await claudeManager.askWorker('Codex Worker', taskDesc);
  const result = await codexWorker.executeTask(task);
  
  if (!result.success) {
    console.error('任务失败:', result.error);
    // 处理失败情况
  }
} catch (error) {
  console.error('系统错误:', error);
}
```

### 5.3 并发控制
```typescript
// 批量任务处理
const tasks = taskDescriptions.map(desc => 
  claudeManager.askWorker('Codex Worker', desc)
);

const results = await Promise.all(
  tasks.map(task => codexWorker.executeTask(task))
);
```

## 6. 监控和调试

### 查看系统状态
```typescript
// Manager 状态
const managerStatus = claudeManager.getStatus();
console.log('Manager:', managerStatus);

// Worker 状态
const workerStatus = codexWorker.getStatus();
console.log('Worker:', workerStatus);

// 任务统计
const stats = taskScheduler.getStatistics();
console.log('Tasks:', stats);
```

### 日志输出
系统会自动输出详细日志：
```
[Claude Manager] 正在初始化...
[Claude Manager] 管理者已初始化
[Claude Manager] /ask Codex Worker "后端任务..."
[Codex Worker] 收到新任务: task-xxx
[Codex Worker] 执行任务: 后端任务...
[Codex Worker] 任务完成: task-xxx
[Claude Manager] 已回收任务结果: task-xxx
[AuditEngine] 开始审计任务: task-xxx
[AuditEngine] 审计完成: task-xxx - 得分: 85
[Claude Manager] ✅ 验收通过
```

## 7. 故障处理

### 任务失败
```typescript
if (task.status === TaskStatus.FAILED) {
  // 重试任务
  const retryTask = await claudeManager.askWorker(
    'Codex Worker',
    task.description
  );
}
```

### 超时处理
```typescript
const timeout = 30000; // 30秒
const result = await Promise.race([
  codexWorker.executeTask(task),
  new Promise((_, reject) => 
    setTimeout(() => reject(new Error('Timeout')), timeout)
  )
]);
```

## 8. 总结

本系统的工作流程设计遵循以下原则：

1. **清晰的职责分离** - Manager 管理，Worker 执行
2. **异步高效** - 消息队列支持异步处理
3. **质量保证** - 自动审计和验收
4. **可追踪** - 完整的状态跟踪
5. **易扩展** - 灵活的架构设计

通过这些设计，系统能够高效、可靠地完成多智能体协作任务。
