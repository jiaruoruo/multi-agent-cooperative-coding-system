/**
 * Web UI 服务器
 * 提供可视化配置和多智能体协作界面
 */

import express, { Request, Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import { AIService } from './src/services/AIService';
import { ClaudeManager } from './src/agents/ClaudeManager';
import { CodexWorker } from './src/agents/CodexWorker';
import { MessageQueue } from './src/communication/MessageQueue';
import { TaskScheduler } from './src/tasks/TaskScheduler';
import { Task } from './src/tasks/Task';
import { AgentType, AgentRole, TaskType, TaskStatus } from './src/types';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(express.json());
app.use(express.static(path.join(__dirname, 'web-ui')));

// 全局状态
let claudeAIService: AIService | null = null;  // Claude Manager 专用
let codexAIService: AIService | null = null;   // Codex Worker 专用
let manager: ClaudeManager | null = null;
let worker: CodexWorker | null = null;
let messageQueue: MessageQueue | null = null;
let taskScheduler: TaskScheduler | null = null;

// 任务历史记录
const taskHistory: any[] = [];

// SSE 客户端管理
const sseClients = new Map<string, Response>();

// 日志推送函数
function pushLog(taskId: string, log: {
  type: 'info' | 'success' | 'error' | 'step' | 'thinking' | 'result';
  message: string;
  timestamp?: Date;
  data?: any;
}) {
  const client = sseClients.get(taskId);
  if (client) {
    const logData = {
      ...log,
      timestamp: log.timestamp || new Date()
    };
    client.write(`data: ${JSON.stringify(logData)}\n\n`);
  }
}

/**
 * API: 获取当前配置
 */
app.get('/api/config', (req: Request, res: Response) => {
  const envPath = path.join(__dirname, '.env');
  const hasConfig = fs.existsSync(envPath);
  
  if (!hasConfig) {
    return res.json({
      configured: false,
      message: '尚未配置 AI API'
    });
  }

  // 读取配置（隐藏敏感信息）
  const config = {
    configured: true,
    openai: {
      hasKey: !!process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4'
    },
    claude: {
      hasKey: !!process.env.ANTHROPIC_API_KEY,
      baseURL: process.env.ANTHROPIC_BASE_URL || '默认',
      model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022'
    }
  };

  res.json(config);
});

/**
 * API: 保存配置
 */
app.post('/api/config', (req: Request, res: Response) => {
  try {
    const { openai, claude, companyToken } = req.body;

    let envContent = `# AI API 配置
# 由 Web UI 生成于 ${new Date().toLocaleString('zh-CN')}

`;

    if (openai?.apiKey) {
      envContent += `# OpenAI 配置
OPENAI_API_KEY=${openai.apiKey}
OPENAI_BASE_URL=${openai.baseURL || 'https://api.openai.com/v1'}
OPENAI_MODEL=${openai.model || 'gpt-4'}
OPENAI_MAX_TOKENS=${openai.maxTokens || 8000}

`;
    }

    if (claude?.apiKey) {
      envContent += `# Claude 配置
ANTHROPIC_API_KEY=${claude.apiKey}
${claude.baseURL ? `ANTHROPIC_BASE_URL=${claude.baseURL}` : '# ANTHROPIC_BASE_URL=(使用默认)'}
ANTHROPIC_MODEL=${claude.model || 'claude-3-5-sonnet-20241022'}
ANTHROPIC_MAX_TOKENS=${claude.maxTokens || 4000}

`;
    }

    if (companyToken) {
      envContent += `# 公司认证
COMPANY_TOKEN=${companyToken}

`;
    }

    const envPath = path.join(__dirname, '.env');
    fs.writeFileSync(envPath, envContent);

    // 重新加载环境变量
    dotenv.config({ override: true });

    // 重新初始化独立的 AIService 实例
    // Claude Manager 使用 Claude API
    claudeAIService = new AIService({
      anthropicApiKey: claude?.apiKey,
      anthropicBaseURL: claude?.baseURL,
      anthropicModel: claude?.model || 'claude-3-5-sonnet-20241022',
      anthropicMaxTokens: claude?.maxTokens || 4000,
      companyToken: companyToken
    });

    // Codex Worker 使用 OpenAI API
    codexAIService = new AIService({
      openaiApiKey: openai?.apiKey,
      openaiBaseURL: openai?.baseURL || 'https://api.openai.com/v1',
      openaiModel: openai?.model || 'gpt-4',
      openaiMaxTokens: openai?.maxTokens || 8000,
      companyToken: companyToken
    });

    res.json({ success: true, message: '配置已保存，两个Agent的AI服务已独立初始化' });
  } catch (error) {
    console.error('保存配置失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '未知错误' 
    });
  }
});

