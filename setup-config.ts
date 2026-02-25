de #!/usr/bin/env node
/**
 * 交互式配置工具
 * 帮助用户配置 AI API 环境变量
 */

import * as readline from 'readline';
import * as fs from 'fs';
import * as path from 'path';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// 询问用户输入
function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer.trim());
    });
  });
}

// 配置数据
interface Config {
  openaiApiKey?: string;
  openaiBaseURL?: string;
  openaiModel?: string;
  anthropicApiKey?: string;
  anthropicBaseURL?: string;
  anthropicModel?: string;
  companyToken?: string;
}

async function main() {
  console.log('═'.repeat(70));
  console.log('  🔧 AI API 配置向导 - 公司反向代理模式');
  console.log('═'.repeat(70));
  console.log();
  console.log('本向导将帮助您配置 AI API 环境变量。');
  console.log('如果不确定某项配置，请咨询您的 IT 部门。');
  console.log();
  console.log('提示：直接按 Enter 跳过可选项');
  console.log();

  const config: Config = {};

  // ========== 选择配置模式 ==========
  console.log('─'.repeat(70));
  console.log('步骤 1: 选择配置模式');
  console.log('─'.repeat(70));
  console.log();
  console.log('1. 只配置 OpenAI（推荐入门）');
  console.log('2. 只配置 Claude（推荐高级用户）');
  console.log('3. 同时配置 OpenAI 和 Claude（推荐生产环境）');
  console.log();

  const mode = await question('请选择配置模式 (1-3): ');
  console.log();

  // ========== OpenAI 配置 ==========
  if (mode === '1' || mode === '3') {
    console.log('─'.repeat(70));
    console.log('步骤 2: 配置 OpenAI');
    console.log('─'.repeat(70));
    console.log();

    // Base URL
    console.log('📍 反向代理地址（Base URL）');
    console.log('   示例：https://ai-proxy.company.com/v1');
    console.log('   示例：https://api.openai.com/v1（直连官方）');
    const baseURL = await question('   请输入 Base URL: ');
    if (baseURL) {
      config.openaiBaseURL = baseURL;
    }
    console.log();

    // API Key
    console.log('🔑 API Key');
    console.log('   从 IT 部门获取，或自行申请：https://platform.openai.com/api-keys');
    const apiKey = await question('   请输入 API Key: ');
    if (apiKey) {
      config.openaiApiKey = apiKey;
    }
    console.log();

    // Model
    console.log('🤖 模型选择');
    console.log('   1. gpt-5.2（最新，最强大）');
    console.log('   2. gpt-5.1（高性能）');
    console.log('   3. gpt-4（成熟稳定）');
    console.log('   4. gpt-3.5-turbo（快速便宜）');
    const modelChoice = await question('   选择模型 (1-4，默认1): ');
    const modelMap: Record<string, string> = {
      '1': 'gpt-5.2',
      '2': 'gpt-5.1',
      '3': 'gpt-4',
      '4': 'gpt-3.5-turbo'
    };
    config.openaiModel = modelMap[modelChoice] || 'gpt-5.2';
    console.log(`   ✅ 已选择: ${config.openaiModel}`);
    console.log();
  }

  // ========== Claude 配置 ==========
  if (mode === '2' || mode === '3') {
    console.log('─'.repeat(70));
    console.log('步骤 3: 配置 Claude');
    console.log('─'.repeat(70));
    console.log();

    // Base URL
    console.log('📍 反向代理地址（Base URL）');
    console.log('   示例：https://ai-proxy.company.com/anthropic');
    console.log('   留空使用官方默认地址');
    const baseURL = await question('   请输入 Base URL（可选）: ');
    if (baseURL) {
      config.anthropicBaseURL = baseURL;
    }
    console.log();

    // API Key
    console.log('🔑 API Key');
    console.log('   从 IT 部门获取，或自行申请：https://console.anthropic.com/');
    const apiKey = await question('   请输入 API Key: ');
    if (apiKey) {
      config.anthropicApiKey = apiKey;
    }
    console.log();

    // Model
    console.log('🤖 模型（默认：claude-3-5-sonnet-20241022）');
    const model = await question('   请输入模型名称（可选）: ');
    config.anthropicModel = model || 'claude-3-5-sonnet-20241022';
    console.log(`   ✅ 已选择: ${config.anthropicModel}`);
    console.log();
  }

  // ========== 公司认证 Token ==========
  console.log('─'.repeat(70));
  console.log('步骤 4: 公司认证（可选）');
  console.log('─'.repeat(70));
  console.log();
  console.log('🔐 如果公司反向代理需要额外的认证 Token，请在此输入');
  console.log('   否则直接按 Enter 跳过');
  const companyToken = await question('   公司认证 Token（可选）: ');
  if (companyToken) {
    config.companyToken = companyToken;
  }
  console.log();

  // ========== 生成配置文件 ==========
  console.log('═'.repeat(70));
  console.log('配置预览');
  console.log('═'.repeat(70));
  console.log();

  let envContent = `# ==============================================
# AI API 配置
# 由配置向导自动生成于 ${new Date().toLocaleString('zh-CN')}
# ==============================================

`;

  if (config.openaiApiKey) {
    envContent += `# -------------------- OpenAI 配置 --------------------
OPENAI_API_KEY=${config.openaiApiKey}
OPENAI_BASE_URL=${config.openaiBaseURL || 'https://api.openai.com/v1'}
OPENAI_MODEL=${config.openaiModel || 'gpt-3.5-turbo'}

`;
  }

  if (config.anthropicApiKey) {
    envContent += `# -------------------- Claude 配置 --------------------
ANTHROPIC_API_KEY=${config.anthropicApiKey}
${config.anthropicBaseURL ? `ANTHROPIC_BASE_URL=${config.anthropicBaseURL}` : '# ANTHROPIC_BASE_URL=（使用默认）'}
ANTHROPIC_MODEL=${config.anthropicModel || 'claude-3-5-sonnet-20241022'}

`;
  }

  if (config.companyToken) {
    envContent += `# -------------------- 公司认证 --------------------
COMPANY_TOKEN=${config.companyToken}

`;
  }

  envContent += `# ==============================================
# 说明
# ==============================================
# 
# 1. 此文件包含敏感信息，请勿提交到 Git
# 2. 如需修改配置，可以：
#    - 直接编辑此文件
#    - 重新运行配置向导：npm run setup
# 3. 测试连接：npm run cli
# 4. 详细文档：docs/company-proxy-setup.md
`;

  console.log(envContent);
  console.log('─'.repeat(70));
  console.log();

  // ========== 确认保存 ==========
  const confirm = await question('是否保存配置到 .env 文件? (y/n): ');
  
  if (confirm.toLowerCase() === 'y') {
    const envPath = path.join(__dirname, '.env');
    
    // 检查是否已存在
    if (fs.existsSync(envPath)) {
      const overwrite = await question('⚠️  .env 文件已存在，是否覆盖? (y/n): ');
      if (overwrite.toLowerCase() !== 'y') {
        console.log('\n❌ 已取消保存');
        rl.close();
        return;
      }
      // 备份现有文件
      const backupPath = path.join(__dirname, `.env.backup.${Date.now()}`);
      fs.copyFileSync(envPath, backupPath);
      console.log(`\n📋 已备份现有配置到: ${path.basename(backupPath)}`);
    }
    
    // 保存配置
    fs.writeFileSync(envPath, envContent);
    console.log('\n✅ 配置已保存到 .env 文件！');
    console.log();
    
    // ========== 下一步提示 ==========
    console.log('═'.repeat(70));
    console.log('🎉 配置完成！下一步：');
    console.log('═'.repeat(70));
    console.log();
    console.log('1. 测试连接：');
    console.log('   npm run cli');
    console.log();
    console.log('2. 选择任务类型 9（自由模式）');
    console.log();
    console.log('3. 输入需求，例如：');
    console.log('   "创建一个 Python 函数，计算斐波那契数列"');
    console.log();
    console.log('4. 等待 AI 生成代码');
    console.log();
    console.log('如遇到问题，查看文档：');
    console.log('   docs/company-proxy-setup.md');
    console.log();
    
  } else {
    console.log('\n❌ 已取消保存');
    console.log('您可以：');
    console.log('  - 重新运行配置向导：npm run setup');
    console.log('  - 手动编辑 .env 文件');
  }

  rl.close();
}

// 运行配置向导
main().catch(error => {
  console.error('配置过程中发生错误:', error);
  rl.close();
  process.exit(1);
});
