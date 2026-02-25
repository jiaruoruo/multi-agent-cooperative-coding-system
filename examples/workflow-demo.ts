/**
 * 完整工作流演示
 * 展示 Claude Manager 和 Codex Worker 的协作过程
 */

import { 
  ClaudeManager, 
  CodexWorker,
  MessageQueue,
  TaskScheduler,
  AgentRole,
  AgentType,
  TaskType,
  TaskPriority
} from '../src';
import { Task } from '../src/tasks/Task';

async function main() {
  console.log('='.repeat(60));
  console.log('Claude-Codex 多智能体协作系统 - 完整工作流演示');
  console.log('='.repeat(60));
  console.log();

  // 1. 创建消息队列和任务调度器
  const messageQueue = new MessageQueue();
  const taskScheduler = new TaskScheduler();

  // 2. 创建 Claude 管理者
  const claudeManager = new ClaudeManager(
    {
      id: 'claude-manager-001',
      name: 'Claude Manager',
      role: AgentRole.CLAUDE,
      type: AgentType.MANAGER,
      capabilities: [
        'requirement_analysis',
        'task_planning',
        'task_distribution',
        'result_auditing',
        'quality_assurance'
      ],
      maxConcurrentTasks: 10
    },
    messageQueue,
    taskScheduler
  );

  // 3. 创建 Codex Worker
  const codexWorker = new CodexWorker(
    {
      id: 'codex-worker-001',
      name: 'Codex Worker',
      role: AgentRole.CODEX,
      type: AgentType.WORKER,
      capabilities: [
        'code_generation',
        'backend_development',
        'api_design',
        'database_design',
        'test_generation'
      ],
      maxConcurrentTasks: 5
    },
    messageQueue
  );

  // 4. 初始化智能体
  console.log('📋 步骤 1: 初始化智能体\n');
  await claudeManager.initialize();
  await codexWorker.initialize();
  
  // 注册 Worker 到 Manager
  claudeManager.registerWorker(codexWorker.config.id, codexWorker.config.name);
  codexWorker.setManager(claudeManager.config.id);
  
  console.log();

  // 5. 用户提交需求
  console.log('📋 步骤 2: 用户提交需求\n');
  const userRequirement = '创建一个用户管理的 RESTful API 后端服务，包含用户的 CRUD 操作';
  console.log(`用户需求: ${userRequirement}`);
  console.log();

  // 6. Claude 分析需求并制定计划
  console.log('📋 步骤 3: Claude 分析需求，制定计划\n');
  const requirementTask = new Task(
    TaskType.BACKEND_DEVELOPMENT,
    userRequirement,
    TaskPriority.HIGH
  );
  
  const analysisResult = await claudeManager.executeTask(requirementTask);
  console.log('需求分析结果:');
  console.log(JSON.stringify(analysisResult.data, null, 2));
  console.log();

  // 7. Claude 使用 /ask 命令分配任务给 Codex
  console.log('📋 步骤 4: Claude 使用 /ask 命令分配任务\n');
  const task = await claudeManager.askWorker(
    codexWorker.config.name,
    '实现用户管理 RESTful API，包含 GET /api/users, POST /api/users, PUT /api/users/:id, DELETE /api/users/:id'
  );
  
  console.log(`✓ 任务已分配: ${task.id}`);
  console.log();

  // 8. Codex 执行任务
  console.log('📋 步骤 5: Codex Worker 执行任务\n');
  const executionResult = await codexWorker.executeTask(task);
  
  // 存储结果供 Manager 回收
  claudeManager.storeTaskResult(task.id, executionResult);
  
  console.log('✓ 任务执行完成');
  console.log();

  // 9. Claude 使用 /pend 命令回收结果
  console.log('📋 步骤 6: Claude 使用 /pend 命令回收结果\n');
  const result = await claudeManager.pendWorker(codexWorker.config.name, task.id);
  
  if (result) {
    console.log('✓ 结果已回收');
    console.log('生成的代码:');
    console.log(result.data?.code?.substring(0, 500) + '...');
    console.log();
  }

  // 10. Claude 进行交叉审计
  console.log('📋 步骤 7: Claude 进行交叉审计\n');
  const auditReport = await claudeManager.auditResult(task, executionResult);
  
  console.log('审计报告:');
  console.log(`- 审计结果: ${auditReport.result}`);
  console.log(`- 质量得分: ${auditReport.score}/100`);
  console.log(`- 发现问题: ${auditReport.findings.length} 个`);
  
  if (auditReport.findings.length > 0) {
    console.log('\n问题详情:');
    auditReport.findings.forEach((finding: any, index: number) => {
      console.log(`  ${index + 1}. [${finding.severity}] ${finding.description}`);
      if (finding.suggestion) {
        console.log(`     建议: ${finding.suggestion}`);
      }
    });
  }
  
  console.log('\n建议:');
  auditReport.recommendations.forEach((rec: string, index: number) => {
    console.log(`  ${index + 1}. ${rec}`);
  });
  console.log();

  // 11. Claude 最终验收
  console.log('📋 步骤 8: Claude 最终验收\n');
  const accepted = await claudeManager.finalAcceptance(task, executionResult, auditReport);
  
  if (accepted) {
    console.log('🎉 验收通过！任务完成！');
  } else {
    console.log('❌ 验收失败，需要返工');
  }
  console.log();

  // 12. 显示统计信息
  console.log('📊 系统统计信息\n');
  
  console.log('Claude Manager 状态:');
  const claudeStatus = claudeManager.getStatus();
  console.log(`  - 当前任务: ${claudeStatus.currentTasks}`);
  console.log(`  - 已完成: ${claudeStatus.completedTasks}`);
  console.log(`  - 失败: ${claudeStatus.failedTasks}`);
  console.log(`  - 运行时间: ${claudeStatus.uptime}秒`);
  console.log();

  console.log('Codex Worker 状态:');
  const codexStatus = codexWorker.getStatus();
  console.log(`  - 当前任务: ${codexStatus.currentTasks}`);
  console.log(`  - 已完成: ${codexStatus.completedTasks}`);
  console.log(`  - 失败: ${codexStatus.failedTasks}`);
  console.log(`  - 运行时间: ${codexStatus.uptime}秒`);
  console.log();

  console.log('任务调度器统计:');
  const taskStats = taskScheduler.getStatistics();
  console.log(`  - 总任务数: ${taskStats.total}`);
  console.log(`  - 待处理: ${taskStats.pending}`);
  console.log(`  - 进行中: ${taskStats.inProgress}`);
  console.log(`  - 已完成: ${taskStats.completed}`);
  console.log(`  - 失败: ${taskStats.failed}`);
  console.log();

  // 13. 关闭智能体
  console.log('📋 步骤 9: 关闭系统\n');
  await codexWorker.shutdown();
  await claudeManager.shutdown();
  
  console.log('='.repeat(60));
  console.log('演示完成！');
  console.log('='.repeat(60));
}

// 运行演示
main().catch(error => {
  console.error('演示过程中发生错误:', error);
  process.exit(1);
});