/**
 * API: 测试连接
 */
app.post('/api/test-connection', async (req: Request, res: Response) => {
  try {
    const { provider, openai, claude, companyToken } = req.body;

    // 使用请求中的配置创建临时 AIService
    const testConfig: any = {
      companyToken: companyToken || undefined
    };

    if (provider === 'openai') {
      if (!openai || !openai.apiKey) {
        return res.status(400).json({ success: false, error: 'OpenAI API Key 未填写' });
      }
      testConfig.openaiApiKey = openai.apiKey;
      testConfig.openaiBaseURL = openai.baseURL || 'https://api.openai.com/v1';
      testConfig.openaiModel = openai.model || 'gpt-4';
    } else if (provider === 'claude') {
      if (!claude || !claude.apiKey) {
        return res.status(400).json({ success: false, error: 'Claude API Key 未填写' });
      }
      testConfig.anthropicApiKey = claude.apiKey;
      testConfig.anthropicBaseURL = claude.baseURL || undefined;
      testConfig.anthropicModel = claude.model || 'claude-3-5-sonnet-20241022';
    } else {
      return res.status(400).json({ success: false, error: '无效的提供商' });
    }

    // 创建临时 AIService 进行测试
    const testService = new AIService(testConfig);

    let result: string;
    if (provider === 'openai') {
      result = await testService.generateCodeWithGPT('写一个简单的hello world函数');
    } else {
      result = await testService.generateCodeWithClaude('写一个简单的hello world函数');
    }

    res.json({ 
      success: true, 
      message: '连接测试成功！',
      preview: result.substring(0, 200) + '...'
    });
  } catch (error) {
    console.error('连接测试失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '连接失败' 
    });
  }
});

/**
 * API: 初始化多智能体系统
 */
app.post('/api/agents/init', async (req: Request, res: Response) => {
  try {
    // 如果AIService还未初始化，从环境变量创建
    if (!claudeAIService) {
      claudeAIService = new AIService({
        anthropicApiKey: process.env.ANTHROPIC_API_KEY,
        anthropicBaseURL: process.env.ANTHROPIC_BASE_URL,
        anthropicModel: process.env.ANTHROPIC_MODEL,
        companyToken: process.env.COMPANY_TOKEN
      });
    }

    if (!codexAIService) {
      codexAIService = new AIService({
        openaiApiKey: process.env.OPENAI_API_KEY,
        openaiBaseURL: process.env.OPENAI_BASE_URL,
        openaiModel: process.env.OPENAI_MODEL,
        companyToken: process.env.COMPANY_TOKEN
      });
    }

    // 初始化消息队列和任务调度器
    messageQueue = new MessageQueue();
    taskScheduler = new TaskScheduler();

    // 创建管理者（使用Claude专用的AIService）
    manager = new ClaudeManager(
      {
        id: 'claude-manager-1',
        name: 'Claude Manager',
        type: AgentType.MANAGER,
        role: AgentRole.CLAUDE,
        capabilities: ['requirement_analysis', 'task_planning', 'code_review']
      },
      messageQueue,
      taskScheduler,
      claudeAIService
    );

    // 创建工作者（使用Codex专用的AIService）
    worker = new CodexWorker(
      {
        id: 'codex-worker-1',
        name: 'Codex Worker',
        type: AgentType.WORKER,
        role: AgentRole.CODEX,
        capabilities: ['code_generation', 'backend_development', 'embedded_development']
      },
      messageQueue,
      codexAIService
    );

    // 设置管理者
    worker.setManager(manager.config.id);
    manager.registerWorker(worker.config.id, worker.config.name);

    // 初始化智能体
    await manager.initialize();
    await worker.initialize();

    res.json({ 
      success: true, 
      message: '多智能体系统已初始化',
      agents: {
        manager: {
          id: manager.config.id,
          name: manager.config.name,
          status: 'ready'
        },
        worker: {
          id: worker.config.id,
          name: worker.config.name,
          status: 'ready'
        }
      }
    });
  } catch (error) {
    console.error('初始化失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '初始化失败' 
    });
  }
});

