# 公司反向代理 - 配置指南

本指南专门针对**使用公司统一托管 API Key 的反向代理模式**。

---

## 📋 准备工作清单

在开始配置之前，请联系您的 IT 部门获取以下信息：

### ✅ 必需信息

- [ ] **反向代理地址**（Base URL）
  - 例如：`https://ai-proxy.company.com/v1`
  - 例如：`https://api.company.internal/openai/v1`

- [ ] **认证方式**
  - 选项 A：使用标准 API Key
  - 选项 B：使用公司内部 Token
  - 选项 C：两者都需要

- [ ] **支持的 AI 服务**
  - [ ] OpenAI (GPT-4 / GPT-3.5)
  - [ ] Claude (Anthropic)
  - [ ] 其他

### 📝 可选信息

- [ ] 自定义请求头（Custom Headers）
- [ ] VPN 要求
- [ ] 速率限制
- [ ] 使用文档链接

---

## 🚀 快速配置（3 步）

### 步骤 1：安装依赖

```bash
cd multi-agent-system
npm install
```

这会自动安装：
- `openai` - OpenAI SDK
- `@anthropic-ai/sdk` - Claude SDK
- `dotenv` - 环境变量管理

### 步骤 2：配置环境变量

**Windows:**
```bash
copy .env.example .env
notepad .env
```

**Linux/Mac:**
```bash
cp .env.example .env
nano .env
```

### 步骤 3：填写配置

编辑 `.env` 文件，填入您从 IT 部门获取的信息：

```env
# OpenAI 配置
OPENAI_API_KEY=从IT部门获取
OPENAI_BASE_URL=https://ai-proxy.company.com/v1
OPENAI_MODEL=gpt-4

# Claude 配置（如果支持）
ANTHROPIC_API_KEY=从IT部门获取
ANTHROPIC_BASE_URL=https://ai-proxy.company.com/anthropic
ANTHROPIC_MODEL=claude-3-5-sonnet-20241022

# 公司认证（如果需要）
COMPANY_TOKEN=从IT部门获取
```

---

## 🔧 配置示例

### 示例 1：只有 OpenAI，需要公司 Token

```env
OPENAI_API_KEY=your-api-key-here
OPENAI_BASE_URL=https://ai-gateway.company.com/openai/v1
OPENAI_MODEL=gpt-3.5-turbo
COMPANY_TOKEN=company-auth-token-xxx
```

### 示例 2：同时支持 OpenAI 和 Claude

```env
# OpenAI
OPENAI_API_KEY=your-openai-key
OPENAI_BASE_URL=https://api-proxy.company.com/openai/v1
OPENAI_MODEL=gpt-4

# Claude
ANTHROPIC_API_KEY=your-claude-key
ANTHROPIC_BASE_URL=https://api-proxy.company.com/claude
ANTHROPIC_MODEL=claude-3-5-sonnet-20241022

# 公司认证
COMPANY_TOKEN=company-token-123
```

### 示例 3：公司完全托管（无需个人 API Key）

```env
# 使用公司提供的统一认证
COMPANY_TOKEN=your-employee-token-xxx
OPENAI_BASE_URL=https://internal-ai.company.com/v1
OPENAI_MODEL=gpt-4

# 注意：OPENAI_API_KEY 可能不需要，公司会自动处理
```

---

## 🧪 测试连接

配置完成后，测试连接：

```bash
npm run cli
```

**期望输出：**

```
═══════════════════════════════════════════════════════
🚀 正在初始化多智能体协作系统...

📬 [系统] 创建消息队列...
   ✅ 消息队列已创建

📋 [系统] 创建任务调度器...
   ✅ 任务调度器已创建

🤖 [Claude Manager] 正在启动...
   角色: 管理者（需求分析、任务分配、质量审计）
   ✅ Claude Manager 已启动并就绪

🔧 [Codex Worker] 正在启动...
   角色: 执行者（代码生成、驱动开发）
[AIService] OpenAI 已初始化 (Base URL: https://ai-proxy.company.com/v1)
[AIService] Claude 已初始化 (Base URL: https://ai-proxy.company.com/anthropic)
   ✅ Codex Worker 已启动并就绪

🔗 [系统] 建立智能体协作连接...
   ✅ Claude Manager ↔ Codex Worker 连接已建立

═══════════════════════════════════════════════════════
✅ 多智能体系统初始化完成！
═══════════════════════════════════════════════════════
```

