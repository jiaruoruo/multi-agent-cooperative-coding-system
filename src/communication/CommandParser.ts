import { ICommand, CommandType, ITask, TaskType, TaskPriority } from '../types';
import { Protocol } from './Protocol';
import { Task } from '../tasks/Task';

/**
 * 命令解析器
 */
export class CommandParser {
  /**
   * 解析 /ask 命令，创建任务
   */
  static parseAskCommand(command: ICommand): ITask | null {
    if (command.type !== CommandType.ASK) {
      return null;
    }

    const description = command.payload;
    
    if (typeof description !== 'string' || !description.trim()) {
      console.error('[CommandParser] /ask 命令缺少任务描述');
      return null;
    }

    // 简单解析任务类型（可以根据关键词推断）
    const taskType = this.inferTaskType(description);
    const priority = this.inferPriority(description);

    return new Task(taskType, description, priority, {
      createdBy: command.from,
      assignedTo: command.to
    });
  }

  /**
   * 从描述中推断任务类型
   */
  private static inferTaskType(description: string): TaskType {
    const lowerDesc = description.toLowerCase();

    if (lowerDesc.includes('后端') || lowerDesc.includes('backend') || lowerDesc.includes('api')) {
      return TaskType.BACKEND_DEVELOPMENT;
    }
    
    if (lowerDesc.includes('测试') || lowerDesc.includes('test')) {
      return TaskType.TEST_GENERATION;
    }
    
    if (lowerDesc.includes('数据库') || lowerDesc.includes('database')) {
      return TaskType.DATABASE_DESIGN;
    }
    
    if (lowerDesc.includes('重构') || lowerDesc.includes('refactor')) {
      return TaskType.REFACTORING;
    }
    
    if (lowerDesc.includes('审查') || lowerDesc.includes('review')) {
      return TaskType.CODE_REVIEW;
    }

    // 默认为代码生成
    return TaskType.CODE_GENERATION;
  }

  /**
   * 从描述中推断优先级
   */
  private static inferPriority(description: string): TaskPriority {
    const lowerDesc = description.toLowerCase();

    if (lowerDesc.includes('紧急') || lowerDesc.includes('critical') || lowerDesc.includes('urgent')) {
      return TaskPriority.CRITICAL;
    }
    
    if (lowerDesc.includes('重要') || lowerDesc.includes('high') || lowerDesc.includes('important')) {
      return TaskPriority.HIGH;
    }
    
    if (lowerDesc.includes('低优先级') || lowerDesc.includes('low')) {
      return TaskPriority.LOW;
    }

    return TaskPriority.MEDIUM;
  }

  /**
   * 格式化命令输出
   */
  static formatCommand(command: ICommand): string {
    switch (command.type) {
      case CommandType.ASK:
        return `/ask ${command.to} ${command.payload}`;
      
      case CommandType.PEND:
        return `/pend ${command.to}`;
      
      case CommandType.STATUS:
        return `/status ${command.to}`;
      
      case CommandType.AUDIT:
        return `/audit ${command.payload}`;
      
      case CommandType.APPROVE:
        return `/approve ${command.payload.taskId}`;
      
      case CommandType.REJECT:
        return `/reject ${command.payload.taskId} ${command.payload.reason}`;
      
      default:
        return `[Unknown Command: ${command.type}]`;
    }
  }
}