/**
 * API: SSE 实时日志流
 */
app.get('/api/tasks/:taskId/logs', (req: Request, res: Response) => {
  const { taskId } = req.params;
  
  // 设置SSE响应头
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  // 保存客户端连接
  sseClients.set(taskId, res);
  
  // 发送连接成功消息
  pushLog(taskId, {
    type: 'info',
    message: '🔗 已连接到实时日志流'
  });
  
  // 客户端断开时清理
  req.on('close', () => {
    sseClients.delete(taskId);
    console.log(`[SSE] 客户端断开连接: ${taskId}`);
  });
});

/**
 * API: 提交任务
 */
app.post('/api/tasks/submit', async (req: Request, res: Response) => {
  try {
    if (!manager || !worker || !taskScheduler) {
      return res.status(400).json({ 
        success: false, 
        error: '请先初始化多智能体系统' 
      });
    }

    const { description, taskType, targetProject } = req.body;

    if (!description) {
      return res.status(400).json({ 
        success: false, 
        error: '请提供任务描述' 
      });
    }

    // 创建任务
    const task = new Task(
      taskType || TaskType.CODE_GENERATION,
      description
    );
    task.assignedTo = worker.config.id;

    // 添加到调度器
    taskScheduler.addTask(task);

    // 记录到历史
    taskHistory.push({
      id: task.id,
      description,
      taskType,
      targetProject: targetProject || null,
      status: TaskStatus.PENDING,
      createdAt: new Date(),
      steps: []
    });

    // 执行工作流
    executeTaskWorkflow(task, targetProject);

    res.json({ 
      success: true, 
      message: '任务已提交',
      taskId: task.id
    });
  } catch (error) {
    console.error('提交任务失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '提交失败' 
    });
  }
});

/**
 * 根据代码内容和任务类型智能检测文件扩展名
 */
function detectFileExtension(code: string, taskType: string): string {
  // 优先根据代码内容特征判断
  if (code.includes('#include') || code.includes('int main(') || code.includes('void ')) {
    return '.c';  // C语言
  }
  if (code.includes('class ') && (code.includes('public:') || code.includes('private:'))) {
    return '.cpp';  // C++
  }
  if (code.includes('import ') && (code.includes('java.') || code.includes('class '))) {
    return '.java';  // Java
  }
  if (code.includes('def ') || code.includes('import ') && !code.includes('{')) {
    return '.py';  // Python
  }
  if (code.includes('function ') || code.includes('const ') || code.includes('let ') || code.includes('=>')) {
    return '.js';  // JavaScript
  }
  if (code.includes('interface ') || code.includes(': string') || code.includes(': number')) {
    return '.ts';  // TypeScript
  }
  
  // 如果代码特征不明显，根据任务类型判断
  if (taskType.includes('embedded') || taskType.includes('driver')) {
    return '.c';  // 嵌入式/驱动开发默认C
  }
  if (taskType.includes('web') || taskType.includes('frontend')) {
    return '.js';  // Web开发默认JavaScript
  }
  if (taskType.includes('backend')) {
    return '.py';  // 后端开发默认Python
  }
  
  // 默认使用.txt
  return '.txt';
}

