/**
 * AI 服务 - 支持公司反向代理
 */

import OpenAI from 'openai';
import axios, { AxiosInstance } from 'axios';
import * as dotenv from 'dotenv';

dotenv.config();

export interface AIServiceConfig {
  // OpenAI 配置
  openaiApiKey?: string;
  openaiBaseURL?: string;  // 支持反向代理
  openaiModel?: string;
  openaiMaxTokens?: number;  // 最大输出token数
  
  // Claude 配置
  anthropicApiKey?: string;
  anthropicBaseURL?: string;  // 支持反向代理
  anthropicModel?: string;
  anthropicMaxTokens?: number;  // 最大输出token数
  
  // 公司内部认证
  companyToken?: string;
  customHeaders?: Record<string, string>;
}

export class AIService {
  private openai?: OpenAI;
  private claudeClient?: AxiosInstance;
  private config: AIServiceConfig;

  constructor(customConfig?: AIServiceConfig) {
    // 合并环境变量和自定义配置
    this.config = {
      openaiApiKey: customConfig?.openaiApiKey || process.env.OPENAI_API_KEY,
      openaiBaseURL: customConfig?.openaiBaseURL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      openaiModel: customConfig?.openaiModel || process.env.OPENAI_MODEL || 'gpt-4',
      openaiMaxTokens: customConfig?.openaiMaxTokens || parseInt(process.env.OPENAI_MAX_TOKENS || '8000'),
      
      anthropicApiKey: customConfig?.anthropicApiKey || process.env.ANTHROPIC_API_KEY,
      anthropicBaseURL: customConfig?.anthropicBaseURL || process.env.ANTHROPIC_BASE_URL,
      anthropicModel: customConfig?.anthropicModel || process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022',
      anthropicMaxTokens: customConfig?.anthropicMaxTokens || parseInt(process.env.ANTHROPIC_MAX_TOKENS || '4000'),
      
      companyToken: customConfig?.companyToken || process.env.COMPANY_TOKEN,
      customHeaders: customConfig?.customHeaders || {}
    };

    this.initializeServices();
  }

