/**
 * 多智能体协作系统 - 前端交互逻辑
 */

// API 基础URL
const API_BASE = '';

// 当前任务轮询定时器
let taskPollingTimer = null;
let currentTaskId = null;
let isTaskPaused = false; // 任务是否暂停

// 连接状态管理
let connectionStatus = {
    openai: false,
    claude: false
};

// Token统计管理
let tokenStats = {
    manager: 0,
    worker: 0
};

/**
 * 页面加载时初始化
 */
document.addEventListener('DOMContentLoaded', () => {
    loadConfig();
    loadTasks();
    loadProjects();
    
    // 初始化智能体按钮事件
    document.getElementById('init-agents-btn').addEventListener('click', initializeAgents);
    
    // 开始定期刷新任务列表
    setInterval(loadTasks, 5000);
    
    // 定期刷新项目列表
    setInterval(loadProjects, 10000);
});

/**
 * 显示通知
 */
function showNotification(message, type = 'info', duration = 3000) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, duration);
}

/**
 * 加载配置
 */
async function loadConfig() {
    // 1. 先从localStorage加载用户保存的配置（包括API Key）
    try {
        const savedConfig = localStorage.getItem('aiConfig');
        if (savedConfig) {
            const config = JSON.parse(savedConfig);
            
            // 填充表单
            if (config.openai) {
                document.getElementById('openai-key').value = config.openai.apiKey || '';
                document.getElementById('openai-url').value = config.openai.baseURL || '';
                document.getElementById('openai-model').value = config.openai.model || '';
                document.getElementById('openai-max-tokens').value = config.openai.maxTokens || '8000';
            }
            
            if (config.claude) {
                document.getElementById('claude-key').value = config.claude.apiKey || '';
                document.getElementById('claude-url').value = config.claude.baseURL || '';
                document.getElementById('claude-model').value = config.claude.model || '';
                document.getElementById('claude-max-tokens').value = config.claude.maxTokens || '4000';
            }
            
            if (config.companyToken) {
                document.getElementById('company-token').value = config.companyToken;
            }
            
            console.log('✅ 已从本地缓存加载配置');
        }
    } catch (error) {
        console.error('从localStorage加载配置失败:', error);
    }
    
    // 2. 尝试从服务器加载配置状态
    try {
        const response = await fetch(`${API_BASE}/api/config`);
        const data = await response.json();
        
        if (data.configured) {
            // 更新状态
            updateStatus('configured');
        }
    } catch (error) {
        console.error('加载服务器配置失败:', error);
    }
}

/**
 * 折叠/展开agent对话框
 */
function toggleChatbox(agent) {
    const chatbox = document.getElementById(agent === 'manager' ? 'manager-chatbox' : 'worker-chatbox');
    const messagesContainer = document.getElementById(agent === 'manager' ? 'manager-messages' : 'worker-messages');
    const toggleBtn = chatbox.querySelector('.chatbox-toggle-btn');
    
    if (!chatbox || !messagesContainer || !toggleBtn) return;
    
    // 切换折叠/展开状态
    const isCollapsed = chatbox.classList.toggle('collapsed');
    
    // 更新按钮文本
    toggleBtn.textContent = isCollapsed ? '+' : '−';
    toggleBtn.title = isCollapsed ? '展开' : '最小化';
}

/**
 * 关闭当前任务执行详情区域
 */
function closeTaskSection() {
    const taskSection = document.getElementById('current-task-section');
    if (taskSection) {
        taskSection.style.display = 'none';
    }
}

/**
 * 更新Token统计
 */
function updateTokenStats(agent, tokens) {
    if (agent === 'manager' || agent === 'worker') {
        // 累加token数量
        tokenStats[agent] += tokens;
        
        // 更新显示
        const tokenElement = document.querySelector(`#${agent}-tokens .token-value`);
        if (tokenElement) {
            tokenElement.textContent = tokenStats[agent].toLocaleString();
        }
    }
}

/**
 * 重置Token统计
 */
function resetTokenStats() {
    tokenStats.manager = 0;
    tokenStats.worker = 0;
    
    // 更新显示
    document.querySelector('#manager-tokens .token-value').textContent = '0';
    document.querySelector('#worker-tokens .token-value').textContent = '0';
}

/**
 * 保存配置
 */