/**
 * 执行任务工作流
 */
async function executeTaskWorkflow(task: Task, targetProject?: string) {
  try {
    const taskRecord = taskHistory.find(t => t.id === task.id);
    
    if (taskRecord) {
      // 推送任务开始日志
      pushLog(task.id, {
        type: 'info',
        message: `🚀 开始执行任务: ${task.description}`
      });
      
      // 步骤 1: Manager 分析需求
      pushLog(task.id, {
        type: 'step',
        message: '📋 步骤 1/4: Claude Manager 需求分析'
      });
      
      taskRecord.steps.push({
        step: 'requirement_analysis',
        status: 'running',
        message: 'Claude Manager 正在分析需求...',
        timestamp: new Date()
      });

      pushLog(task.id, {
        type: 'thinking',
        message: '🤔 正在调用 Claude AI 模型分析任务需求...'
      });

      const analysisResult = await manager!.executeTask(task);
      
      taskRecord.steps[taskRecord.steps.length - 1].status = 'completed';
      taskRecord.steps[taskRecord.steps.length - 1].result = analysisResult.data;

      pushLog(task.id, {
        type: 'success',
        message: `✅ 需求分析完成\n📊 任务类型: ${analysisResult.data?.taskType || '通用开发'}\n⚙️ 复杂度: ${analysisResult.data?.complexity || '中等'}`
      });

      // 步骤 2: Worker 执行任务
      pushLog(task.id, {
        type: 'step',
        message: '📋 步骤 2/4: Codex Worker 代码生成'
      });
      
      taskRecord.steps.push({
        step: 'code_generation',
        status: 'running',
        message: 'Codex Worker 正在生成代码...',
        timestamp: new Date()
      });

      pushLog(task.id, {
        type: 'thinking',
        message: '💻 正在调用 GPT AI 模型生成代码...\n⏳ 模型正在思考最佳实现方案...'
      });

      const executionResult = await worker!.executeTask(task);
      
      taskRecord.steps[taskRecord.steps.length - 1].status = 'completed';
      taskRecord.steps[taskRecord.steps.length - 1].result = executionResult.data;

      const codeLength = executionResult.data?.code?.length || 0;
      const generatedCode = executionResult.data?.code || '';
      
      pushLog(task.id, {
        type: 'success',
        message: `✅ 代码生成完成\n📝 生成代码长度: ${codeLength} 字符\n🎯 任务类型: ${task.type}`
      });

      // 显示生成的代码预览（前500字符）
      if (generatedCode) {
        const codePreview = generatedCode.length > 500 
          ? generatedCode.substring(0, 500) + '\n...(后续省略)'
          : generatedCode;
        pushLog(task.id, {
          type: 'result',
          message: `📄 生成的代码内容:\n\`\`\`\n${codePreview}\n\`\`\``
        });
      }

      // 步骤 3: Manager 审计
      pushLog(task.id, {
        type: 'step',
        message: '📋 步骤 3/4: Claude Manager 代码审计'
      });
      
      taskRecord.steps.push({
        step: 'audit',
        status: 'running',
        message: 'Claude Manager 正在审计代码...',
        timestamp: new Date()
      });

      pushLog(task.id, {
        type: 'thinking',
        message: '🔍 正在审查代码质量、安全性和最佳实践...'
      });

      const auditResult = await manager!.auditResult(task, executionResult);
      
      taskRecord.steps[taskRecord.steps.length - 1].status = 'completed';
      taskRecord.steps[taskRecord.steps.length - 1].result = auditResult;

      pushLog(task.id, {
        type: 'result',
        message: `✅ 代码审计完成\n📊 质量得分: ${auditResult.score}/100\n⚠️ 发现问题: ${auditResult.issues?.length || 0} 个`
      });

      // 步骤 4: 最终验收
      pushLog(task.id, {
        type: 'step',
        message: '📋 步骤 4/4: 最终验收'
      });
      
      pushLog(task.id, {
        type: 'thinking',
        message: '⚖️ 正在进行最终验收判定...'
      });
      
      const accepted = await manager!.finalAcceptance(task, executionResult, auditResult);
      
      taskRecord.status = accepted ? TaskStatus.APPROVED : TaskStatus.FAILED;
      taskRecord.finalResult = executionResult.data;
      taskRecord.auditReport = auditResult;
      taskRecord.completedAt = new Date();
      
      // 🔍 调试日志：检查代码保存条件
      console.log('[TaskWorkflow] ========== 代码保存检查 ==========');
      console.log('[TaskWorkflow] accepted:', accepted);
      console.log('[TaskWorkflow] executionResult.data 存在:', !!executionResult.data);
      console.log('[TaskWorkflow] executionResult.data 类型:', typeof executionResult.data);
      console.log('[TaskWorkflow] executionResult.data 内容:', JSON.stringify(executionResult.data, null, 2).substring(0, 500));
      console.log('[TaskWorkflow] executionResult.data.code 存在:', !!(executionResult.data && executionResult.data.code));
      if (executionResult.data && executionResult.data.code) {
        console.log('[TaskWorkflow] executionResult.data.code 长度:', executionResult.data.code.length);
      }
      console.log('[TaskWorkflow] =========================================');
      
      if (accepted) {
        pushLog(task.id, {
          type: 'success',
          message: '🎉 验收通过！任务执行成功'
        });
      } else {
        pushLog(task.id, {
          type: 'error',
          message: '❌ 验收未通过，任务执行失败'
        });
      }
      
      // 步骤 5: 保存生成的代码到文件
      if (accepted && executionResult.data && executionResult.data.code) {
        pushLog(task.id, {
          type: 'info',
          message: '💾 正在保存生成的代码文件...'
        });
        
        try {
          let outputDir: string;
          let outputPath: string;
          let fileName: string;
          
          // 根据是否指定项目来决定保存路径
          if (targetProject) {
            // 保存到项目的src目录
            const projectsDir = path.join(__dirname, 'projects');
            const projectPath = path.join(projectsDir, targetProject);
            
            if (fs.existsSync(projectPath)) {
              outputDir = path.join(projectPath, 'src');
              if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
              }
              
              // 智能检测文件扩展名
              const fileExt = detectFileExtension(executionResult.data.code, task.type);
              const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
              fileName = `generated-${timestamp}${fileExt}`;
              outputPath = `projects/${targetProject}/src/${fileName}`;
            } else {
              throw new Error(`项目 ${targetProject} 不存在`);
            }
          } else {
            // 保存到默认output目录
            outputDir = path.join(__dirname, 'output');
            if (!fs.existsSync(outputDir)) {
              fs.mkdirSync(outputDir, { recursive: true });
            }
            
            // 智能检测文件扩展名
            const fileExt = detectFileExtension(executionResult.data.code, task.type);
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
            fileName = `task-${task.id.substring(0, 8)}-${timestamp}${fileExt}`;
            outputPath = `output/${fileName}`;
          }
          
          const filePath = path.join(outputDir, fileName);
          
          // 写入文件
          fs.writeFileSync(filePath, executionResult.data.code, 'utf-8');
          
          console.log(`[TaskWorkflow] ✅ 代码已保存到: ${filePath}`);
          console.log(`[TaskWorkflow] 代码大小: ${executionResult.data.code.length} 字符`);
          console.log(`[TaskWorkflow] 目标项目: ${targetProject || '默认output目录'}`);
          
          pushLog(task.id, {
            type: 'success',
            message: `✅ 代码文件已保存\n📁 文件路径: ${outputPath}\n📝 文件大小: ${executionResult.data.code.length} 字符`
          });
          
          // 在任务记录中添加文件路径信息
          taskRecord.outputFile = filePath;
          taskRecord.outputFileName = outputPath; // 使用相对路径显示
          taskRecord.targetProject = targetProject;
        } catch (saveError) {
          console.error('[TaskWorkflow] ⚠️ 保存代码文件失败:', saveError);
          pushLog(task.id, {
            type: 'error',
            message: `⚠️ 保存代码文件失败: ${saveError instanceof Error ? saveError.message : '未知错误'}`
          });
        }
      }
      
      // 任务完成
      pushLog(task.id, {
        type: 'success',
        message: '✨ 任务执行完毕！'
      });
    }
  } catch (error) {
    console.error('执行任务失败:', error);
    const taskRecord = taskHistory.find(t => t.id === task.id);
    if (taskRecord) {
      taskRecord.status = TaskStatus.FAILED;
      taskRecord.error = error instanceof Error ? error.message : '执行失败';
    }
    
    pushLog(task.id, {
      type: 'error',
      message: `❌ 任务执行失败: ${error instanceof Error ? error.message : '未知错误'}`
    });
  }
}

