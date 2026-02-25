import { ICommand, IMessage, CommandType } from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 通信协议类
 */
export class Protocol {
  /**
   * 创建命令
   */
  static createCommand(
    type: CommandType,
    from: string,
    to: string | undefined,
    payload: any
  ): ICommand {
    return {
      type,
      from,
      to,
      payload,
      timestamp: new Date()
    };
  }

  /**
   * 创建消息
   */
  static createMessage(
    from: string,
    to: string,
    content: any,
    command?: ICommand
  ): IMessage {
    return {
      id: uuidv4(),
      from,
      to,
      content,
      command,
      timestamp: new Date()
    };
  }

  /**
   * 解析命令字符串 (如 "/ask codex 后端任务...")
   */
  static parseCommandString(commandStr: string, from: string): ICommand | null {
    const trimmed = commandStr.trim();
    
    if (!trimmed.startsWith('/')) {
      return null;
    }

    const parts = trimmed.substring(1).split(/\s+/);
    const commandName = parts[0].toUpperCase();
    
    switch (commandName) {
      case 'ASK': {
        const to = parts[1];
        const payload = parts.slice(2).join(' ');
        return this.createCommand(CommandType.ASK, from, to, payload);
      }
      
      case 'PEND': {
        const to = parts[1];
        return this.createCommand(CommandType.PEND, from, to, {});
      }
      
      case 'STATUS': {
        const to = parts[1];
        return this.createCommand(CommandType.STATUS, from, to, {});
      }
      
      case 'AUDIT': {
        const payload = parts.slice(1).join(' ');
        return this.createCommand(CommandType.AUDIT, from, undefined, payload);
      }
      
      case 'APPROVE': {
        const taskId = parts[1];
        return this.createCommand(CommandType.APPROVE, from, undefined, { taskId });
      }
      
      case 'REJECT': {
        const taskId = parts[1];
        const reason = parts.slice(2).join(' ');
        return this.createCommand(CommandType.REJECT, from, undefined, { taskId, reason });
      }
      
      default:
        return null;
    }
  }

  /**
   * 验证消息格式
   */
  static validateMessage(message: IMessage): boolean {
    return !!(
      message.id &&
      message.from &&
      message.to &&
      message.timestamp
    );
  }

  /**
   * 验证命令格式
   */
  static validateCommand(command: ICommand): boolean {
    return !!(
      command.type &&
      command.from &&
      command.timestamp
    );
  }
}
