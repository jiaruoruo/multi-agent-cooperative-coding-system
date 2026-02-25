import { IMessage } from '../types';

/**
 * 消息队列类
 */
export class MessageQueue {
  private queues: Map<string, IMessage[]> = new Map();
  private handlers: Map<string, (message: IMessage) => Promise<void>> = new Map();

  /**
   * 注册消息处理器
   */
  registerHandler(agentId: string, handler: (message: IMessage) => Promise<void>): void {
    this.handlers.set(agentId, handler);
    console.log(`[MessageQueue] 已注册处理器: ${agentId}`);
  }

  /**
   * 发送消息
   */
  async send(message: IMessage): Promise<void> {
    const { to } = message;
    
    // 将消息添加到目标智能体的队列
    if (!this.queues.has(to)) {
      this.queues.set(to, []);
    }
    
    this.queues.get(to)!.push(message);
    console.log(`[MessageQueue] 消息已发送: ${message.from} -> ${message.to}`);

    // 如果有注册的处理器，立即处理消息
    const handler = this.handlers.get(to);
    if (handler) {
      await this.processMessage(to);
    }
  }

  /**
   * 处理消息
   */
  private async processMessage(agentId: string): Promise<void> {
    const queue = this.queues.get(agentId);
    const handler = this.handlers.get(agentId);

    if (!queue || queue.length === 0 || !handler) {
      return;
    }

    const message = queue.shift()!;
    
    try {
      await handler(message);
    } catch (error) {
      console.error(`[MessageQueue] 处理消息失败: ${agentId}`, error);
      // 可以选择将消息重新放回队列或记录到错误队列
    }
  }

  /**
   * 获取待处理消息数量
   */
  getPendingCount(agentId: string): number {
    const queue = this.queues.get(agentId);
    return queue ? queue.length : 0;
  }

  /**
   * 清空特定智能体的队列
   */
  clear(agentId: string): void {
    this.queues.delete(agentId);
    console.log(`[MessageQueue] 已清空队列: ${agentId}`);
  }

  /**
   * 清空所有队列
   */
  clearAll(): void {
    this.queues.clear();
    console.log('[MessageQueue] 已清空所有队列');
  }

  /**
   * 获取所有队列统计
   */
  getStatistics() {
    const stats: Record<string, number> = {};
    
    for (const [agentId, queue] of this.queues.entries()) {
      stats[agentId] = queue.length;
    }
    
    return stats;
  }
}
