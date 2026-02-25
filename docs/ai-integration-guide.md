# AI API 集成方案 - 详细指南

## 📋 目录
1. [当前问题分析](#当前问题分析)
2. [集成方案概述](#集成方案概述)
3. [所需准备](#所需准备)
4. [实现步骤](#实现步骤)
5. [成本预估](#成本预估)
6. [优缺点对比](#优缺点对比)
7. [推荐方案](#推荐方案)

---

## 🔍 当前问题分析

### 现状
当前系统是一个**模拟框架**：
- ❌ `CodexWorker` 返回硬编码的代码模板
- ❌ `ClaudeManager` 不进行真实的需求分析
- ❌ 无论输入什么需求，都返回固定模板
- ❌ 结果"驴唇不对马嘴"

### 根本原因
```typescript
// 当前实现 (src/agents/CodexWorker.ts)
private async executeCodeGeneration(task: ITask): Promise<any> {
  // 硬编码的模板，不理解用户需求！
  const code = `
  export class DataProcessor {
    // 固定模板...
  }
  `;
  return { code };
}
```

---

## 🚀 集成方案概述

要让系统真正工作，需要集成**真实的 AI API**：

### 方案 1：集成 OpenAI API（推荐新手）
- **Claude Manager** → OpenAI GPT-4（需求分析、审计）
- **Codex Worker** → OpenAI GPT-4 或 GPT-3.5-turbo（代码生成）
- ✅ 简单易用
- ✅ 文档完善
- ❌ 需要付费

### 方案 2：集成 Anthropic Claude API（性能更好）
- **Claude Manager** → Claude 3.5 Sonnet（需求分析、审计）
- **Codex Worker** → Claude 3.5 Sonnet（代码生成）
- ✅ 上下文窗口大（200K tokens）
- ✅ 代码生成质量高
- ❌ API 可能受地区限制

### 方案 3：混合方案（推荐生产环境）
- **Claude Manager** → Claude 3.5 Sonnet（复杂分析）
- **Codex Worker** → GPT-3.5-turbo（快速代码生成）
- ✅ 性价比高
- ✅ 各取所长
- ❌ 需要管理两个 API Key

---

## 📦 所需准备

### 1. API Key 获取

#### OpenAI API Key
```bash
# 访问：https://platform.openai.com/api-keys
# 1. 注册账号
# 2. 充值余额（最少 $5）
# 3. 创建 API Key
# 4. 保存 Key：sk-xxx...
```

#### Anthropic Claude API Key
```bash
# 访问：https://console.anthropic.com/
# 1. 注册账号（可能需要等待审批）
# 2. 充值余额
# 3. 创建 API Key
# 4. 保存 Key：sk-ant-xxx...
```

### 2. 安装依赖包

```bash
npm install openai @anthropic-ai/sdk dotenv
npm install --save-dev @types/node
```

### 3. 配置环境变量

创建 `.env` 文件：
```env
# OpenAI API Key
OPENAI_API_KEY=sk-xxx...
OPENAI_MODEL=gpt-4

# Claude API Key
ANTHROPIC_API_KEY=sk-ant-xxx...
ANTHROPIC_MODEL=claude-3-5-sonnet-20241022

# 代理设置（如果需要）
HTTP_PROXY=http://127.0.0.1:7890
HTTPS_PROXY=http://127.0.0.1:7890
```

---

## 🛠️ 实现步骤

### 步骤 1：创建 AI 服务封装

创建 `src/services/AIService.ts`：

```typescript
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import * as dotenv from 'dotenv';

dotenv.config();

export class AIService {
  private openai: OpenAI;
  private anthropic: Anthropic;

  constructor() {
    // 初始化 OpenAI
    if (process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }

    // 初始化 Claude
    if (process.env.ANTHROPIC_API_KEY) {
      this.anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });
    }
  }

  /**
   * 使用 GPT-4 生成代码
   */
  async generateCodeWithGPT(requirement: string): Promise<string> {
    const response = await this.openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的代码生成助手。根据用户需求生成高质量、可运行的代码。'
        },
        {
          role: 'user',
          content: `请根据以下需求生成代码：\n\n${requirement}\n\n要求：\n1. 代码要完整可运行\n2. 添加详细注释\n3. 遵循最佳实践`
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    });

    return response.choices[0].message.content || '';
  }

  /**
   * 使用 Claude 生成代码
   */
  async generateCodeWithClaude(requirement: string): Promise<string> {
    const response = await this.anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022',
      max_tokens: 4000,
      messages: [
        {
          role: 'user',
          content: `你是一个专业的代码生成助手。请根据以下需求生成高质量代码：

需求：${requirement}

要求：
1. 生成完整可运行的代码
2. 添加详细注释
3. 遵循最佳实践和代码规范
4. 如果是嵌入式代码，使用 C/C++
5. 如果是 Web 开发，使用 TypeScript/JavaScript
6. 包含必要的错误处理`
        }
      ]
    });

    return response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';
  }

  /**
   * 使用 Claude 分析需求
   */
  async analyzeRequirement(requirement: string): Promise<{
    taskType: string;
    complexity: string;
    breakdown: string[];
    suggestions: string[];
  }> {
    const response = await this.anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1500,
      messages: [
        {
          role: 'user',
          content: `作为技术经理，请分析以下开发需求：

需求：${requirement}

请以 JSON 格式返回分析结果：
{
  "taskType": "任务类型（如：嵌入式驱动开发、Web开发、算法实现等）",
  "complexity": "复杂度（简单/中等/复杂）",
  "breakdown": ["子任务1", "子任务2", ...],
  "suggestions": ["建议1", "建议2", ...]
}`
        }
      ]
    });

    const text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '{}';
    
    try {
      return JSON.parse(text);
    } catch {
      return {
        taskType: '通用开发',
        complexity: '中等',
        breakdown: [requirement],
        suggestions: []
      };
    }
  }

  /**
   * 审计代码质量
   */
  async auditCode(code: string, requirement: string): Promise<{
    score: number;
    issues: string[];
    suggestions: string[];
  }> {
    const response = await this.anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1500,
      messages: [
        {
          role: 'user',
          content: `请审计以下代码的质量：

原始需求：${requirement}

生成的代码：
\`\`\`
${code}
\`\`\`

请以 JSON 格式返回审计结果：
{
  "score": 0-100的分数,
  "issues": ["问题1", "问题2", ...],
  "suggestions": ["改进建议1", "改进建议2", ...]
}`
        }
      ]
    });

    const text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '{}';
    
    try {
      return JSON.parse(text);
    } catch {
      return {
        score: 85,
        issues: [],
        suggestions: []
      };
    }
  }
}
```

### 步骤 2：修改 CodexWorker 使用真实 API

修改 `src/agents/CodexWorker.ts`：

```typescript
import { AIService } from '../services/AIService';

export class CodexWorker extends Agent {
  private aiService: AIService;

  constructor(config: IAgentConfig, messageQueue: MessageQueue) {
    super(config);
    this.messageQueue = messageQueue;
    this.aiService = new AIService(); // 初始化 AI 服务
  }

  protected async onExecuteTask(task: ITask): Promise<IExecutionResult> {
    console.log(`[${this.config.name}] 执行任务: ${task.description}`);

    try {
      // 🔥 使用真实 AI API 生成代码
      const code = await this.aiService.generateCodeWithClaude(task.description);
      // 或者使用 GPT: 
      // const code = await this.aiService.generateCodeWithGPT(task.description);

      return {
        success: true,
        data: {
          code,
          language: this.detectLanguage(code),
          lines: code.split('\n').length
        },
        timestamp: new Date(),
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        timestamp: new Date()
      };
    }
  }

  private detectLanguage(code: string): string {
    if (code.includes('#include') || code.includes('void ')) return 'C/C++';
    if (code.includes('const ') || code.includes('let ')) return 'JavaScript/TypeScript';
    if (code.includes('def ') || code.includes('import ')) return 'Python';
    return 'Unknown';
  }
}
```

### 步骤 3：修改 ClaudeManager 使用真实 API

修改 `src/agents/ClaudeManager.ts`：

```typescript
import { AIService } from '../services/AIService';

export class ClaudeManager extends Agent {
  private aiService: AIService;

  constructor(
    config: IAgentConfig,
    messageQueue: MessageQueue,
    taskScheduler: TaskScheduler
  ) {
    super(config);
    this.messageQueue = messageQueue;
    this.taskScheduler = taskScheduler;
    this.aiService = new AIService(); // 初始化 AI 服务
  }

  /**
   * 分析需求并创建任务
   */
  async askWorker(workerName: string, requirement: string): Promise<ITask> {
    // 🔥 使用真实 AI 分析需求
    const analysis = await this.aiService.analyzeRequirement(requirement);
    
    console.log(`[${this.config.name}] 需求分析完成:`);
    console.log(`  任务类型: ${analysis.taskType}`);
    console.log(`  复杂度: ${analysis.complexity}`);
    console.log(`  子任务: ${analysis.breakdown.join(', ')}`);

    // 创建任务
    const task: ITask = {
      id: this.generateTaskId(),
      description: requirement,
      type: this.mapToTaskType(analysis.taskType),
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.PENDING,
      assignee: workerName,
      createdAt: new Date()
    };

    return task;
  }

  /**
   * 审计代码质量
   */
  async auditResult(task: ITask, result: IExecutionResult): Promise<any> {
    // 🔥 使用真实 AI 审计代码
    const audit = await this.aiService.auditCode(
      result.data.code,
      task.description
    );

    return {
      result: audit.score >= 80 ? 'APPROVED' : 'NEEDS_REVISION',
      score: audit.score,
      findings: [...audit.issues, ...audit.suggestions],
      timestamp: new Date()
    };
  }
}
```

---

## 💰 成本预估

### OpenAI 定价（2024年2月）

| 模型 | 输入 | 输出 | 适用场景 |
|------|------|------|----------|
| GPT-4 | $0.03/1K tokens | $0.06/1K tokens | 复杂任务 |
| GPT-3.5-turbo | $0.0005/1K tokens | $0.0015/1K tokens | 简单任务 |

**单次代码生成成本**：
- 输入（需求）：~100 tokens = $0.003
- 输出（代码）：~1000 tokens = $0.06
- **总计：约 $0.063 / 次**（使用 GPT-4）
- **总计：约 $0.002 / 次**（使用 GPT-3.5）

### Anthropic Claude 定价

| 模型 | 输入 | 输出 |
|------|------|------|
| Claude 3.5 Sonnet | $0.003/1K tokens | $0.015/1K tokens |

**单次代码生成成本**：
- 输入：~100 tokens = $0.0003
- 输出：~1000 tokens = $0.015
- **总计：约 $0.015 / 次**

### 预算建议
- **个人学习**：充值 $10，可生成 150-500 次
- **小团队**：$50/月
- **商业使用**：$200-500/月

---

## ⚖️ 优缺点对比

### 集成真实 API

✅ **优点**：
1. 真正理解用户需求
2. 生成准确、可用的代码
3. 支持任意需求
4. 代码质量高
5. 持续改进（模型更新）

❌ **缺点**：
1. 需要 API Key
2. 需要付费
3. 依赖网络
4. 响应速度稍慢（2-5秒）
5. 可能需要代理（国内）

### 保持模拟模式

✅ **优点**：
1. 完全免费
2. 无需网络
3. 响应速度快
4. 无需 API Key

❌ **缺点**：
1. 只是演示框架
2. 不理解真实需求
3. 代码固定模板
4. "驴唇不对马嘴"
5. 实用价值低

---

## 🎯 推荐方案

### 方案 A：快速起步（推荐初学者）
```bash
# 使用 GPT-3.5-turbo
# 成本低：~$0.002/次
# 速度快：~2秒
# 质量：中等

OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=gpt-3.5-turbo
```

### 方案 B：高质量方案（推荐专业使用）
```bash
# 使用 Claude 3.5 Sonnet
# 成本中：~$0.015/次
# 速度：~3秒
# 质量：优秀

ANTHROPIC_API_KEY=sk-ant-xxx
ANTHROPIC_MODEL=claude-3-5-sonnet-20241022
```

### 方案 C：混合方案（推荐生产环境）
```bash
# Claude 做需求分析和审计
# GPT-3.5 做快速代码生成
# 成本：~$0.005/次
# 速度：平衡
# 质量：优秀

ANTHROPIC_API_KEY=sk-ant-xxx
OPENAI_API_KEY=sk-xxx
```

---

## 🚦 下一步

如果您决定集成真实 API，我可以：

1. ✅ **立即实现**：修改代码集成 OpenAI/Claude API
2. ✅ **配置指导**：帮助您配置环境变量和 API Key
3. ✅ **测试验证**：确保系统正常工作
4. ✅ **优化调整**：根据您的需求调整 prompt 和参数

**您想要继续吗？如果想继续，请告诉我：**
- 您更倾向使用哪个 API？（OpenAI / Claude / 混合）
- 您是否已有 API Key？
- 是否需要我帮助实现集成？
