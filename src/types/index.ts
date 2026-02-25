/**
 * 任务状态枚举
 */
export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  AUDITING = 'AUDITING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

/**
 * 智能体类型枚举
 */
export enum AgentType {
  MANAGER = 'MANAGER',
  WORKER = 'WORKER'
}

/**
 * 智能体角色枚举
 */
export enum AgentRole {
  CLAUDE = 'CLAUDE',
  CODEX = 'CODEX'
}

/**
 * 命令类型枚举
 */
export enum CommandType {
  ASK = 'ASK',
  PEND = 'PEND',
  STATUS = 'STATUS',
  AUDIT = 'AUDIT',
  APPROVE = 'APPROVE',
  REJECT = 'REJECT'
}

/**
 * 任务类型枚举
 */
export enum TaskType {
  CODE_GENERATION = 'CODE_GENERATION',
  BACKEND_DEVELOPMENT = 'BACKEND_DEVELOPMENT',
  API_DESIGN = 'API_DESIGN',
  DATABASE_DESIGN = 'DATABASE_DESIGN',
  TEST_GENERATION = 'TEST_GENERATION',
  CODE_REVIEW = 'CODE_REVIEW',
  REFACTORING = 'REFACTORING',
  
  // 嵌入式开发相关任务类型
  EMBEDDED_DRIVER = 'EMBEDDED_DRIVER',           // 驱动开发
  EMBEDDED_HAL = 'EMBEDDED_HAL',                 // 硬件抽象层
  EMBEDDED_FIRMWARE = 'EMBEDDED_FIRMWARE',       // 固件开发
  EMBEDDED_RTOS = 'EMBEDDED_RTOS',               // RTOS任务开发
  EMBEDDED_BOOTLOADER = 'EMBEDDED_BOOTLOADER',   // Bootloader开发
  EMBEDDED_PROTOCOL = 'EMBEDDED_PROTOCOL',       // 通信协议实现
  EMBEDDED_PERIPHERAL = 'EMBEDDED_PERIPHERAL',   // 外设控制
  EMBEDDED_OPTIMIZATION = 'EMBEDDED_OPTIMIZATION' // 性能优化
}

/**
 * 任务优先级枚举
 */
export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

/**
 * 审计结果枚举
 */
export enum AuditResult {
  PASS = 'PASS',
  FAIL = 'FAIL',
  WARNING = 'WARNING'
}

/**
 * 任务接口
 */
export interface ITask {
  id: string;
  type: TaskType;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignedTo?: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  result?: any;
  metadata?: Record<string, any>;
}

/**
 * 智能体配置接口
 */
export interface IAgentConfig {
  id: string;
  name: string;
  role: AgentRole;
  type: AgentType;
  capabilities: string[];
  maxConcurrentTasks?: number;
}

/**
 * 命令接口
 */
export interface ICommand {
  type: CommandType;
  from: string;
  to?: string;
  payload: any;
  timestamp: Date;
}

/**
 * 消息接口
 */
export interface IMessage {
  id: string;
  from: string;
  to: string;
  content: any;
  command?: ICommand;
  timestamp: Date;
}

/**
 * 审计报告接口
 */
export interface IAuditReport {
  id: string;
  taskId: string;
  result: AuditResult;
  score: number;
  findings: IAuditFinding[];
  recommendations: string[];
  auditor: string;
  timestamp: Date;
}

/**
 * 审计发现接口
 */
export interface IAuditFinding {
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: string;
  description: string;
  location?: string;
  suggestion?: string;
}

/**
 * 执行结果接口
 */
export interface IExecutionResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}

/**
 * 工作流上下文接口
 */
export interface IWorkflowContext {
  workflowId: string;
  tasks: ITask[];
  currentStep: number;
  totalSteps: number;
  metadata?: Record<string, any>;
}
