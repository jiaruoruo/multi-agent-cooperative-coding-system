import { v4 as uuidv4 } from 'uuid';
import { ITask, TaskType, TaskPriority, TaskStatus } from '../types';

/**
 * 任务类
 */
export class Task implements ITask {
  public id: string;
  public type: TaskType;
  public description: string;
  public priority: TaskPriority;
  public status: TaskStatus;
  public assignedTo?: string;
  public createdAt: Date;
  public updatedAt: Date;
  public completedAt?: Date;
  public result?: any;
  public metadata?: Record<string, any>;

  constructor(
    type: TaskType,
    description: string,
    priority: TaskPriority = TaskPriority.MEDIUM,
    metadata?: Record<string, any>
  ) {
    this.id = uuidv4();
    this.type = type;
    this.description = description;
    this.priority = priority;
    this.status = TaskStatus.PENDING;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.metadata = metadata;
  }

  /**
   * 更新任务状态
   */
  updateStatus(status: TaskStatus): void {
    this.status = status;
    this.updatedAt = new Date();
    
    if (status === TaskStatus.COMPLETED || status === TaskStatus.FAILED) {
      this.completedAt = new Date();
    }
  }

  /**
   * 分配任务给智能体
   */
  assignTo(agentId: string): void {
    this.assignedTo = agentId;
    this.status = TaskStatus.IN_PROGRESS;
    this.updatedAt = new Date();
  }

  /**
   * 设置任务结果
   */
  setResult(result: any): void {
    this.result = result;
    this.updatedAt = new Date();
  }

  /**
   * 转换为简单对象
   */
  toObject(): ITask {
    return {
      id: this.id,
      type: this.type,
      description: this.description,
      priority: this.priority,
      status: this.status,
      assignedTo: this.assignedTo,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      completedAt: this.completedAt,
      result: this.result,
      metadata: this.metadata
    };
  }
}