/**
 * API: 获取任务状态
 */
app.get('/api/tasks/:taskId', (req: Request, res: Response) => {
  const { taskId } = req.params;
  const task = taskHistory.find(t => t.id === taskId);

  if (!task) {
    return res.status(404).json({ 
      success: false, 
      error: '任务不存在' 
    });
  }

  // 创建一个安全的副本，避免循环引用
  const safeTask = {
    ...task,
    steps: task.steps?.map((s: any) => ({
      step: s.step,
      status: s.status,
      message: s.message,
      timestamp: s.timestamp,
      result: s.result ? {
        analysis: s.result.analysis,
        plan: s.result.plan,
        code: s.result.code,
        description: s.result.description
      } : undefined
    }))
  };

  res.json({ success: true, task: safeTask });
});

/**
 * API: 获取所有任务
 */
app.get('/api/tasks', (req: Request, res: Response) => {
  // 返回简化的任务列表
  const safeTasks = taskHistory.map(t => ({
    id: t.id,
    description: t.description,
    taskType: t.taskType,
    status: t.status,
    createdAt: t.createdAt,
    completedAt: t.completedAt,
    error: t.error
  }));
  
  res.json({ 
    success: true, 
    tasks: safeTasks
  });
});

/**
 * API: 获取系统状态
 */
