import { ITask, TaskStatus, TaskPriority } from '../types';
import { Task } from './Task';

/**
 * 任务调度器
 */
export class TaskScheduler {
  private taskQueue: ITask[] = [];
  private taskHistory: Map<string, ITask> = new Map();

  /**
   * 添加任务到队列
   */
  addTask(task: ITask): void {
    this.taskQueue.push(task);
    this.taskHistory.set(task.id, task);
    console.log(`[TaskScheduler] 任务已加入队列: ${task.id} - ${task.description}`);
    
    // 按优先级排序
    this.sortQueue();
  }

  /**
   * 获取下一个待执行任务
   */
  getNextTask(filterStatus: TaskStatus = TaskStatus.PENDING): ITask | null {
    const task = this.taskQueue.find(t => t.status === filterStatus);
    return task || null;
  }

  /**
   * 获取特定智能体的任务
   */
  getTasksForAgent(agentId: string, status?: TaskStatus): ITask[] {
    return this.taskQueue.filter(task => {
      const matchAgent = task.assignedTo === agentId;
      const matchStatus = status ? task.status === status : true;
      return matchAgent && matchStatus;
    });
  }

  /**
   * 按优先级排序任务队列
   */
  private sortQueue(): void {
    const priorityWeight: Record<TaskPriority, number> = {
      [TaskPriority.CRITICAL]: 4,
      [TaskPriority.HIGH]: 3,
      [TaskPriority.MEDIUM]: 2,
      [TaskPriority.LOW]: 1
    };

    this.taskQueue.sort((a, b) => {
      const weightDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
      if (weightDiff !== 0) return weightDiff;
      
      // 优先级相同时，按创建时间排序
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
  }

  /**
   * 更新任务状态
   */
  updateTaskStatus(taskId: string, status: TaskStatus): void {
    const task = this.taskHistory.get(taskId);
    if (task) {
      task.status = status;
      task.updatedAt = new Date();
      
      if (status === TaskStatus.COMPLETED || status === TaskStatus.FAILED) {
        task.completedAt = new Date();
      }
      
      console.log(`[TaskScheduler] 任务状态更新: ${taskId} -> ${status}`);
    }
  }

  /**
   * 获取任务
   */
  getTask(taskId: string): ITask | undefined {
    return this.taskHistory.get(taskId);
  }

  /**
   * 获取所有任务
   */
  getAllTasks(): ITask[] {
    return Array.from(this.taskHistory.values());
  }

  /**
   * 获取待处理任务数
   */
  getPendingTaskCount(): number {
    return this.taskQueue.filter(t => t.status === TaskStatus.PENDING).length;
  }

  /**
   * 获取进行中任务数
   */
  getInProgressTaskCount(): number {
    return this.taskQueue.filter(t => t.status === TaskStatus.IN_PROGRESS).length;
  }

  /**
   * 获取已完成任务数
   */
  getCompletedTaskCount(): number {
    return Array.from(this.taskHistory.values())
      .filter(t => t.status === TaskStatus.COMPLETED).length;
  }

  /**
   * 清空队列
   */
  clear(): void {
    this.taskQueue = [];
    this.taskHistory.clear();
    console.log('[TaskScheduler] 队列已清空');
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    return {
      total: this.taskHistory.size,
      pending: this.getPendingTaskCount(),
      inProgress: this.getInProgressTaskCount(),
      completed: this.getCompletedTaskCount(),
      failed: Array.from(this.taskHistory.values())
        .filter(t => t.status === TaskStatus.FAILED).length
    };
  }
}
