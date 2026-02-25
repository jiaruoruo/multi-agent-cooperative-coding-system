import { IAgent, AgentStatus } from './IAgent';
import { ITask, IExecutionResult, IAgentConfig, TaskStatus } from '../../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 智能体抽象基类
 */
export abstract class Agent implements IAgent {
  public config: IAgentConfig;
  protected isInitialized: boolean = false;
  protected startTime: Date;
  protected currentTasks: Map<string, ITask> = new Map();
  protected completedTaskCount: number = 0;
  protected failedTaskCount: number = 0;
  protected lastActivity?: Date;

  constructor(config: IAgentConfig) {
    this.config = config;
    this.startTime = new Date();
  }

  /**
   * 初始化智能体
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log(`[${this.config.name}] 已经初始化`);
      return;
    }

    console.log(`[${this.config.name}] 正在初始化...`);
    await this.onInitialize();
    this.isInitialized = true;
    console.log(`[${this.config.name}] 初始化完成`);
  }

  /**
   * 执行任务
   */
  async executeTask(task: ITask): Promise<IExecutionResult> {
    if (!this.isInitialized) {
      throw new Error(`智能体 ${this.config.name} 未初始化`);
    }

    // 检查并发任务数限制
    const maxConcurrent = this.config.maxConcurrentTasks || 5;
    if (this.currentTasks.size >= maxConcurrent) {
      return {
        success: false,
        error: `已达到最大并发任务数 (${maxConcurrent})`,
        timestamp: new Date()
      };
    }

    console.log(`[${this.config.name}] 开始执行任务: ${task.id}`);
    this.currentTasks.set(task.id, task);
    this.lastActivity = new Date();

    try {
      task.status = TaskStatus.IN_PROGRESS;
      task.assignedTo = this.config.id;
      task.updatedAt = new Date();

      const result = await this.onExecuteTask(task);

      if (result.success) {
        task.status = TaskStatus.COMPLETED;
        task.completedAt = new Date();
        task.result = result.data;
        this.completedTaskCount++;
        console.log(`[${this.config.name}] 任务完成: ${task.id}`);
      } else {
        task.status = TaskStatus.FAILED;
        this.failedTaskCount++;
        console.error(`[${this.config.name}] 任务失败: ${task.id}`, result.error);
      }

      this.currentTasks.delete(task.id);
      return result;
    } catch (error) {
      task.status = TaskStatus.FAILED;
      this.failedTaskCount++;
      this.currentTasks.delete(task.id);
      
      console.error(`[${this.config.name}] 任务执行异常: ${task.id}`, error);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date()
      };
    }
  }

  /**
   * 获取智能体状态
   */
  getStatus(): AgentStatus {
    const now = new Date();
    const uptime = now.getTime() - this.startTime.getTime();

    return {
      id: this.config.id,
      name: this.config.name,
      isActive: this.isInitialized,
      currentTasks: this.currentTasks.size,
      completedTasks: this.completedTaskCount,
      failedTasks: this.failedTaskCount,
      uptime: Math.floor(uptime / 1000), // 秒
      lastActivity: this.lastActivity
    };
  }

  /**
   * 停止智能体
   */
  async shutdown(): Promise<void> {
    console.log(`[${this.config.name}] 正在关闭...`);
    
    // 等待当前任务完成
    if (this.currentTasks.size > 0) {
      console.log(`[${this.config.name}] 等待 ${this.currentTasks.size} 个任务完成...`);
      // 在实际应用中，这里应该有超时机制
    }

    await this.onShutdown();
    this.isInitialized = false;
    console.log(`[${this.config.name}] 已关闭`);
  }

  /**
   * 子类实现：初始化逻辑
   */
  protected abstract onInitialize(): Promise<void>;

  /**
   * 子类实现：任务执行逻辑
   */
  protected abstract onExecuteTask(task: ITask): Promise<IExecutionResult>;

  /**
   * 子类实现：关闭逻辑
   */
  protected abstract onShutdown(): Promise<void>;
}