app.get('/api/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    status: {
      claudeAIServiceReady: !!claudeAIService,
      codexAIServiceReady: !!codexAIService,
      agentsReady: !!manager && !!worker,
      tasksTotal: taskHistory.length,
      tasksCompleted: taskHistory.filter(t => t.status === TaskStatus.APPROVED).length,
      tasksFailed: taskHistory.filter(t => t.status === TaskStatus.FAILED).length,
      tasksPending: taskHistory.filter(t => t.status === TaskStatus.PENDING).length
    }
  });
});

/**
 * API: 获取项目列表
 */
app.get('/api/projects/list', (req: Request, res: Response) => {
  try {
    const projectsDir = path.join(__dirname, 'projects');
    
    // 如果projects目录不存在，返回空列表
    if (!fs.existsSync(projectsDir)) {
      return res.json({ 
        success: true, 
        projects: []
      });
    }
    
    // 读取项目目录
    const projects = fs.readdirSync(projectsDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => {
        const projectPath = path.join(projectsDir, dirent.name);
        const readmePath = path.join(projectPath, 'README.md');
        
        // 尝试从README中读取模板信息
        let template = 'unknown';
        if (fs.existsSync(readmePath)) {
          const readmeContent = fs.readFileSync(readmePath, 'utf-8');
          const templateMatch = readmeContent.match(/模板类型:\s*(.+)/);
          if (templateMatch) {
            template = templateMatch[1].trim();
          }
        }
        
        return {
          name: dirent.name,
          path: projectPath,
          template: template,
          createdAt: fs.statSync(projectPath).birthtime
        };
      });
    
    res.json({ 
      success: true, 
      projects: projects.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    });
  } catch (error) {
    console.error('获取项目列表失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '获取失败' 
    });
  }
});

