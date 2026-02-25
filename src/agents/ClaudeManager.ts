import { Agent } from './base/Agent';
import { 
  IAgentConfig, 
  ITask, 
  IExecutionResult, 
  AgentType, 
  AgentRole,
  TaskStatus,
  CommandType,
  ICommand
} from '../types';
import { MessageQueue } from '../communication/MessageQueue';
import { Protocol } from '../communication/Protocol';
import { CommandParser } from '../communication/CommandParser';
import { TaskScheduler } from '../tasks/TaskScheduler';
import { Task } from '../tasks/Task';
import { AuditEngine } from '../audit/AuditEngine';
import { AIService } from '../services/AIService';

/**
 * Claude 管理者智能体
 */
export class ClaudeManager extends Agent {
  private messageQueue: MessageQueue;
  private taskScheduler: TaskScheduler;
  private auditEngine: AuditEngine;
  private workers: Map<string, string> = new Map(); // workerId -> workerName
  private taskResults: Map<string, IExecutionResult> = new Map();
  private aiService: AIService;

  constructor(
    config: IAgentConfig,
    messageQueue: MessageQueue,
    taskScheduler: TaskScheduler,
    aiService: AIService
  ) {
    super(config);
    this.messageQueue = messageQueue;
    this.taskScheduler = taskScheduler;
    this.auditEngine = new AuditEngine(config.id);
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

    console.log(`[${this.config.name}] 管理者已初始化`);
  }

  /**
   * 执行任务 - 管理者主要负责分析和分配
   */
  protected async onExecuteTask(task: ITask): Promise<IExecutionResult> {
    console.log(`[${this.config.name}] 分析需求: ${task.description}`);

    // 1. 分析需求（使用AI）
    const analysis = await this.analyzeRequirement(task);
    
    // 2. 制定计划
    const plan = this.createPlan(task, analysis);

    // 3. 分配子任务
    const subtasks = this.breakdownTask(task);

    return {
      success: true,
      data: {
        analysis,
        plan,
        subtasks,
        message: '需求分析完成，已制定执行计划'
      },
      metadata: {
        timestamp: new Date(),
        manager: this.config.id
      },
      timestamp: new Date()
    };
  }

  /**
   * 分析需求 - 使用真实AI进行需求分析
   */
  private async analyzeRequirement(task: ITask): Promise<any> {
    console.log(`[${this.config.name}] 使用AI分析需求...`);
    
    try {
      // 调用真实的 AI 服务进行需求分析
      const aiAnalysis = await this.aiService.analyzeRequirement(task.description);
      
      console.log(`[${this.config.name}] ✅ AI需求分析完成: ${aiAnalysis.taskType}`);
      
      return {
        taskType: aiAnalysis.taskType,
        complexity: aiAnalysis.complexity,
        estimatedTime: this.estimateTime(task.description),
        requiredCapabilities: this.identifyRequiredCapabilities(task),
        risks: this.identifyRisks(task),
        breakdown: aiAnalysis.breakdown,
        suggestions: aiAnalysis.suggestions,
        aiGenerated: true
      };
    } catch (error) {
      console.warn(`[${this.config.name}] AI分析失败，使用默认分析:`, error);
      
      // 降级方案：使用基本分析
      return {
        taskType: task.type,
        complexity: this.estimateComplexity(task.description),
        estimatedTime: this.estimateTime(task.description),
        requiredCapabilities: this.identifyRequiredCapabilities(task),
        risks: this.identifyRisks(task),
        aiGenerated: false
      };
    }
  }

  /**
   * 制定计划
   */
  private createPlan(task: ITask, analysis: any): any {
    return {
      steps: [
        '需求分析完成',
        '任务分解',
        '分配给 Codex Worker',
        '等待执行完成',
        '审计结果',
        '最终验收'
      ],
      expectedDuration: analysis.estimatedTime,
      assignedWorker: 'codex'
    };
  }

  /**
   * 分解任务
   */
  private breakdownTask(task: ITask): ITask[] {
    // 简单实现：根据任务描述分解
    const subtasks: ITask[] = [];
    
    // 在实际应用中，这里应该有更复杂的逻辑
    subtasks.push(task);

    return subtasks;
  }

  /**
   * 使用 /ask 命令分配任务给 Worker
   */
  async askWorker(workerName: string, taskDescription: string): Promise<ITask> {
    console.log(`[${this.config.name}] /ask ${workerName} "${taskDescription}"`);

    // 创建命令
    const command = Protocol.parseCommandString(
      `/ask ${workerName} ${taskDescription}`,
      this.config.id
    );

    if (!command) {
      throw new Error('命令解析失败');
    }

    // 从命令创建任务
    const task = CommandParser.parseAskCommand(command);

    if (!task) {
      throw new Error('任务创建失败');
    }

    // 添加到调度器
    this.taskScheduler.addTask(task);

    // 发送消息给 worker
    const message = Protocol.createMessage(
      this.config.id,
      workerName,
      { command, task },
      command
    );

    await this.messageQueue.send(message);

    return task;
  }

