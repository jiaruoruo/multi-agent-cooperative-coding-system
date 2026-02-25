import { 
  IAuditReport, 
  IAuditFinding, 
  ITask, 
  AuditResult,
  IExecutionResult 
} from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 审计引擎
 */
export class AuditEngine {
  private auditor: string;

  constructor(auditorId: string) {
    this.auditor = auditorId;
  }

  /**
   * 审计任务结果
   */
  async auditTaskResult(task: ITask, result: IExecutionResult): Promise<IAuditReport> {
    console.log(`[AuditEngine] 开始审计任务: ${task.id}`);

    const findings: IAuditFinding[] = [];
    let score = 100;

    // 1. 检查执行成功性
    if (!result.success) {
      findings.push({
        severity: 'HIGH',
        category: '执行失败',
        description: '任务执行失败',
        suggestion: result.error || '检查错误信息并重试'
      });
      score -= 50;
    }

    // 2. 检查结果完整性
    if (result.success && !result.data) {
      findings.push({
        severity: 'MEDIUM',
        category: '结果完整性',
        description: '任务成功但未返回数据',
        suggestion: '确保任务返回必要的结果数据'
      });
      score -= 20;
    }

    // 3. 代码质量检查（如果结果包含代码）
    if (result.data && typeof result.data === 'object' && result.data.code) {
      const codeFindings = this.auditCode(result.data.code);
      findings.push(...codeFindings);
      score -= codeFindings.length * 5;
    }

    // 4. 性能检查
    if (result.metadata?.executionTime) {
      const executionTime = result.metadata.executionTime;
      if (executionTime > 10000) { // 超过10秒
        findings.push({
          severity: 'LOW',
          category: '性能',
          description: `执行时间过长: ${executionTime}ms`,
          suggestion: '考虑优化执行逻辑'
        });
        score -= 10;
      }
    }

    // 确保分数不低于0
    score = Math.max(0, score);

    // 确定整体审计结果
    const auditResult = this.determineAuditResult(score, findings);

    const recommendations = this.generateRecommendations(findings);

    const report: IAuditReport = {
      id: uuidv4(),
      taskId: task.id,
      result: auditResult,
      score,
      findings,
      recommendations,
      auditor: this.auditor,
      timestamp: new Date()
    };

    console.log(`[AuditEngine] 审计完成: ${task.id} - 得分: ${score}`);
    return report;
  }

  /**
   * 审计代码
   */
  private auditCode(code: string): IAuditFinding[] {
    const findings: IAuditFinding[] = [];

    // 检查常见问题
    if (code.includes('eval(')) {
      findings.push({
        severity: 'CRITICAL',
        category: '安全',
        description: '使用了危险的 eval() 函数',
        suggestion: '避免使用 eval()，寻找更安全的替代方案'
      });
    }

    if (code.includes('console.log') && !code.includes('// DEBUG')) {
      findings.push({
        severity: 'LOW',
        category: '代码质量',
        description: '包含调试用的 console.log',
        suggestion: '生产代码中应移除或使用正式的日志系统'
      });
    }

    if (!code.includes('try') && code.length > 500) {
      findings.push({
        severity: 'MEDIUM',
        category: '错误处理',
        description: '大段代码缺少错误处理',
        suggestion: '添加适当的 try-catch 块'
      });
    }

    // 检查注释率
    const lines = code.split('\n');
    const commentLines = lines.filter(line => 
      line.trim().startsWith('//') || 
      line.trim().startsWith('/*') || 
      line.trim().startsWith('*')
    ).length;
    const commentRatio = commentLines / lines.length;

    if (commentRatio < 0.1 && lines.length > 50) {
      findings.push({
        severity: 'LOW',
        category: '文档',
        description: '注释不足',
        suggestion: '添加必要的注释以提高代码可读性'
      });
    }

    return findings;
  }

  /**
   * 确定审计结果
   */
  private determineAuditResult(score: number, findings: IAuditFinding[]): AuditResult {
    const hasCritical = findings.some(f => f.severity === 'CRITICAL');
    const hasHigh = findings.some(f => f.severity === 'HIGH');

    if (hasCritical || score < 50) {
      return AuditResult.FAIL;
    }

    if (hasHigh || score < 70) {
      return AuditResult.WARNING;
    }

    return AuditResult.PASS;
  }

  /**
   * 生成建议
   */
  private generateRecommendations(findings: IAuditFinding[]): string[] {
    const recommendations: string[] = [];

    const criticalCount = findings.filter(f => f.severity === 'CRITICAL').length;
    const highCount = findings.filter(f => f.severity === 'HIGH').length;

    if (criticalCount > 0) {
      recommendations.push(`发现 ${criticalCount} 个严重问题，需要立即修复`);
    }

    if (highCount > 0) {
      recommendations.push(`发现 ${highCount} 个高优先级问题，建议优先处理`);
    }

    if (findings.length === 0) {
      recommendations.push('代码质量良好，未发现明显问题');
    } else {
      recommendations.push('建议根据审计发现逐项改进');
    }

    return recommendations;
  }

  /**
   * 批量审计
   */
  async auditMultipleTasks(tasks: Array<{ task: ITask; result: IExecutionResult }>): Promise<IAuditReport[]> {
    const reports: IAuditReport[] = [];

    for (const { task, result } of tasks) {
      const report = await this.auditTaskResult(task, result);
      reports.push(report);
    }

    return reports;
  }
}