/**
 * API: 创建项目工程
 */
app.post('/api/projects/create', (req: Request, res: Response) => {
  try {
    const { projectName, template } = req.body;

    if (!projectName || !template) {
      return res.status(400).json({ 
        success: false, 
        error: '缺少必要参数' 
      });
    }

    // 验证项目名称
    if (!/^[a-zA-Z0-9_-]+$/.test(projectName)) {
      return res.status(400).json({ 
        success: false, 
        error: '项目名称格式不正确' 
      });
    }

    // 创建项目目录
    const projectsDir = path.join(__dirname, 'projects');
    const projectPath = path.join(projectsDir, projectName);

    // 检查项目是否已存在
    if (fs.existsSync(projectPath)) {
      return res.status(400).json({ 
        success: false, 
        error: '项目已存在' 
      });
    }

    // 确保projects目录存在
    if (!fs.existsSync(projectsDir)) {
      fs.mkdirSync(projectsDir, { recursive: true });
    }

    // 根据模板创建项目结构
    createProjectStructure(projectPath, template, projectName);

    res.json({ 
      success: true, 
      message: '项目创建成功',
      projectPath: projectPath,
      projectName: projectName,
      template: template
    });
  } catch (error) {
    console.error('创建项目失败:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : '创建失败' 
    });
  }
});

/**
 * 根据模板创建项目结构
 */