async function saveConfig() {
    const config = {
        openai: {
            apiKey: document.getElementById('openai-key').value,
            baseURL: document.getElementById('openai-url').value,
            model: document.getElementById('openai-model').value,
            maxTokens: parseInt(document.getElementById('openai-max-tokens').value) || 8000
        },
        claude: {
            apiKey: document.getElementById('claude-key').value,
            baseURL: document.getElementById('claude-url').value,
            model: document.getElementById('claude-model').value,
            maxTokens: parseInt(document.getElementById('claude-max-tokens').value) || 4000
        },
        companyToken: document.getElementById('company-token').value
    };
    
    // 验证
    if (!config.openai.apiKey && !config.claude.apiKey) {
        showNotification('请至少配置一个 AI 模型', 'error');
        return;
    }
    
    // 1. 先保存到localStorage（本地缓存）
    try {
        localStorage.setItem('aiConfig', JSON.stringify(config));
        console.log('✅ 配置已保存到本地缓存');
    } catch (error) {
        console.error('保存到localStorage失败:', error);
    }
    
    // 2. 再保存到服务器
    try {
        const response = await fetch(`${API_BASE}/api/config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('配置保存成功！(已保存到本地和服务器)', 'success');
            updateStatus('configured');
        } else {
            showNotification('保存失败: ' + data.error, 'error');
        }
    } catch (error) {
        console.error('保存配置失败:', error);
        showNotification('保存配置失败', 'error');
    }
}

/**
 * 连接 API
 */
async function connectAPI(provider) {
    const providerName = provider === 'openai' ? 'OpenAI' : 'Claude';
    const agentName = provider === 'openai' ? 'Codex Worker' : 'Claude Manager';
    
    // 简化的连接提示
    showNotification(`🔌 正在连接 ${providerName}...`, 'info', 2000);
    
    // 获取当前表单的配置
    const config = {
        provider,
        openai: {
            apiKey: document.getElementById('openai-key').value,
            baseURL: document.getElementById('openai-url').value,
            model: document.getElementById('openai-model').value
        },
        claude: {
            apiKey: document.getElementById('claude-key').value,
            baseURL: document.getElementById('claude-url').value,
            model: document.getElementById('claude-model').value
        },
        companyToken: document.getElementById('company-token').value
    };
    
    // 验证配置
    if (provider === 'openai' && !config.openai.apiKey) {
        showNotification('❌ 错误: OpenAI API Key 未填写', 'error', 5000);
        return;
    }
    if (provider === 'claude' && !config.claude.apiKey) {
        showNotification('❌ 错误: Claude API Key 未填写', 'error', 5000);
        return;
    }
    
    // 更新连接状态显示为"连接中"
    updateConnectionStatus(provider, 'connecting');
    
    try {
        
        const response = await fetch(`${API_BASE}/api/test-connection`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification(`✅ ${providerName} 连接成功！${agentName} 已就绪`, 'success', 5000);
            console.log(`${providerName} 测试成功，完整响应:`, data);
            
            // 更新连接状态为"已连接"
            updateConnectionStatus(provider, 'connected');
            connectionStatus[provider] = true;
            
            // 连接成功后自动保存配置到服务器
            await saveConfig();
            
            // OpenAI影响Worker，Claude影响Manager
            if (provider === 'openai') {
                updateAgentStatus(null, 'ready'); // 只更新Worker
            } else {
                updateAgentStatus('ready', null); // 只更新Manager
            }
        } else {
            showNotification(`❌ ${providerName} 连接失败: ${data.error || '未知错误'}`, 'error', 5000);
            console.error(`${providerName} 测试失败:`, data);
            
            // 更新连接状态为"未连接"
            updateConnectionStatus(provider, 'disconnected');
            connectionStatus[provider] = false;
            
            // 更新对应智能体为waiting
            if (provider === 'openai') {
                updateAgentStatus(null, 'waiting');
            } else {
                updateAgentStatus('waiting', null);
            }
        }
        
    } catch (error) {
        console.error('测试连接异常:', error);
        showNotification(`❌ ${providerName} 连接异常: ${error instanceof Error ? error.message : '网络失败'}`, 'error', 5000);
        
        // 更新连接状态为"未连接"
        updateConnectionStatus(provider, 'disconnected');
        connectionStatus[provider] = false;
        
        // 更新对应智能体为waiting
        if (provider === 'openai') {
            updateAgentStatus(null, 'waiting');
        } else {
            updateAgentStatus('waiting', null);
        }
    }
}

/**
 * 更新连接状态显示
 */
function updateConnectionStatus(provider, status) {
    const statusElement = document.getElementById(`${provider}-connection-status`);
    if (!statusElement) return;
    
    // 移除所有状态类
    statusElement.classList.remove('disconnected', 'connecting', 'connected');
    
    // 添加新状态类和文本
    statusElement.classList.add(status);
    
    const statusText = {
        'disconnected': '未连接',
        'connecting': '连接中...',
        'connected': '已连接'
    };
    
    statusElement.textContent = statusText[status] || status;
}


/**
 * 初始化智能体系统
 */
async function initializeAgents() {
    const btn = document.getElementById('init-agents-btn');
    btn.disabled = true;
    btn.textContent = '初始化中...';
    
    try {
        const response = await fetch(`${API_BASE}/api/agents/init`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('智能体系统已初始化！', 'success');
            updateAgentStatus('ready', 'ready');
            updateStatus('connected');
            btn.textContent = '✓ 已初始化';
        } else {
            showNotification('初始化失败: ' + data.error, 'error');
            btn.disabled = false;
            btn.textContent = '初始化智能体';
        }
    } catch (error) {
        console.error('初始化失败:', error);
        showNotification('初始化失败', 'error');
        btn.disabled = false;
        btn.textContent = '初始化智能体';
    }
}

/**
 * 提交任务
 */
async function submitTask() {
    const description = document.getElementById('task-description').value.trim();
    const taskType = document.getElementById('task-type').value;
    const targetProject = document.getElementById('target-project').value;
    
    if (!description) {
        showNotification('请输入任务描述', 'error');
        return;
    }
    
    // 检查智能体状态
    const managerEl = document.getElementById('manager-status');
    const workerEl = document.getElementById('worker-status');
    const managerReady = managerEl.classList.contains('ready');
    const workerReady = workerEl.classList.contains('ready');
    
    if (!managerReady && !workerReady) {
        showNotification('❌ Claude Manager 和 Codex Worker 都未就绪，请先连接对应的 API', 'error', 6000);
        return;
    }
    
    if (!managerReady) {
        showNotification('❌ Claude Manager 未就绪，请先连接 Claude API', 'error', 5000);
        return;
    }
    
    if (!workerReady) {
        showNotification('❌ Codex Worker 未就绪，请先连接 OpenAI API', 'error', 5000);
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/tasks/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ description, taskType, targetProject })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('任务已提交！', 'success');
            document.getElementById('task-description').value = '';
            currentTaskId = data.taskId;
            
            // 清空并初始化agent对话框
            clearAgentMessages('manager');
            clearAgentMessages('worker');
            
            // 重置Token统计
            resetTokenStats();
            
            // 显示并初始化当前任务详情区域
            showCurrentTaskSection(description);
            
            // 更新智能体状态为working
            updateAgentStatus('working', 'working');
            
            // 启动通信管道动画
            startCommunication();
            
            // 连接SSE实时日志流
            connectTaskLogs(data.taskId);
            
            // 开始轮询任务状态
            startTaskPolling(data.taskId);
            
            // 立即刷新任务列表
            loadTasks();
        } else {
            showNotification('提交失败: ' + data.error, 'error');
        }
    } catch (error) {
        console.error('提交任务失败:', error);
        showNotification('提交任务失败', 'error');
    }
}

/**
 * 加载任务列表
 */
async function loadTasks() {
    try {
        const response = await fetch(`${API_BASE}/api/tasks`);
        const data = await response.json();
        
        if (data.success) {
            renderTaskList(data.tasks);
        }
    } catch (error) {
        console.error('加载任务列表失败:', error);
    }
}

/**
 * 渲染任务列表
 */
function renderTaskList(tasks) {
    const taskList = document.getElementById('task-list');
    
    if (tasks.length === 0) {
        taskList.innerHTML = '<p class="empty-message">暂无任务记录</p>';
        return;
    }
    
    taskList.innerHTML = tasks.reverse().map(task => {
        const statusClass = task.status.toLowerCase();
        const statusText = getStatusText(task.status);
        const timeText = new Date(task.createdAt).toLocaleString('zh-CN');
        
        return `
            <div class="task-item" onclick="viewTaskDetails('${task.id}')">
                <div class="task-item-header">
                    <span class="task-id">${task.id.substring(0, 8)}</span>
                    <span class="task-status-badge ${statusClass}">${statusText}</span>
                </div>
                <div class="task-description">${escapeHtml(task.description)}</div>
                <div class="task-time">${timeText}</div>
            </div>
        `;
    }).join('');
}

/**
 * 获取状态文本
 */
function getStatusText(status) {
    const statusMap = {
        'PENDING': '等待中',
        'RUNNING': '执行中',
        'COMPLETED': '已完成',
        'APPROVED': '已完成',
        'FAILED': '失败'
    };
    return statusMap[status] || status;
}

/**
 * 查看任务详情
 */
async function viewTaskDetails(taskId) {
    try {
        const response = await fetch(`${API_BASE}/api/tasks/${taskId}`);
        const data = await response.json();
        
        if (data.success) {
            renderTaskDetails(data.task);
            document.getElementById('task-modal').style.display = 'block';
        }
    } catch (error) {
        console.error('加载任务详情失败:', error);
        showNotification('加载任务详情失败', 'error');
    }
}

/**
 * 渲染任务详情
 */
function renderTaskDetails(task) {
    const detailsDiv = document.getElementById('task-details');
    
    let html = `
        <div class="task-detail-section">
            <h3>基本信息</h3>
            <p><strong>任务ID:</strong> ${task.id}</p>
            <p><strong>状态:</strong> <span class="task-status-badge ${task.status.toLowerCase()}">${getStatusText(task.status)}</span></p>
            <p><strong>描述:</strong> ${escapeHtml(task.description)}</p>
            <p><strong>创建时间:</strong> ${new Date(task.createdAt).toLocaleString('zh-CN')}</p>
            ${task.completedAt ? `<p><strong>完成时间:</strong> ${new Date(task.completedAt).toLocaleString('zh-CN')}</p>` : ''}
            ${task.outputFileName ? `<p><strong>📁 输出文件:</strong> <code>output/${escapeHtml(task.outputFileName)}</code></p>` : ''}
        </div>
    `;
    
    if (task.steps && task.steps.length > 0) {
        html += `
            <div class="task-detail-section">
                <h3>执行步骤</h3>
                ${task.steps.map(step => `
                    <div class="step-item ${step.status}">
                        <div class="step-header">
                            <span class="step-name">${getStepName(step.step)}</span>
                            <span>${step.status === 'running' ? '⏳' : step.status === 'completed' ? '✓' : '●'}</span>
                        </div>
                        <p>${step.message}</p>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    if (task.finalResult) {
        html += `
            <div class="task-detail-section">
                <h3>生成结果</h3>
                ${renderTaskResult(task.finalResult)}
            </div>
        `;
    }
    
    if (task.auditReport) {
        html += `
            <div class="task-detail-section">
                <h3>审计报告</h3>
                <p><strong>结果:</strong> ${task.auditReport.result}</p>
                <p><strong>得分:</strong> ${task.auditReport.score}</p>
                ${task.auditReport.issues && task.auditReport.issues.length > 0 ? `
                    <p><strong>问题:</strong></p>
                    <ul>
                        ${task.auditReport.issues.map(issue => `<li>${escapeHtml(issue)}</li>`).join('')}
                    </ul>
                ` : ''}
            </div>
        `;
    }
    
    if (task.error) {
        html += `
            <div class="task-detail-section">
                <h3>错误信息</h3>
                <p style="color: #ef4444;">${escapeHtml(task.error)}</p>
            </div>
        `;
    }
    
    detailsDiv.innerHTML = html;
}

/**
 * 渲染任务结果
 */
function renderTaskResult(result) {
    if (result.code) {
        return `
            <div class="code-block">${escapeHtml(result.code)}</div>
            ${result.description ? `<p><strong>说明:</strong> ${escapeHtml(result.description)}</p>` : ''}
        `;
    }
    return `<pre>${escapeHtml(JSON.stringify(result, null, 2))}</pre>`;
}

/**
 * 获取步骤名称
 */
function getStepName(step) {
    const stepNames = {
        'requirement_analysis': '需求分析',
        'code_generation': '代码生成',
        'audit': '代码审计',
        'final_acceptance': '最终验收'
    };
    return stepNames[step] || step;
}

/**
 * 关闭模态框
 */
function closeModal() {
    document.getElementById('task-modal').style.display = 'none';
}

/**
 * 开始任务轮询
 */
let lastStepCount = 0; // 记录已显示的步骤数

function startTaskPolling(taskId) {
    if (taskPollingTimer) {
        clearInterval(taskPollingTimer);
    }
    
    lastStepCount = 0; // 重置计数器
    
    taskPollingTimer = setInterval(async () => {
        try {
            const response = await fetch(`${API_BASE}/api/tasks/${taskId}`);
            const data = await response.json();
            
            if (data.success) {
                const task = data.task;
                
                // 实时显示新的执行步骤
                if (task.steps && task.steps.length > lastStepCount) {
                    for (let i = lastStepCount; i < task.steps.length; i++) {
                        const step = task.steps[i];
                        const stepName = getStepName(step.step);
                        
                        if (step.status === 'running') {
                            addExecutionLog(`⏳ ${stepName}：${step.message}`, 'info');
                        } else if (step.status === 'completed') {
                            addExecutionLog(`✅ ${stepName}：已完成`, 'success');
                        }
                    }
                    lastStepCount = task.steps.length;
                    
                    // 更新agent对话框
                    updateAgentChatboxes(task);
                }
                
                // 如果任务完成，停止轮询
                if (task.status === 'APPROVED' || task.status === 'FAILED') {
                    clearInterval(taskPollingTimer);
                    taskPollingTimer = null;
                    
                    if (task.status === 'APPROVED') {
                        updateCurrentTaskStatus('success', '🎉 任务成功完成！');
                        
                        // 显示文件保存信息
                        if (task.outputFileName) {
                            addExecutionLog(`📁 代码已保存到: output/${task.outputFileName}`, 'success');
                            showNotification(`任务已完成！文件: output/${task.outputFileName}`, 'success', 5000);
                        } else {
                            showNotification('任务已完成！', 'success');
                        }
                    } else {
                        updateCurrentTaskStatus('failed', '❌ 任务执行失败：' + (task.error || '未知错误'));
                        showNotification('任务执行失败', 'error');
                    }
                    
                    // 更新智能体状态为done，保持状态不自动重置
                    updateAgentStatus('done', 'done');
                    
                    // 停止通信管道动画
                    stopCommunication();
                    
                    // 3秒后将状态切换回ready，准备接收下一个任务
                    setTimeout(() => {
                        updateAgentStatus('ready', 'ready');
                    }, 3000);
                    
                    // 5秒后隐藏当前任务区域
                    hideCurrentTaskSection();
                }
                
                // 刷新任务列表
                loadTasks();
            }
        } catch (error) {
            console.error('轮询任务状态失败:', error);
        }
    }, 2000);
}

/**
 * 更新系统状态
 */
function updateStatus(status) {
    const indicator = document.getElementById('status-indicator');
    if (status === 'connected') {
        indicator.textContent = '● 已连接';
        indicator.classList.add('connected');
    } else if (status === 'configured') {
        indicator.textContent = '● 已配置';
    }
}

/**
 * 更新智能体状态
 */
function updateAgentStatus(managerStatus, workerStatus) {
    const managerEl = document.getElementById('manager-status');
    const workerEl = document.getElementById('worker-status');
    
    // 状态文本映射
    const statusText = {
        'waiting': 'waiting~',
        'ready': 'Ready!',
        'working': 'working~',
        'done': 'Done!'
    };
    
    // 更新 Manager 状态
    if (managerStatus) {
        // 只清除Manager的状态类
        managerEl.classList.remove('waiting', 'ready', 'working', 'done');
        managerEl.textContent = statusText[managerStatus] || managerStatus;
        managerEl.classList.add(managerStatus);
    }
    
    // 更新 Worker 状态
    if (workerStatus) {
        // 只清除Worker的状态类
        workerEl.classList.remove('waiting', 'ready', 'working', 'done');
        workerEl.textContent = statusText[workerStatus] || workerStatus;
        workerEl.classList.add(workerStatus);
    }
}

/**
 * 通信管道控制
 */
let communicationInterval = null;
let communicationStep = 0;

function startCommunication() {
    stopCommunication(); // 清除之前的
    
    const pipeLine = document.querySelector('.pipe-line');
    const pipeLabel = document.getElementById('pipe-label');
    
    // 激活管道
    pipeLine.classList.add('active');
    
    // 启动通信循环
    communicationInterval = setInterval(() => {
        communicationStep++;
        const dataPacket = document.getElementById('data-packet');
        
        // 移除之前的动画类
        dataPacket.classList.remove('moving-right', 'moving-left');
        
        // 强制重绘
        void dataPacket.offsetWidth;
        
        if (communicationStep % 2 === 1) {
            // Manager -> Worker (需求分析, 审计结果)
            dataPacket.classList.add('moving-right');
            pipeLabel.textContent = communicationStep === 1 ? '📋 分析需求' : '✅ 审计通过';
            pipeLabel.classList.add('active');
            setTimeout(() => pipeLabel.classList.remove('active'), 500);
        } else {
            // Worker -> Manager (代码结果)
            dataPacket.classList.add('moving-left');
            pipeLabel.textContent = '💻 生成代码';
            pipeLabel.classList.add('active');
            setTimeout(() => pipeLabel.classList.remove('active'), 500);
        }
    }, 2500);
}

function stopCommunication() {
    if (communicationInterval) {
        clearInterval(communicationInterval);
        communicationInterval = null;
    }
    
    communicationStep = 0;
    
    const pipeLine = document.querySelector('.pipe-line');
    const dataPacket = document.getElementById('data-packet');
    const pipeLabel = document.getElementById('pipe-label');
    
    if (pipeLine) pipeLine.classList.remove('active');
    if (dataPacket) {
        dataPacket.classList.remove('moving-right', 'moving-left');
    }
    if (pipeLabel) {
        pipeLabel.textContent = '待命中';
        pipeLabel.classList.remove('active');
    }
}

/**
 * HTML转义
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * 显示当前任务执行详情区域
 */
function showCurrentTaskSection(description) {
    const section = document.getElementById('current-task-section');
    const descElement = document.getElementById('current-task-desc');
    const logElement = document.getElementById('execution-log');
    const statusBadge = document.getElementById('current-task-status-badge');
    const pauseBtn = document.getElementById('pause-task-btn');
    
    // 显示区域
    section.style.display = 'block';
    
    // 显示暂停按钮并重置状态
    if (pauseBtn) {
        pauseBtn.style.display = 'inline-block';
        pauseBtn.innerHTML = '⏸️ 暂停任务';
        pauseBtn.classList.remove('btn-success');
        pauseBtn.classList.add('btn-warning');
        isTaskPaused = false;
    }
    
    // 设置任务描述
    descElement.textContent = description;
    
    // 重置状态
    statusBadge.textContent = '运行中';
    statusBadge.className = 'status-badge';
    
    // 清空并初始化日志
    logElement.innerHTML = '';
    addExecutionLog('🚀 任务已提交，开始执行...', 'info');
}

/**
 * 添加执行日志
 */
function addExecutionLog(message, type = 'info') {
    const logElement = document.getElementById('execution-log');
    const timestamp = new Date().toLocaleTimeString('zh-CN');
    
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.innerHTML = `
        <span class="log-timestamp">${timestamp}</span>
        <span class="log-message">${escapeHtml(message)}</span>
    `;
    
    logElement.appendChild(logEntry);
    
    // 自动滚动到底部
    logElement.scrollTop = logElement.scrollHeight;
}

/**
 * 更新当前任务状态
 */
function updateCurrentTaskStatus(status, message) {
    const statusBadge = document.getElementById('current-task-status-badge');
    
    if (statusBadge) {
        // 更新文本
        if (status === 'success') {
            statusBadge.textContent = '已完成';
            statusBadge.className = 'status-badge success';
        } else if (status === 'failed') {
            statusBadge.textContent = '失败';
            statusBadge.className = 'status-badge failed';
        } else {
            statusBadge.textContent = status;
            statusBadge.className = 'status-badge';
        }
    }
    
    // 添加日志消息
    if (message) {
        const logType = status === 'success' ? 'success' : status === 'failed' ? 'error' : 'info';
        addExecutionLog(message, logType);
    }
}


/**
 * 隐藏当前任务区域（已废弃，改用手动关闭按钮）
 * 任务完成后不再自动隐藏，需用户主动点击关闭按钮
 */
function hideCurrentTaskSection() {
    // 此函数已废弃，保留是为了兼容性
    // 现在使用 closeTaskSection() 通过关闭按钮手动关闭
}

// 关闭模态框（点击外部区域）
window.onclick = function(event) {
    const modal = document.getElementById('task-modal');
    if (event.target === modal) {
        modal.style.display = 'none';
    }
    
    const projectModal = document.getElementById('project-modal');
    if (event.target === projectModal) {
        projectModal.style.display = 'none';
    }
}

/**
 * ==================== 新功能：项目管理 ====================
 */

/**
 * 加载项目列表
 */
async function loadProjects() {
    try {
        const response = await fetch(`${API_BASE}/api/projects/list`);
        const data = await response.json();
        
        if (data.success && data.projects) {
            const projectSelect = document.getElementById('target-project');
            
            // 保留默认选项
            projectSelect.innerHTML = '<option value="">默认输出目录 (output/)</option>';
            
            // 添加项目选项
            data.projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.name;
                option.textContent = `${project.name} (${project.template})`;
                projectSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('加载项目列表失败:', error);
    }
}

/**
 * ==================== 新功能：附件上传 ====================
 */

// 存储已上传的附件
let uploadedAttachments = [];

/**
 * 处理附件上传
 */
function handleAttachmentUpload(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    const attachmentList = document.getElementById('attachment-list');
    
    Array.from(files).forEach(file => {
        // 检查文件大小（限制10MB）
        if (file.size > 10 * 1024 * 1024) {
            showNotification(`文件 ${file.name} 超过10MB限制`, 'error');
            return;
        }
        
        // 添加到数组
        uploadedAttachments.push(file);
        
        // 创建附件显示项
        const attachmentItem = document.createElement('div');
        attachmentItem.className = 'attachment-item';
        attachmentItem.dataset.fileName = file.name;
        
        const fileIcon = getFileIcon(file.name);
        const fileSize = formatFileSize(file.size);
        
        attachmentItem.innerHTML = `
            <div class="attachment-info">
                <span class="attachment-icon">${fileIcon}</span>
                <span class="attachment-name">${escapeHtml(file.name)}</span>
                <span class="attachment-size">${fileSize}</span>
            </div>
            <button class="attachment-remove" onclick="removeAttachment('${escapeHtml(file.name)}')">×</button>
        `;
        
        attachmentList.appendChild(attachmentItem);
    });
    
    // 清空input，允许重复上传同名文件
    event.target.value = '';
    
    showNotification(`已添加 ${files.length} 个附件`, 'success');
}

/**
 * 移除附件
 */
function removeAttachment(fileName) {
    // 从数组中移除
    uploadedAttachments = uploadedAttachments.filter(f => f.name !== fileName);
    
    // 从UI中移除
    const attachmentList = document.getElementById('attachment-list');
    const items = attachmentList.querySelectorAll('.attachment-item');
    items.forEach(item => {
        if (item.dataset.fileName === fileName) {
            item.remove();
        }
    });
    
    showNotification('附件已移除', 'info');
}

/**
 * 获取文件图标
 */
function getFileIcon(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    const iconMap = {
        'pdf': '📕',
        'doc': '📘',
        'docx': '📘',
        'txt': '📄',
        'md': '📝',
        'default': '📎'
    };
    return iconMap[ext] || iconMap['default'];
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

/**
 * ==================== 新功能：创建工程 ====================
 */

let selectedTemplate = null;

/**
 * 打开创建工程模态框
 */
function createProject() {
    const modal = document.getElementById('project-modal');
    modal.style.display = 'block';
    
    // 重置选择
    selectedTemplate = null;
    document.getElementById('project-name').value = '';
    
    // 清除所有模板的选中状态
    document.querySelectorAll('.template-card').forEach(card => {
        card.classList.remove('selected');
    });
}

/**
 * 关闭创建工程模态框
 */
function closeProjectModal() {
    const modal = document.getElementById('project-modal');
    modal.style.display = 'none';
}

/**
 * 选择模板
 */
function selectTemplate(templateType) {
    selectedTemplate = templateType;
    
    // 清除所有选中状态
    document.querySelectorAll('.template-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // 标记当前选中的模板
    event.currentTarget.classList.add('selected');
}

/**
 * 确认创建工程
 */
async function confirmCreateProject() {
    const projectName = document.getElementById('project-name').value.trim();
    
    // 验证
    if (!projectName) {
        showNotification('请输入项目名称', 'error');
        return;
    }
    
    if (!selectedTemplate) {
        showNotification('请选择工程模板', 'error');
        return;
    }
    
    // 验证项目名称格式（只允许字母、数字、下划线、连字符）
    if (!/^[a-zA-Z0-9_-]+$/.test(projectName)) {
        showNotification('项目名称只能包含字母、数字、下划线和连字符', 'error');
        return;
    }
    
    try {
        showNotification('正在创建项目...', 'info', 2000);
        
        const response = await fetch(`${API_BASE}/api/projects/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                projectName,
                template: selectedTemplate
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification(`✅ 项目创建成功！路径: ${data.projectPath}`, 'success', 5000);
            closeProjectModal();
            
            // 可以选择性地将项目路径填充到任务描述中
            const taskDesc = document.getElementById('task-description');
            if (!taskDesc.value) {
                taskDesc.value = `项目: ${projectName}\n模板: ${getTemplateName(selectedTemplate)}\n\n`;
            }
        } else {
            showNotification(`创建失败: ${data.error}`, 'error', 5000);
        }
    } catch (error) {
        console.error('创建项目失败:', error);
        showNotification('创建项目失败: ' + error.message, 'error');
    }
}

/**
 * 获取模板名称
 */
function getTemplateName(templateType) {
    const names = {
        'embedded-bare': '裸机工程',
        'embedded-rtos': 'RTOS工程',
        'embedded-driver': '驱动工程',
        'backend-api': '后端API'
    };
    return names[templateType] || templateType;
}

/**
 * ==================== 任务暂停/继续功能 ====================
 */

/**
 * 切换任务暂停状态
 */
function toggleTaskPause() {
    const pauseBtn = document.getElementById('pause-task-btn');
    
    if (!pauseBtn) return;
    
    isTaskPaused = !isTaskPaused;
    
    if (isTaskPaused) {
        // 暂停任务
        pauseBtn.innerHTML = '▶️ 继续任务';
        pauseBtn.classList.remove('btn-warning');
        pauseBtn.classList.add('btn-success');
        
        // 停止轮询但不清除定时器
        if (taskPollingTimer) {
            clearInterval(taskPollingTimer);
            taskPollingTimer = null;
        }
        
        // 停止通信动画
        stopCommunication();
        
        // 更新agent状态
        updateAgentChatStatus('manager', '已暂停');
        updateAgentChatStatus('worker', '已暂停');
        addAgentMessage('manager', 'system', '⏸️ 任务已暂停');
        addAgentMessage('worker', 'system', '⏸️ 任务已暂停');
        
        addExecutionLog('⏸️ 任务已暂停，点击"继续任务"恢复执行', 'info');
        showNotification('任务已暂停', 'info');
    } else {
        // 继续任务
        pauseBtn.innerHTML = '⏸️ 暂停任务';
        pauseBtn.classList.remove('btn-success');
        pauseBtn.classList.add('btn-warning');
        
        // 恢复轮询
        if (currentTaskId) {
            startTaskPolling(currentTaskId);
        }
        
        // 恢复通信动画
        startCommunication();
        
        // 更新agent状态
        updateAgentChatStatus('manager', '工作中');
        updateAgentChatStatus('worker', '工作中');
        addAgentMessage('manager', 'system', '▶️ 任务继续执行');
        addAgentMessage('worker', 'system', '▶️ 任务继续执行');
        
        addExecutionLog('▶️ 任务已恢复执行', 'success');
        showNotification('任务已恢复', 'success');
    }
}

/**
 * ==================== Agent 对话框功能 ====================
 */

/**
 * 简单的 markdown 转 HTML（支持代码块）
 */
function renderMarkdown(text) {
    // 处理代码块 ```code```
    text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, function(match, lang, code) {
        return `<pre><code class="language-${lang || 'text'}">${escapeHtml(code.trim())}</code></pre>`;
    });
    
    // 处理行内代码 `code`
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // 处理换行
    text = text.replace(/\n/g, '<br>');
    
    // 处理粗体
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    
    // 处理emoji和特殊字符（保持原样）
    return text;
}

/**
 * 添加消息到agent对话框
 */
function addAgentMessage(agent, type, content) {
    const messagesContainer = document.getElementById(agent === 'manager' ? 'manager-messages' : 'worker-messages');
    if (!messagesContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `chatbox-message ${type}`;
    
    const timestamp = new Date().toLocaleTimeString('zh-CN');
    
    // 如果是 result 类型，使用 markdown 渲染
    const renderedContent = (type === 'result' || type === 'code') 
        ? renderMarkdown(content)
        : escapeHtml(content).replace(/\n/g, '<br>');
    
    messageDiv.innerHTML = `
        <div class="message-content">${renderedContent}</div>
        <div class="message-timestamp">${timestamp}</div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    
    // 自动滚动到底部
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // 估算并更新token使用量（简单估算：每4个字符约等于1个token）
    const estimatedTokens = Math.ceil(content.length / 4);
    updateTokenStats(agent, estimatedTokens);
}

/**
 * 更新agent状态
 */
function updateAgentChatStatus(agent, status) {
    const statusElement = document.getElementById(agent === 'manager' ? 'manager-chat-status' : 'worker-chat-status');
    if (!statusElement) return;
    
    statusElement.textContent = status;
    statusElement.className = 'chatbox-status';
    
    if (status === '工作中' || status === '思考中') {
        statusElement.classList.add('working');
    } else {
        statusElement.classList.add('idle');
    }
}

/**
 * 清空agent对话框
 */
function clearAgentMessages(agent) {
    const messagesContainer = document.getElementById(agent === 'manager' ? 'manager-messages' : 'worker-messages');
    if (!messagesContainer) return;
    
    messagesContainer.innerHTML = `
        <div class="chatbox-message system">
            <div class="message-content">系统就绪，等待任务...</div>
        </div>
    `;
}

/**
 * 切换agent对话框显示/隐藏
 */
function toggleChatbox(agent) {
    const chatbox = document.getElementById(agent === 'manager' ? 'manager-chatbox' : 'worker-chatbox');
    const messagesContainer = document.getElementById(agent === 'manager' ? 'manager-messages' : 'worker-messages');
    const toggleBtn = chatbox.querySelector('.chatbox-toggle-btn');
    
    if (!chatbox || !messagesContainer || !toggleBtn) return;
    
    // 切换折叠/展开状态
    const isCollapsed = chatbox.classList.toggle('collapsed');
    
    // 更新按钮文本
    toggleBtn.textContent = isCollapsed ? '+' : '−';
    toggleBtn.title = isCollapsed ? '展开' : '最小化';
}

/**
 * 处理任务步骤更新agent对话框
 */
function updateAgentChatboxes(task) {
    if (!task.steps || task.steps.length === 0) return;
    
    task.steps.forEach((step, index) => {
        const stepName = getStepName(step.step);
        
        switch(step.step) {
            case 'requirement_analysis':
                if (step.status === 'running') {
                    updateAgentChatStatus('manager', '分析中');
                    if (index === task.steps.length - 1) {
                        addAgentMessage('manager', 'thinking', `🤔 正在分析需求：${task.description}`);
                        addAgentMessage('manager', 'agent', '开始分解任务结构...');
                    }
                } else if (step.status === 'completed') {
                    addAgentMessage('manager', 'agent', `✅ 需求分析完成！已识别任务类型和复杂度`);
                    updateAgentChatStatus('manager', '分析完成');
                }
                break;
                
            case 'code_generation':
                if (step.status === 'running') {
                    updateAgentChatStatus('worker', '生成中');
                    if (index === task.steps.length - 1) {
                        addAgentMessage('worker', 'thinking', '💻 开始生成代码...');
                        addAgentMessage('worker', 'agent', '正在调用AI模型进行代码生成');
                    }
                } else if (step.status === 'completed') {
                    const codeLength = step.result?.code?.length || 0;
                    addAgentMessage('worker', 'agent', `✅ 代码生成完成！共${codeLength}个字符`);
                    updateAgentChatStatus('worker', '生成完成');
                }
                break;
                
            case 'audit':
                if (step.status === 'running') {
                    updateAgentChatStatus('manager', '审计中');
                    if (index === task.steps.length - 1) {
                        addAgentMessage('manager', 'thinking', '🔍 正在审计代码质量...');
                        addAgentMessage('manager', 'agent', '检查代码规范、安全性和最佳实践');
                    }
                } else if (step.status === 'completed') {
                    const auditScore = step.result?.score || 0;
                    addAgentMessage('manager', 'agent', `✅ 审计完成！质量评分：${auditScore}/100`);
                    updateAgentChatStatus('manager', '审计完成');
                }
                break;
                
            case 'final_acceptance':
                if (step.status === 'completed') {
                    addAgentMessage('manager', 'agent', '🎉 最终验收通过！任务完成');
                    updateAgentChatStatus('manager', '待机中');
                    updateAgentChatStatus('worker', '待机中');
                }
                break;
        }
    });
}

/**
 * 连接任务实时日志流（SSE）
 */
let eventSource = null;

function connectTaskLogs(taskId) {
    // 如果已有连接，先关闭
    if (eventSource) {
        eventSource.close();
    }
    
    // 建立SSE连接
    eventSource = new EventSource(`${API_BASE}/api/tasks/${taskId}/logs`);
    
    eventSource.onmessage = function(event) {
        try {
            const log = JSON.parse(event.data);
            displayRealtimeLog(log);
        } catch (error) {
            console.error('解析SSE消息失败:', error);
        }
    };
    
    eventSource.onerror = function(error) {
        console.error('SSE连接错误:', error);
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
    };
    
    console.log(`[SSE] 已连接到任务 ${taskId} 的实时日志流`);
}

/**
 * 显示实时日志
 */
function displayRealtimeLog(log) {
    const { type, message } = log;
    
    // 根据日志类型决定显示位置和样式
    switch (type) {
        case 'info':
            addExecutionLog(`ℹ️ ${message}`, 'info');
            break;
            
        case 'step':
            addExecutionLog(`📋 ${message}`, 'step');
            // 步骤信息也显示到对应的agent对话框
            if (message.includes('Claude Manager')) {
                addAgentMessage('manager', 'system', message);
            } else if (message.includes('Codex Worker')) {
                addAgentMessage('worker', 'system', message);
            }
            break;
            
        case 'thinking':
            // 思考过程添加到对应的agent聊天框
            if (message.includes('Claude')) {
                addAgentMessage('manager', 'thinking', message);
            } else if (message.includes('GPT')) {
                addAgentMessage('worker', 'thinking', message);
            } else {
                addExecutionLog(`🤔 ${message}`, 'thinking');
            }
            break;
            
        case 'success':
            addExecutionLog(`✅ ${message}`, 'success');
            // 成功信息也同步到相应agent对话框
            if (message.includes('需求分析完成') || message.includes('审计完成')) {
                addAgentMessage('manager', 'agent', message);
            } else if (message.includes('代码生成完成')) {
                addAgentMessage('worker', 'agent', message);
            }
            break;
            
        case 'error':
            addExecutionLog(`❌ ${message}`, 'error');
            break;
            
        case 'result':
            // 结果信息显示到对应的agent对话框（使用markdown格式）
            if (message.includes('代码内容') || message.includes('生成的代码')) {
                // 代码内容显示到 worker 对话框
                addAgentMessage('worker', 'result', message);
            } else if (message.includes('审计') || message.includes('质量得分')) {
                // 审计结果显示到 manager 对话框
                addAgentMessage('manager', 'result', message);
            } else {
                // 其他结果显示到执行日志
                addExecutionLog(`📊 ${message}`, 'result');
            }
            break;
            
        default:
            addExecutionLog(message, 'info');
    }
}