---

## ❌ 故障排查

### 问题 1：连接超时

**症状：**
```
[AIService] ❌ OpenAI 连接测试失败: timeout
```

**解决方案：**
1. 检查是否在公司网络内
2. 确认是否需要连接 VPN
3. 检查防火墙设置
4. 联系 IT 部门确认代理服务状态

### 问题 2：认证失败

**症状：**
```
[AIService] ❌ OpenAI 调用失败: 401 Unauthorized
```

**解决方案：**
1. 检查 `OPENAI_API_KEY` 是否正确
2. 检查 `COMPANY_TOKEN` 是否正确
3. 确认 API Key 是否已过期
4. 联系 IT 部门重新获取凭据

### 问题 3：Base URL 错误

**症状：**
```
[AIService] ❌ 调用失败: 404 Not Found
```

**解决方案：**
1. 检查 `OPENAI_BASE_URL` 是否正确
2. 确认末尾是否有 `/v1`
3. 询问 IT 部门正确的端点地址
4. 检查公司文档

### 问题 4：模型不支持

**症状：**
```
[AIService] ❌ GPT 调用失败: model not found
```

**解决方案：**
1. 询问 IT 部门支持哪些模型
2. 修改 `OPENAI_MODEL` 为支持的模型
   - 常见：`gpt-4`, `gpt-3.5-turbo`
3. 查看公司内部文档

---

## 🔒 安全注意事项

### ⚠️ 重要提醒

1. **不要提交 .env 文件到 Git**
   - `.env` 已在 `.gitignore` 中
   - 确保不要意外提交敏感信息

2. **API Key / Token 保密**
   - 不要分享给他人
   - 不要截图包含 Token 的内容
   - 定期更换凭据

3. **遵守公司政策**
   - 仅用于工作相关任务
   - 不要生成敏感内容
   - 遵守使用配额

4. **代码审查**
   - 生成的代码需要人工审查
   - 不要直接用于生产环境
   - 注意版权和许可证问题

---

## 📞 获取帮助

### 公司内部支持

1. **IT 服务台**
   - 配置问题
   - 认证问题
   - 网络问题

2. **内部文档**
   - 查看 Wiki/Confluence
   - AI 服务使用指南
   - 最佳实践

### 技术支持

如果遇到代码层面的问题：

1. 查看 `docs/ai-integration-guide.md`
2. 查看项目 README.md
3. 联系项目维护者

---

## 📊 使用监控

### 查看使用情况

**公司可能提供：**
- 使用量dashboard
- 成本报表
- 配额提醒

**建议：**
- 定期检查使用量
- 避免过度使用
- 合理安排任务

---

## 🎯 最佳实践

### 1. 选择合适的模型

| 任务类型 | 推荐模型 | 原因 |
|----------|----------|------|
| 简单代码生成 | GPT-3.5-turbo | 快速、便宜 |
| 复杂需求分析 | Claude 3.5 | 理解能力强 |
| 代码审计 | GPT-4 | 质量高 |
| 批量任务 | GPT-3.5-turbo | 成本效益好 |

### 2. 优化 Prompt

```typescript
// ❌ 不好：模糊的需求
"写一个函数"

// ✅ 好：明确的需求
"为 STM32F4 开发 GPIO 驱动，支持引脚初始化、读写操作，
使用 HAL 库，包含错误处理和详细注释"
```

### 3. 合理使用缓存

- 相似需求可以复用之前的代码
- 建立代码模板库
- 避免重复生成相同代码

---

## 🚦 下一步

配置完成后：

1. ✅ **测试基本功能**
   ```bash
   npm run cli
   # 选择任务类型 9（自由模式）
   # 输入简单需求测试
   ```

2. ✅ **生成实际代码**
   - 从简单任务开始
   - 逐步尝试复杂需求
   - 积累经验

3. ✅ **优化配置**
   - 根据使用情况调整模型
   - 优化 prompt
   - 提高代码质量

---

## 📚 相关文档

- [AI Integration Guide](./ai-integration-guide.md) - 完整集成方案
- [Quick Start](../QUICKSTART.md) - 快速入门
- [README](../README.md) - 项目概述

---

**祝您使用愉快！** 🎉

如有问题，请联系项目维护者或公司 IT 部门。