function createProjectStructure(projectPath: string, template: string, projectName: string) {
  // 创建项目根目录
  fs.mkdirSync(projectPath, { recursive: true });

  const templates: Record<string, () => void> = {
    'embedded-bare': () => {
      // 裸机工程结构
      fs.mkdirSync(path.join(projectPath, 'src'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'inc'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'lib'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'build'), { recursive: true });
      
      // 创建 main.c
      fs.writeFileSync(path.join(projectPath, 'src', 'main.c'), `/**
 * ${projectName} - 裸机工程
 * 生成时间: ${new Date().toLocaleString('zh-CN')}
 */

#include <stdint.h>

int main(void) {
    // 系统初始化
    
    while(1) {
        // 主循环
    }
    
    return 0;
}
`);

      // 创建 README.md
      fs.writeFileSync(path.join(projectPath, 'README.md'), `# ${projectName}

嵌入式裸机工程

## 项目结构
- \`src/\` - 源代码文件
- \`inc/\` - 头文件
- \`lib/\` - 库文件
- \`build/\` - 编译输出

## 生成时间
${new Date().toLocaleString('zh-CN')}
`);
    },

    'embedded-rtos': () => {
      // RTOS工程结构
      fs.mkdirSync(path.join(projectPath, 'src'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'inc'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'rtos'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'tasks'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'build'), { recursive: true });
      
      fs.writeFileSync(path.join(projectPath, 'src', 'main.c'), `/**
 * ${projectName} - RTOS工程
 * 生成时间: ${new Date().toLocaleString('zh-CN')}
 */

#include <stdint.h>
#include "FreeRTOS.h"
#include "task.h"

void task1(void *pvParameters) {
    while(1) {
        // 任务1逻辑
        vTaskDelay(pdMS_TO_TICKS(1000));
    }
}

int main(void) {
    // 创建任务
    xTaskCreate(task1, "Task1", 128, NULL, 1, NULL);
    
    // 启动调度器
    vTaskStartScheduler();
    
    while(1);
    return 0;
}
`);

      fs.writeFileSync(path.join(projectPath, 'README.md'), `# ${projectName}

嵌入式RTOS工程 (FreeRTOS)

## 项目结构
- \`src/\` - 源代码
- \`inc/\` - 头文件
- \`rtos/\` - RTOS内核
- \`tasks/\` - 任务模块
- \`build/\` - 编译输出

## 生成时间
${new Date().toLocaleString('zh-CN')}
`);
    },

    'embedded-driver': () => {
      // 驱动工程结构
      fs.mkdirSync(path.join(projectPath, 'drivers'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'hal'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'bsp'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'examples'), { recursive: true });
      
      fs.writeFileSync(path.join(projectPath, 'drivers', 'driver_template.c'), `/**
 * ${projectName} - 驱动模板
 * 生成时间: ${new Date().toLocaleString('zh-CN')}
 */

#include <stdint.h>

// 初始化函数
int driver_init(void) {
    // 驱动初始化逻辑
    return 0;
}

// 读取函数
int driver_read(uint8_t *data, uint32_t len) {
    // 读取逻辑
    return 0;
}

// 写入函数
int driver_write(const uint8_t *data, uint32_t len) {
    // 写入逻辑
    return 0;
}
`);

      fs.writeFileSync(path.join(projectPath, 'README.md'), `# ${projectName}

嵌入式驱动开发工程

## 项目结构
- \`drivers/\` - 驱动源代码
- \`hal/\` - 硬件抽象层
- \`bsp/\` - 板级支持包
- \`examples/\` - 示例代码

## 生成时间
${new Date().toLocaleString('zh-CN')}
`);
    },

    'backend-api': () => {
      // 后端API工程结构
      fs.mkdirSync(path.join(projectPath, 'src'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'src', 'routes'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'src', 'controllers'), { recursive: true });
      fs.mkdirSync(path.join(projectPath, 'src', 'models'), { recursive: true });
      
      fs.writeFileSync(path.join(projectPath, 'src', 'index.ts'), `/**
 * ${projectName} - Backend API
 * 生成时间: ${new Date().toLocaleString('zh-CN')}
 */

import express from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date() });
});

app.listen(PORT, () => {
    console.log(\`Server running on port \${PORT}\`);
});
`);

      fs.writeFileSync(path.join(projectPath, 'package.json'), `{
  "name": "${projectName}",
  "version": "1.0.0",
  "description": "Backend API Project",
  "main": "src/index.ts",
  "scripts": {
    "start": "ts-node src/index.ts",
    "dev": "nodemon src/index.ts"
  },
  "dependencies": {
    "express": "^4.18.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.0.0",
    "nodemon": "^3.0.0"
  }
}
`);

      fs.writeFileSync(path.join(projectPath, 'README.md'), `# ${projectName}

Node.js Backend API 项目

## 项目结构
- \`src/routes/\` - 路由定义
- \`src/controllers/\` - 控制器
- \`src/models/\` - 数据模型

## 安装依赖
\`\`\`bash
npm install
\`\`\`

## 运行
\`\`\`bash
npm run dev
\`\`\`

## 生成时间
${new Date().toLocaleString('zh-CN')}
`);
    }
  };

  // 执行对应模板的创建函数
  const createFunc = templates[template];
  if (createFunc) {
    createFunc();
  } else {
    // 默认创建基本结构
    fs.writeFileSync(path.join(projectPath, 'README.md'), `# ${projectName}\n\n项目创建于: ${new Date().toLocaleString('zh-CN')}`);
  }
}

// 启动服务器
app.listen(PORT, () => {
  console.log('═'.repeat(70));
  console.log(`🚀 多智能体协作系统 Web UI 已启动`);
  console.log('═'.repeat(70));
  console.log();
  console.log(`📍 访问地址: http://localhost:${PORT}`);
  console.log();
  console.log('功能：');
  console.log('  ✓ 模型配置界面');
  console.log('  ✓ 多智能体协作开发');
  console.log('  ✓ 实时任务状态监控');
  console.log('  ✓ 代码生成结果查看');
  console.log();
  console.log('═'.repeat(70));
});
