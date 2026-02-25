import { ITask, IExecutionResult, IAgentConfig } from '../../types';

/**
 * 智能体接口
 */
export interface IAgent {
  /** 智能体配置 */
  config: IAgentConfig;

  /** 初始化智能体 */
  initialize(): Promise<void>;

  /** 执行任务 */
  executeTask(task: ITask): Promise<IExecutionResult>;

  /** 获取当前状态 */
  getStatus(): AgentStatus;

  /** 停止智能体 */
  shutdown(): Promise<void>;
}

/**
 * 智能体状态接口
 */
export interface AgentStatus {
  id: string;
  name: string;
  isActive: boolean;
  currentTasks: number;
  completedTasks: number;
  failedTasks: number;
  uptime: number;
  lastActivity?: Date;
}
