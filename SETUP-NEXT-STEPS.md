# 🎯 下一步操作指南 - 公司反向代理模式

恭喜！系统已经为公司反向代理模式做好准备。按照以下步骤完成配置。

---

## ✅ 已完成的工作

1. ✅ 创建了支持反向代理的 `AIService`
2. ✅ 更新了 `package.json` 添加 AI SDK 依赖
3. ✅ 创建了 `.env.example` 环境配置模板
4. ✅ 创建了详细的配置文档

---

## 🚀 立即开始（4 步）

### 步骤 1：安装依赖包

**Windows CMD:**
```bash
cd C:\Users\jiaruo\Desktop\multi-agent-system
npm install
```

**PowerShell:**
```powershell
cd C:\Users\jiaruo\Desktop\multi-agent-system
npm install
```

这会安装：
- `openai` - OpenAI SDK
- `@anthropic-ai/sdk` - Claude SDK  
- `dotenv` - 环境变量管理

**预计时间：** 2-3 分钟

---

### 步骤 2：配置环境变量

**复制配置模板：**
```bash
copy .env.example .env
```

**编辑 .env 文件：**
```bash
notepad .env
```

**填入公司信息（从 IT 部门获取）：**

```env
# ========== 重要！请填写这些配置 ==========

# OpenAI 反向代理地址（向 IT 部门确认）
OPENAI_BASE_URL=https://ai-proxy.company.com/v1

# API Key（向 IT 部门获取）
OPENAI_API_KEY=sk-xxx...

# 模型（向 IT 部门确认支持哪些）
OPENAI_MODEL=gpt-4

# 公司认证 Token（如果需要）
COMPANY_TOKEN=your-company-token

# ========== 可选：Claude 配置 ==========
# ANTHROPIC_BASE_URL=https://ai-proxy.company.com/anthropic
# ANTHROPIC_API_KEY=sk-ant-xxx...
# ANTHROPIC_MODEL=claude-3-5-sonnet-20241022
```

---

### 步骤 3：测试连接

```bash
npm run cli
```

**期望看到：**
```
🤖 [Claude Manager] 正在启动...
   ✅ Claude Manager 已启动并就绪

🔧 [Codex Worker] 正在启动...
[AIService] OpenAI 已初始化 (Base URL: https://ai-proxy.company.com/v1)
   ✅ Codex Worker 已启动并就绪

✅ 多智能体系统初始化完成！
```

---

### 步骤 4：生成第一个代码

在 CLI 菜单中：

```
请选择任务类型 (0-9): 9

请输入您的需求描述: 创建一个简单的 Python 函数，计算两个数的和
```

**系统会：**
1. Claude Manager 分析需求
2. Codex Worker 调用真实 AI API 生成代码
3. Claude Manager 审计代码质量
4. 自动保存到 `generated_code/` 目录

---

## 📋 如果遇到问题

### 问题 1：npm install 失败

**解决：**
```bash
# 清理缓存后重试
npm cache clean --force
npm install
```

### 问题 2：找不到 IT 部门信息

**需要向 IT 部门确认：**
- ✅ 反向代理地址（Base URL）
- ✅ API Key 或 公司 Token
- ✅ 支持的模型列表
- ✅ 是否需要 VPN

**参考文档：**
- 查看 `docs/company-proxy-setup.md`
- 里面有详细的问题排查指南

### 问题 3：连接测试失败

**检查清单：**
- [ ] 是否在公司网络内？
- [ ] 是否已连接 VPN？
- [ ] Base URL 是否正确？
- [ ] API Key 是否正确？
- [ ] 公司 Token 是否正确？

**查看详细日志：**
系统会显示具体的错误信息，可以根据提示排查。

---

## 📚 详细文档

已为您准备了完整的文档：

1. **`docs/company-proxy-setup.md`**  
   → 公司反向代理详细配置指南

2. **`docs/ai-integration-guide.md`**  
   → AI API 集成完整方案

3. **`.env.example`**  
   → 环境变量配置模板

4. **`QUICKSTART.md`**  
   → 快速开始指南

---

## 🎯 成功标志

当您看到以下内容时，说明配置成功：

```
✅ Claude Manager 已启动并就绪
✅ Codex Worker 已启动并就绪
[AIService] OpenAI 已初始化 (Base URL: https://...)
✅ Claude Manager ↔ Codex Worker 连接已建立
✅ 多智能体系统初始化完成！
```

然后输入任何需求，系统会：
- 真正理解您的需求 ✅
- 生成准确的代码 ✅
- 进行质量审计 ✅
- 自动保存文件 ✅

不再"驴唇不对马嘴"！🎉

---

## ⚠️ 重要提醒

### 安全性
- 不要提交 `.env` 文件到 Git
- 不要分享您的 API Key / Token
- 遵守公司使用政策

### 成本
- 每次代码生成约 $0.002 - $0.063
- 如果使用公司反向代理，通常由公司统一结算
- 合理使用，避免浪费

### 代码质量
- AI 生成的代码需要人工审查
- 不要直接用于生产环境
- 作为辅助工具，不是替代品

---

## 🚦 现在开始

**立即执行：**

```bash
# 1. 安装依赖
npm install

# 2. 配置环境（填入公司信息）
copy .env.example .env
notepad .env

# 3. 测试运行
npm run cli

# 4. 选择任务类型 9（自由模式）
# 5. 输入您的需求
# 6. 等待 AI 生成代码
```

---

## 💡 温馨提示

- 📖 遇到问题先查文档：`docs/company-proxy-setup.md`
- 📞 配置问题联系 IT 部门
- 🎯 从简单需求开始，逐步熟悉系统
- ✨ 需求描述越详细，代码质量越高

---

**祝您使用愉快！** 🎉

有任何问题，随时查看文档或寻求帮助。