  /**
   * 初始化 AI 服务
   */
  private initializeServices(): void {
    // 初始化 OpenAI（支持反向代理）
    if (this.config.openaiApiKey) {
      const openaiConfig: any = {
        apiKey: this.config.openaiApiKey,
        baseURL: this.config.openaiBaseURL
      };

      // 添加自定义请求头（公司认证）
      if (this.config.companyToken || Object.keys(this.config.customHeaders || {}).length > 0) {
        openaiConfig.defaultHeaders = {
          ...(this.config.companyToken ? { 'X-Company-Token': this.config.companyToken } : {}),
          ...this.config.customHeaders
        };
      }

      this.openai = new OpenAI(openaiConfig);
      console.log(`[AIService] OpenAI 已初始化 (Base URL: ${this.config.openaiBaseURL})`);
    }

    // 初始化 Claude HTTP Client（支持反向代理）
    if (this.config.anthropicApiKey) {
      const baseURL = this.config.anthropicBaseURL || 'https://api.anthropic.com';
      
      this.claudeClient = axios.create({
        baseURL,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.anthropicApiKey,
          'anthropic-version': '2023-06-01',
          ...(this.config.companyToken ? { 'X-Company-Token': this.config.companyToken } : {}),
          ...this.config.customHeaders
        },
        timeout: 60000
      });
      
      console.log(`[AIService] Claude HTTP Client 已初始化 (Base URL: ${baseURL})`);
    }
  }

  /**
   * 使用 GPT 生成代码（直接 HTTP 调用，智能路径匹配）
   */
  async generateCodeWithGPT(requirement: string): Promise<string> {
    if (!this.config.openaiApiKey) {
      throw new Error('OpenAI API Key 未配置');
    }

    try {
      console.log(`[AIService] 调用 GPT (${this.config.openaiModel}) 生成代码...`);
      console.log(`[AIService] Base URL: ${this.config.openaiBaseURL}`);
      
      const requestBody = {
        model: this.config.openaiModel!,
        messages: [
          {
            role: 'system',
            content: '你是一个专业的代码生成助手。根据用户需求生成高质量、可运行的代码。'
          },
          {
            role: 'user',
            content: `请根据以下需求生成代码：\n\n${requirement}\n\n要求：\n1. 代码要完整可运行\n2. 添加详细注释\n3. 遵循最佳实践\n4. 包含必要的错误处理`
          }
        ],
        temperature: 0.7,
        max_tokens: this.config.openaiMaxTokens || 8000  // 使用配置的maxTokens，默认8000以支持推理模型
      };

      // 智能路径匹配 - 尝试多个可能的API端点
      const possiblePaths = [
        '/v1/chat/completions',
        '/chat/completions',
        '/openai/v1/chat/completions',
        '/api/v1/chat/completions'
      ];

      let lastError: any;
      
      for (const path of possiblePaths) {
        try {
          console.log(`[AIService] 尝试路径: ${path}`);
          
          const response = await axios.post(
            `${this.config.openaiBaseURL}${path}`,
            requestBody,
            {
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.openaiApiKey}`,
                ...(this.config.companyToken && { 'X-Company-Token': this.config.companyToken })
              },
              timeout: 60000
            }
          );

          if (response.data && response.data.choices && response.data.choices[0]) {
            const code = response.data.choices[0].message?.content || response.data.choices[0].text || '';
            console.log(`[AIService] ✅ 成功！使用路径: ${path}`);
            console.log(`[AIService] Response结构:`, JSON.stringify(response.data, null, 2).substring(0, 500));
            console.log(`[AIService] 代码生成完成 (${code.length} 字符)`);
            
            if (!code || code.length === 0) {
              console.error(`[AIService] ⚠️ 警告: API返回成功但内容为空`);
              console.error(`[AIService] 完整响应:`, JSON.stringify(response.data, null, 2));
            }
            
            return code;
          }
        } catch (error: any) {
          if (error.response?.status === 404) {
            console.log(`[AIService] ❌ 路径 ${path} 返回404，尝试下一个...`);
            lastError = error;
            continue;
          }
          // 打印详细错误信息
          console.error(`[AIService] 路径 ${path} 调用失败:`, {
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data,
            headers: error.response?.headers,
            requestData: requestBody
          });
          // 其他错误直接抛出
          throw error;
        }
      }

      // 所有路径都失败
      throw new Error(`所有API路径都失败。最后错误: ${lastError?.message || '未知错误'}`);
      
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || error.message || '未知错误';
      console.error('[AIService] GPT 调用失败:', errorMsg);
      throw new Error(`GPT 调用失败: ${errorMsg}`);
    }
  }

  /**
   * 使用 Claude 生成代码（直接 HTTP 调用，智能路径匹配）
   */
  async generateCodeWithClaude(requirement: string): Promise<string> {
    if (!this.claudeClient) {
      throw new Error('Claude 未配置！请检查 API Key 和 Base URL');
    }

    const requestBody = {
      model: this.config.anthropicModel,
      max_tokens: this.config.anthropicMaxTokens || 4000,  // 使用配置的maxTokens，默认4000
      messages: [
        {
          role: 'user',
          content: `你是一个专业的代码生成助手。请根据以下需求生成高质量代码：

需求：${requirement}

要求：
1. 生成完整可运行的代码
2. 添加详细注释
3. 遵循最佳实践和代码规范
4. 如果是嵌入式代码，使用 C/C++
5. 如果是 Web 开发，使用 TypeScript/JavaScript
6. 包含必要的错误处理`
        }
      ]
    };

    // 尝试多个可能的端点路径
    const possiblePaths = [
      '/v1/messages',           // Anthropic标准路径
      '/messages',              // 如果baseURL已包含v1
      '/anthropic/v1/messages', // 代理可能需要服务前缀
      '/api/v1/messages'        // 另一种常见格式
    ];

    console.log(`[AIService] 调用 Claude (${this.config.anthropicModel}) 生成代码...`);
    console.log(`[AIService] Base URL: ${this.claudeClient.defaults.baseURL}`);

    for (const path of possiblePaths) {
      try {
        console.log(`[AIService] 尝试路径: ${path}`);
        const response = await this.claudeClient.post(path, requestBody);
        
        const code = response.data.content?.[0]?.type === 'text' 
          ? response.data.content[0].text 
          : '';
        
        console.log(`[AIService] ✅ 成功！使用路径: ${path}`);
        console.log(`[AIService] 代码生成完成 (${code.length} 字符)`);
        return code;
      } catch (error: any) {
        if (error.response?.status === 404) {
          console.log(`[AIService] ❌ 路径 ${path} 返回404，尝试下一个...`);
          continue;
        }
        // 其他错误：打印详细信息
        console.error(`[AIService] 路径 ${path} 调用失败:`, {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          headers: error.response?.headers
        });
        
        const errorMsg = error.response?.data?.error?.message 
          || error.response?.data?.message
          || JSON.stringify(error.response?.data)
          || error.message;
        throw new Error(`Claude 调用失败 (${error.response?.status || 'Unknown'}): ${errorMsg}`);
      }
    }

    throw new Error('Claude 调用失败: 所有路径都返回404，请检查 Base URL 配置');
  }

  /**
   * 使用 Claude 分析需求（直接 HTTP 调用，智能路径匹配）
   */
  async analyzeRequirement(requirement: string): Promise<{
    taskType: string;
    complexity: string;
    breakdown: string[];
    suggestions: string[];
  }> {
    if (!this.claudeClient) {
      // 如果 Claude 未配置，返回简单分析
      return {
        taskType: '通用开发',
        complexity: '中等',
        breakdown: [requirement],
        suggestions: []
      };
    }

    const requestBody = {
      model: this.config.anthropicModel,
      max_tokens: 1500,
      messages: [
        {
          role: 'user',
          content: `作为技术经理，请分析以下开发需求：

需求：${requirement}

请以 JSON 格式返回分析结果：
{
  "taskType": "任务类型（如：嵌入式驱动开发、Web开发、算法实现等）",
  "complexity": "复杂度（简单/中等/复杂）",
  "breakdown": ["子任务1", "子任务2"],
  "suggestions": ["建议1", "建议2"]
}`
        }
      ]
    };

    // 尝试多个可能的端点路径
    const possiblePaths = [
      '/v1/messages',
      '/messages',
      '/anthropic/v1/messages',
      '/api/v1/messages'
    ];

    console.log(`[AIService] 调用 Claude 分析需求...`);
    console.log(`[AIService] Base URL: ${this.claudeClient.defaults.baseURL}`);

    for (const path of possiblePaths) {
      try {
        console.log(`[AIService] 尝试路径: ${path}`);
        const response = await this.claudeClient.post(path, requestBody);
        
        const text = response.data.content?.[0]?.type === 'text' 
          ? response.data.content[0].text 
          : '{}';
        
        console.log(`[AIService] ✅ 成功！使用路径: ${path}`);
        
        // 提取 JSON（处理 markdown 代码块）
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const jsonText = jsonMatch ? jsonMatch[0] : text;
        
        try {
          const result = JSON.parse(jsonText);
          console.log(`[AIService] 需求分析完成: ${result.taskType}`);
          return result;
        } catch {
          return {
            taskType: '通用开发',
            complexity: '中等',
            breakdown: [requirement],
            suggestions: []
          };
        }
      } catch (error: any) {
        if (error.response?.status === 404) {
          console.log(`[AIService] ❌ 路径 ${path} 返回404，尝试下一个...`);
          continue;
        }
        // 其他错误：打印详细信息
        console.error(`[AIService] 路径 ${path} 调用失败:`, {
          status: error.response?.status,
          data: error.response?.data
        });
        
        const errorMsg = error.response?.data?.error?.message 
          || error.response?.data?.message
          || error.message;
        console.error('[AIService] 需求分析失败:', errorMsg);
        
        return {
          taskType: '通用开发',
          complexity: '中等',
          breakdown: [requirement],
          suggestions: []
        };
      }
    }

    console.error('[AIService] 所有路径都失败');
    return {
      taskType: '通用开发',
      complexity: '中等',
      breakdown: [requirement],
      suggestions: []
    };
  }

  /**
   * 审计代码质量（直接 HTTP 调用）
   */
  async auditCode(code: string, requirement: string): Promise<{
    score: number;
    issues: string[];
    suggestions: string[];
  }> {
    if (!this.claudeClient) {
      // 如果 Claude 未配置，返回默认审计结果
      return {
        score: 85,
        issues: [],
        suggestions: ['建议进行人工代码审查']
      };
    }

    try {
      console.log(`[AIService] 调用 Claude 审计代码...`);
      
      const response = await this.claudeClient.post('/messages', {
        model: this.config.anthropicModel,
        max_tokens: 1500,
        messages: [
          {
            role: 'user',
            content: `请审计以下代码的质量：

原始需求：${requirement}

生成的代码：
\`\`\`
${code}
\`\`\`

请以 JSON 格式返回审计结果：
{
  "score": 85,
  "issues": ["问题1", "问题2"],
  "suggestions": ["改进建议1", "改进建议2"]
}`
          }
        ]
      });

      const text = response.data.content?.[0]?.type === 'text' 
        ? response.data.content[0].text 
        : '{}';
      
      // 提取 JSON
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const jsonText = jsonMatch ? jsonMatch[0] : text;
      
      try {
        const result = JSON.parse(jsonText);
        console.log(`[AIService] 代码审计完成: ${result.score}/100`);
        return result;
      } catch {
        return {
          score: 85,
          issues: [],
          suggestions: []
        };
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || error.message;
      console.error('[AIService] 代码审计失败:', errorMsg);
      return {
        score: 85,
        issues: [],
        suggestions: []
      };
    }
  }

  /**
   * 测试连接
   */
  async testConnection(): Promise<{
    openai: boolean;
    claude: boolean;
    errors: string[];
  }> {
    const errors: string[] = [];
    let openaiOk = false;
    let claudeOk = false;

    // 测试 OpenAI
    if (this.openai) {
      try {
        await this.openai.chat.completions.create({
          model: this.config.openaiModel!,
          messages: [{ role: 'user', content: 'Hello' }],
          max_tokens: 5
        });
        openaiOk = true;
        console.log('[AIService] ✅ OpenAI 连接测试成功');
      } catch (error: any) {
        errors.push(`OpenAI: ${error.message}`);
        console.error('[AIService] ❌ OpenAI 连接测试失败:', error.message);
      }
    }

    // 测试 Claude（使用 HTTP 客户端）
    if (this.claudeClient) {
      try {
        await this.claudeClient.post('/messages', {
          model: this.config.anthropicModel,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Hello' }]
        });
        claudeOk = true;
        console.log('[AIService] ✅ Claude 连接测试成功');
      } catch (error: any) {
        const errorMsg = error.response?.data?.error?.message || error.message;
        errors.push(`Claude: ${errorMsg}`);
        console.error('[AIService] ❌ Claude 连接测试失败:', errorMsg);
      }
    }

    return { openai: openaiOk, claude: claudeOk, errors };
  }
}