  /**
   * 使用 /pend 命令回收结果
   */
  async pendWorker(workerName: string, taskId: string): Promise<IExecutionResult | null> {
    console.log(`[${this.config.name}] /pend ${workerName} (任务: ${taskId})`);

    // 从缓存中获取结果
    const result = this.taskResults.get(taskId);

    if (result) {
      console.log(`[${this.config.name}] 已回收任务结果: ${taskId}`);
      return result;
    }

    // 检查任务状态
    const task = this.taskScheduler.getTask(taskId);
    
    if (!task) {
      console.log(`[${this.config.name}] 任务不存在: ${taskId}`);
      return null;
    }

    if (task.status === TaskStatus.COMPLETED) {
      console.log(`[${this.config.name}] 任务已完成，返回结果`);
      return {
        success: true,
        data: task.result,
        timestamp: new Date()
      };
    }

    console.log(`[${this.config.name}] 任务尚未完成: ${task.status}`);
    return null;
  }

  /**
   * 审计结果
   */
  async auditResult(task: ITask, result: IExecutionResult): Promise<any> {
    console.log(`[${this.config.name}] 开始交叉审计...`);

    const report = await this.auditEngine.auditTaskResult(task, result);

    console.log(`[${this.config.name}] 审计完成 - 结果: ${report.result}, 得分: ${report.score}`);

    return report;
  }

  /**
   * 最终验收
   */
  async finalAcceptance(task: ITask, result: IExecutionResult, auditReport: any): Promise<boolean> {
    console.log(`[${this.config.name}] 进行最终验收...`);

    // 检查审计结果
    if (auditReport.result === 'FAIL') {
      console.log(`[${this.config.name}] ❌ 验收失败 - 审计未通过`);
      return false;
    }

    // 检查任务完成状态
    if (task.status !== TaskStatus.COMPLETED) {
      console.log(`[${this.config.name}] ❌ 验收失败 - 任务未完成`);
      return false;
    }

    // 检查结果有效性
    if (!result.success || !result.data) {
      console.log(`[${this.config.name}] ❌ 验收失败 - 结果无效`);
      return false;
    }

    console.log(`[${this.config.name}] ✅ 验收通过`);
    task.status = TaskStatus.APPROVED;
    
    return true;
  }

  /**
   * 注册 Worker
   */
  registerWorker(workerId: string, workerName: string): void {
    this.workers.set(workerId, workerName);
    console.log(`[${this.config.name}] 已注册 Worker: ${workerName}`);
  }

  /**
   * 存储任务结果
   */
  storeTaskResult(taskId: string, result: IExecutionResult): void {
    this.taskResults.set(taskId, result);
  }

  /**
   * 处理消息
   */
  private async handleMessage(message: any): Promise<void> {
    console.log(`[${this.config.name}] 收到消息:`, message);
    
    // 处理来自 Worker 的响应
    if (message.content?.result) {
      const { taskId, result } = message.content;
      this.storeTaskResult(taskId, result);
    }
  }

  /**
   * 估算复杂度
   */
  private estimateComplexity(description: string): 'LOW' | 'MEDIUM' | 'HIGH' {
    const words = description.split(/\s+/).length;
    
    if (words < 10) return 'LOW';
    if (words < 30) return 'MEDIUM';
    return 'HIGH';
  }

  /**
   * 估算时间（毫秒）
   */
  private estimateTime(description: string): number {
    const complexity = this.estimateComplexity(description);
    
    switch (complexity) {
      case 'LOW': return 5000;
      case 'MEDIUM': return 10000;
      case 'HIGH': return 20000;
    }
  }

  /**
   * 识别所需能力
   */
  private identifyRequiredCapabilities(task: ITask): string[] {
    const capabilities: string[] = [];
    const desc = task.description.toLowerCase();

    if (desc.includes('后端') || desc.includes('api')) {
      capabilities.push('backend_development');
    }
    if (desc.includes('数据库')) {
      capabilities.push('database_design');
    }
    if (desc.includes('测试')) {
      capabilities.push('testing');
    }

    return capabilities;
  }

  /**
   * 识别风险
   */
  private identifyRisks(task: ITask): string[] {
    const risks: string[] = [];
    const desc = task.description.toLowerCase();

    if (desc.includes('复杂') || desc.includes('large')) {
      risks.push('高复杂度可能导致延期');
    }
    if (desc.includes('性能')) {
      risks.push('性能要求可能需要额外优化');
    }

    return risks;
  }

  /**
   * 关闭
   */
  protected async onShutdown(): Promise<void> {
    console.log(`[${this.config.name}] 管理者正在关闭...`);
    this.workers.clear();
    this.taskResults.clear();
  }
}
