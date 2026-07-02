/**
 * QQ农场助手前端生成脚本
 * 使用 Node.js fs.writeFileSync 确保 UTF-8 编码正确
 */

const fs = require('fs');
const path = require('path');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🍀 QQ农场助手</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    :root {
      --bg-primary: #0f1419;
      --bg-secondary: #1a2332;
      --bg-tertiary: #243447;
      --text-primary: #e8eaed;
      --text-secondary: #8b949e;
      --text-muted: #555d64;
      --accent: #58a6ff;
      --accent-hover: #79b8ff;
      --success: #3fb950;
      --warning: #d29922;
      --danger: #f85149;
      --border: #2d3748;
      --card-shadow: 0 2px 8px rgba(0,0,0,0.3);
    }
    
    body {
      font-family: -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
      background: var(--bg-primary);
      color: var(--text-primary);
      min-height: 100vh;
      line-height: 1.6;
    }
    
    .container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 20px;
    }
    
    /* 顶部导航 */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 24px;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border);
      margin-bottom: 24px;
    }
    
    .logo {
      font-size: 1.5rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .user-info {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 0.9rem;
      color: var(--text-secondary);
    }
    
    .user-info .badge {
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    
    .badge.online { background: var(--success); color: #fff; }
    .badge.offline { background: var(--bg-tertiary); color: var(--text-muted); }
    
    /* Tab 导航 */
    .tabs {
      display: flex;
      gap: 8px;
      margin-bottom: 24px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 12px;
      overflow-x: auto;
    }
    
    .tab-btn {
      padding: 10px 20px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 0.95rem;
      cursor: pointer;
      border-radius: 8px 8px 0 0;
      transition: all 0.2s;
      white-space: nowrap;
    }
    
    .tab-btn:hover {
      background: var(--bg-tertiary);
      color: var(--text-primary);
    }
    
    .tab-btn.active {
      background: var(--accent);
      color: #fff;
    }
    
    /* Tab 内容 */
    .tab-content {
      display: none;
    }
    
    .tab-content.active {
      display: block;
    }
    
    /* 卡片 */
    .card {
      background: var(--bg-secondary);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 16px;
      box-shadow: var(--card-shadow);
    }
    
    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }
    
    .card-title {
      font-size: 1.1rem;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    /* 网格布局 */
    .grid {
      display: grid;
      gap: 16px;
    }
    
    .grid-2 { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
    .grid-3 { grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); }
    .grid-4 { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
    
    /* 统计卡片 */
    .stat-card {
      background: linear-gradient(135deg, var(--bg-tertiary), var(--bg-secondary));
      padding: 20px;
      border-radius: 12px;
      border: 1px solid var(--border);
      text-align: center;
    }
    
    .stat-icon {
      font-size: 2rem;
      margin-bottom: 8px;
    }
    
    .stat-value {
      font-size: 1.8rem;
      font-weight: 700;
      color: var(--accent);
    }
    
    .stat-label {
      font-size: 0.85rem;
      color: var(--text-secondary);
      margin-top: 4px;
    }
    
    /* 进度条 */
    .progress-bar {
      width: 100%;
      height: 8px;
      background: var(--bg-tertiary);
      border-radius: 4px;
      overflow: hidden;
      margin: 8px 0;
    }
    
    .progress-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 0.3s;
    }
    
    /* 按钮 */
    .btn {
      padding: 10px 20px;
      border: none;
      border-radius: 8px;
      font-size: 0.9rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    
    .btn-primary {
      background: var(--accent);
      color: #fff;
    }
    
    .btn-primary:hover {
      background: var(--accent-hover);
      transform: translateY(-1px);
    }
    
    .btn-secondary {
      background: var(--bg-tertiary);
      color: var(--text-primary);
    }
    
    .btn-secondary:hover {
      background: var(--border);
    }
    
    .btn-success {
      background: var(--success);
      color: #fff;
    }
    
    .btn-danger {
      background: var(--danger);
      color: #fff;
    }
    
    .btn-sm {
      padding: 6px 12px;
      font-size: 0.8rem;
    }
    
    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    
    /* 作物卡片 */
    .crop-card {
      background: var(--bg-tertiary);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      transition: all 0.2s;
      cursor: pointer;
    }
    
    .crop-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    
    .crop-icon {
      font-size: 2.5rem;
      width: 60px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-secondary);
      border-radius: 10px;
    }
    
    .crop-info {
      flex: 1;
    }
    
    .crop-name {
      font-weight: 600;
      font-size: 1rem;
      margin-bottom: 4px;
    }
    
    .crop-meta {
      font-size: 0.8rem;
      color: var(--text-secondary);
    }
    
    /* 土地格子 */
    .land-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
    }
    
    .land-cell {
      aspect-ratio: 1;
      background: var(--bg-tertiary);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: relative;
      cursor: pointer;
      transition: all 0.2s;
      border: 2px solid transparent;
    }
    
    .land-cell:hover {
      border-color: var(--accent);
      transform: scale(1.05);
    }
    
    .land-cell.ready {
      border-color: var(--success);
      animation: pulse 2s infinite;
    }
    
    @keyframes pulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(63, 185, 80, 0.4); }
      50% { box-shadow: 0 0 0 8px rgba(63, 185, 80, 0); }
    }
    
    .land-icon {
      font-size: 1.8rem;
    }
    
    .land-progress {
      position: absolute;
      bottom: 4px;
      left: 4px;
      right: 4px;
      height: 4px;
      background: rgba(0,0,0,0.3);
      border-radius: 2px;
    }
    
    .land-progress-fill {
      height: 100%;
      border-radius: 2px;
      background: var(--success);
    }
    
    /* 表格 */
    .table-container {
      overflow-x: auto;
    }
    
    table {
      width: 100%;
      border-collapse: collapse;
    }
    
    th, td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }
    
    th {
      background: var(--bg-tertiary);
      font-weight: 600;
      color: var(--text-secondary);
      font-size: 0.85rem;
      text-transform: uppercase;
    }
    
    tr:hover td {
      background: var(--bg-tertiary);
    }
    
    /* 表单 */
    .form-group {
      margin-bottom: 16px;
    }
    
    .form-label {
      display: block;
      margin-bottom: 6px;
      font-weight: 500;
      color: var(--text-secondary);
    }
    
    .form-input, .form-select, .form-textarea {
      width: 100%;
      padding: 10px 14px;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text-primary);
      font-size: 0.95rem;
      transition: all 0.2s;
    }
    
    .form-input:focus, .form-select:focus, .form-textarea:focus {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(88, 166, 255, 0.1);
    }
    
    .form-textarea {
      min-height: 100px;
      resize: vertical;
      font-family: 'Consolas', 'Monaco', monospace;
    }
    
    /* 登录区域 */
    .login-section {
      text-align: center;
      padding: 40px 20px;
    }
    
    .qr-container {
      background: #fff;
      padding: 16px;
      border-radius: 12px;
      display: inline-block;
      margin: 20px 0;
    }
    
    .qr-container img {
      display: block;
      max-width: 200px;
    }
    
    /* 状态指示器 */
    .status-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.85rem;
    }
    
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    
    .status-dot.connected { background: var(--success); }
    .status-dot.disconnected { background: var(--danger); }
    .status-dot.connecting { background: var(--warning); animation: blink 1s infinite; }
    
    @keyframes blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }
    
    /* 提醒列表 */
    .reminder-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px;
      background: var(--bg-tertiary);
      border-radius: 8px;
      margin-bottom: 8px;
    }
    
    .reminder-crop {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .reminder-time {
      font-size: 0.85rem;
      color: var(--text-secondary);
    }
    
    /* 好友列表 */
    .friend-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px;
      background: var(--bg-tertiary);
      border-radius: 8px;
      margin-bottom: 8px;
    }
    
    .friend-info {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    
    .friend-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--accent);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: #fff;
    }
    
    /* 标签 */
    .tag {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    
    .tag-normal { background: var(--accent); color: #fff; }
    .tag-rare { background: #9b59b6; color: #fff; }
    .tag-fast { background: var(--success); color: #fff; }
    .tag-red { background: #e74c3c; color: #fff; }
    .tag-black { background: #34495e; color: #fff; }
    .tag-gold { background: #f39c12; color: #fff; }
    
    /* 工具提示 */
    .tooltip {
      position: relative;
      display: inline-block;
    }
    
    .tooltip-text {
      visibility: hidden;
      background: var(--bg-primary);
      color: var(--text-primary);
      text-align: center;
      padding: 6px 10px;
      border-radius: 6px;
      position: absolute;
      z-index: 1;
      bottom: 125%;
      left: 50%;
      transform: translateX(-50%);
      font-size: 0.75rem;
      white-space: nowrap;
      border: 1px solid var(--border);
    }
    
    .tooltip:hover .tooltip-text {
      visibility: visible;
    }
    
    /* 倒计时 */
    .countdown {
      font-family: 'Consolas', monospace;
      font-size: 1.1rem;
      color: var(--warning);
    }
    
    /* 消息提示 */
    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: var(--bg-secondary);
      border: 1px solid var(--border);
      padding: 14px 20px;
      border-radius: 10px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.4);
      z-index: 1000;
      animation: slideIn 0.3s ease;
    }
    
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    
    .toast.success { border-left: 4px solid var(--success); }
    .toast.error { border-left: 4px solid var(--danger); }
    .toast.warning { border-left: 4px solid var(--warning); }
    
    /* 加载动画 */
    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px;
    }
    
    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid var(--bg-tertiary);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    
    /* 响应式 */
    @media (max-width: 768px) {
      .header {
        flex-direction: column;
        gap: 12px;
        text-align: center;
      }
      
      .tabs {
        justify-content: flex-start;
        padding-bottom: 8px;
      }
      
      .tab-btn {
        padding: 8px 14px;
        font-size: 0.85rem;
      }
      
      .land-grid {
        grid-template-columns: repeat(4, 1fr);
      }
      
      .grid-2, .grid-3, .grid-4 {
        grid-template-columns: 1fr;
      }
    }
    
    /* 开关 */
    .switch {
      position: relative;
      width: 48px;
      height: 24px;
      background: var(--bg-tertiary);
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.3s;
    }
    
    .switch.active {
      background: var(--success);
    }
    
    .switch::after {
      content: '';
      position: absolute;
      width: 20px;
      height: 20px;
      background: #fff;
      border-radius: 50%;
      top: 2px;
      left: 2px;
      transition: all 0.3s;
    }
    
    .switch.active::after {
      left: 26px;
    }
    
    /* 分隔线 */
    .divider {
      height: 1px;
      background: var(--border);
      margin: 16px 0;
    }
    
    /* 空状态 */
    .empty-state {
      text-align: center;
      padding: 60px 20px;
      color: var(--text-muted);
    }
    
    .empty-state-icon {
      font-size: 4rem;
      margin-bottom: 16px;
      opacity: 0.3;
    }
  </style>
</head>
<body>
  <div id="app">
    <!-- 顶部导航 -->
    <header class="header">
      <div class="logo">
        <span>🍀</span>
        <span>QQ农场助手</span>
      </div>
      <div class="user-info">
        <span id="user-display">未登录</span>
        <span id="login-badge" class="badge offline">离线</span>
        <button id="logout-btn" class="btn btn-secondary btn-sm" style="display:none;">退出</button>
      </div>
    </header>
    
    <div class="container">
      <!-- Tab 导航 -->
      <div class="tabs">
        <button class="tab-btn active" data-tab="monitor">📊 监控台</button>
        <button class="tab-btn" data-tab="encyclopedia">🌾 农场百科</button>
        <button class="tab-btn" data-tab="calculator">🧮 收益计算</button>
        <button class="tab-btn" data-tab="strategy">📋 种植策略</button>
        <button class="tab-btn" data-tab="real">🔗 真实模式</button>
        <button class="tab-btn" data-tab="protocol">⚙️ 协议版</button>
      </div>
      
      <!-- Tab 1: 监控台 -->
      <div id="tab-monitor" class="tab-content active">
        <div class="grid grid-4">
          <div class="stat-card">
            <div class="stat-icon">💰</div>
            <div class="stat-value" id="stat-gold">0</div>
            <div class="stat-label">金币</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">⭐</div>
            <div class="stat-value" id="stat-exp">0</div>
            <div class="stat-label">经验</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">🎯</div>
            <div class="stat-value" id="stat-level">1</div>
            <div class="stat-label">等级</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">🎟️</div>
            <div class="stat-value" id="stat-voucher">0</div>
            <div class="stat-label">点券</div>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <div class="card-header">
            <div class="card-title">🌱 我的农场</div>
            <button class="btn btn-primary btn-sm" id="refresh-farm">🔄 刷新</button>
          </div>
          <div class="land-grid" id="land-grid">
            <!-- 动态生成 -->
          </div>
        </div>
        
        <div class="grid grid-2" style="margin-top: 20px;">
          <div class="card">
            <div class="card-header">
              <div class="card-title">⏰ 收获提醒</div>
              <button class="btn btn-secondary btn-sm" id="add-reminder">+ 添加</button>
            </div>
            <div id="reminders-list">
              <div class="empty-state">
                <div class="empty-state-icon">⏰</div>
                <p>暂无提醒</p>
              </div>
            </div>
          </div>
          
          <div class="card">
            <div class="card-header">
              <div class="card-title">👥 好友可偷</div>
              <button class="btn btn-secondary btn-sm" id="refresh-friends">🔄 刷新</button>
            </div>
            <div id="friends-list">
              <div class="loading"><div class="spinner"></div></div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Tab 2: 农场百科 -->
      <div id="tab-encyclopedia" class="tab-content">
        <div class="card">
          <div class="card-header">
            <div class="card-title">📚 作物数据库</div>
            <div>
              <select class="form-select" id="crop-filter" style="width: auto;">
                <option value="all">全部作物</option>
                <option value="普通">普通作物</option>
                <option value="稀有">稀有作物</option>
                <option value="快速">快速作物</option>
                <option value="红土地">红土地</option>
                <option value="黑土地">黑土地</option>
                <option value="金土地">金土地</option>
              </select>
            </div>
          </div>
          <div class="grid grid-3" id="crops-grid">
            <div class="loading"><div class="spinner"></div></div>
          </div>
        </div>
        
        <div class="grid grid-2" style="margin-top: 20px;">
          <div class="card">
            <div class="card-title">🌍 土地类型</div>
            <div class="divider"></div>
            <div id="land-types">
              <div class="loading"><div class="spinner"></div></div>
            </div>
          </div>
          
          <div class="card">
            <div class="card-title">🧪 化肥类型</div>
            <div class="divider"></div>
            <div id="fertilizer-types">
              <div class="loading"><div class="spinner"></div></div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Tab 3: 收益计算 -->
      <div id="tab-calculator" class="tab-content">
        <div class="grid grid-2">
          <div class="card">
            <div class="card-title">🧮 收益计算器</div>
            <div class="divider"></div>
            <div class="form-group">
              <label class="form-label">选择作物</label>
              <select class="form-select" id="calc-crop">
                <option value="">请选择作物...</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">土地类型</label>
              <select class="form-select" id="calc-land">
                <option value="normal">普通土地</option>
                <option value="red">红土地</option>
                <option value="black">黑土地</option>
                <option value="gold">金土地</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">化肥类型</label>
              <select class="form-select" id="calc-fertilizer">
                <option value="none">不使用化肥</option>
                <option value="basic">普通化肥 (+30%速度)</option>
                <option value="organic">有机化肥 (+50%经验)</option>
                <option value="premium">高级化肥 (+50%速度+双倍经验)</option>
              </select>
            </div>
            <button class="btn btn-primary" id="calc-btn" style="width: 100%;">📊 计算收益</button>
          </div>
          
          <div class="card">
            <div class="card-title">📈 计算结果</div>
            <div class="divider"></div>
            <div id="calc-result">
              <div class="empty-state">
                <div class="empty-state-icon">📊</div>
                <p>选择作物后点击计算</p>
              </div>
            </div>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <div class="card-header">
            <div class="card-title">🏆 收益排行榜</div>
            <div>
              <select class="form-select" id="rank-filter" style="width: auto;">
                <option value="gold">按金币/小时</option>
                <option value="exp">按经验/小时</option>
              </select>
            </div>
          </div>
          <div class="table-container">
            <table id="ranking-table">
              <thead>
                <tr>
                  <th>排名</th>
                  <th>作物</th>
                  <th>成本</th>
                  <th>收益</th>
                  <th>时间</th>
                  <th>金币/时</th>
                  <th>经验/时</th>
                  <th>ROI</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colspan="8" style="text-align:center;">点击计算后显示</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
      <!-- Tab 4: 种植策略 -->
      <div id="tab-strategy" class="tab-content">
        <div class="card">
          <div class="card-header">
            <div class="card-title">🎯 智能推荐</div>
          </div>
          <div id="strategy-content">
            <div class="grid grid-3">
              <div class="stat-card" style="text-align: left;">
                <div style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 8px;">💰 最高收益推荐</div>
                <div style="font-size: 2rem; margin-bottom: 4px;">🍇</div>
                <div style="font-size: 1.2rem; font-weight: 600;">葡萄</div>
                <div style="font-size: 0.85rem; color: var(--success);">+280金币/次 · 14小时</div>
              </div>
              <div class="stat-card" style="text-align: left;">
                <div style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 8px;">⭐ 最高经验推荐</div>
                <div style="font-size: 2rem; margin-bottom: 4px;">🍄</div>
                <div style="font-size: 1.2rem; font-weight: 600;">灵芝</div>
                <div style="font-size: 0.85rem; color: var(--accent);">+160经验/次 · 25小时</div>
              </div>
              <div class="stat-card" style="text-align: left;">
                <div style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 8px;">⚡ 快速周转推荐</div>
                <div style="font-size: 2rem; margin-bottom: 4px;">🥕</div>
                <div style="font-size: 1.2rem; font-weight: 600;">萝卜</div>
                <div style="font-size: 0.85rem; color: var(--warning);">1小时成熟 · 快速回笼</div>
              </div>
            </div>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <div class="card-title">💡 种植建议</div>
          <div class="divider"></div>
          <div style="line-height: 1.8;">
            <p><strong>新手阶段 (1-20级)：</strong>优先种植萝卜、白菜等快速作物，快速积累经验和金币。</p>
            <p><strong>中级阶段 (20-50级)：</strong>种植玉米、土豆、草莓等中等周期作物，平衡收益和经验。</p>
            <p><strong>高级阶段 (50级+)：</strong>种植葡萄、桃子、人参等高价值作物，最大化收益。</p>
            <p><strong>稀有土地：</strong>红土地/黑土地/金土地可种植特殊作物，收益更高但成本也更高。</p>
          </div>
        </div>
      </div>
      
      <!-- Tab 5: 真实模式 -->
      <div id="tab-real" class="tab-content">
        <div class="card">
          <div class="card-header">
            <div class="card-title">🔗 真实模式登录</div>
            <div id="mode-indicator" class="status-indicator">
              <span class="status-dot disconnected"></span>
              <span>模拟模式</span>
            </div>
          </div>
          
          <div class="grid grid-2">
            <div>
              <h4 style="margin-bottom: 12px;">📱 微信扫码登录</h4>
              <div class="login-section" id="wechat-login">
                <button class="btn btn-success" id="gen-wechat-qr">生成微信二维码</button>
                <div id="wechat-qr-container" style="margin-top: 16px;"></div>
              </div>
            </div>
            
            <div>
              <h4 style="margin-bottom: 12px;">💬 QQ扫码登录</h4>
              <div class="login-section" id="qq-login">
                <button class="btn btn-primary" id="gen-qq-qr">生成QQ二维码</button>
                <div id="qq-qr-container" style="margin-top: 16px;"></div>
              </div>
            </div>
          </div>
          
          <div class="divider"></div>
          
          <div class="form-group">
            <label class="form-label">🔑 手动输入 Cookie（高级用户）</label>
            <textarea class="form-textarea" id="cookie-input" placeholder="粘贴从浏览器获取的 Cookie..."></textarea>
            <button class="btn btn-secondary" id="submit-cookie" style="margin-top: 8px;">提交 Cookie</button>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <div class="card-title">⚙️ 自动化设置</div>
          <div class="divider"></div>
          <div class="grid grid-2">
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-tertiary); border-radius: 8px;">
              <span>🔄 自动收获</span>
              <div class="switch" id="auto-harvest"></div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-tertiary); border-radius: 8px;">
              <span>💧 自动浇水</span>
              <div class="switch" id="auto-water"></div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-tertiary); border-radius: 8px;">
              <span>🌱 自动种植</span>
              <div class="switch" id="auto-plant"></div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-tertiary); border-radius: 8px;">
              <span>👀 自动偷菜</span>
              <div class="switch" id="auto-steal"></div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Tab 6: 协议版 -->
      <div id="tab-protocol" class="tab-content">
        <div class="card">
          <div class="card-header">
            <div class="card-title">⚙️ WebSocket 状态</div>
          </div>
          <div class="grid grid-2">
            <div>
              <h4 style="margin-bottom: 12px;">🔴 QQ Keeper</h4>
              <div id="qq-keeper-status" class="status-indicator">
                <span class="status-dot disconnected"></span>
                <span>未连接</span>
              </div>
              <div style="margin-top: 12px; font-size: 0.85rem; color: var(--text-secondary);">
                地址: <code id="qq-keeper-url">http://localhost:4000</code>
              </div>
            </div>
            <div>
              <h4 style="margin-bottom: 12px;">🟢 微信 Keeper</h4>
              <div id="wx-keeper-status" class="status-indicator">
                <span class="status-dot disconnected"></span>
                <span>未连接</span>
              </div>
              <div style="margin-top: 12px; font-size: 0.85rem; color: var(--text-secondary);">
                地址: <code id="wx-keeper-url">http://localhost:4001</code>
              </div>
            </div>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <div class="card-title">📡 消息日志</div>
          <div class="divider"></div>
          <div id="message-log" style="background: var(--bg-primary); padding: 12px; border-radius: 8px; max-height: 300px; overflow-y: auto; font-family: monospace; font-size: 0.8rem;">
            <div style="color: var(--text-muted);">等待消息...</div>
          </div>
        </div>
      </div>
    </div>
  </div>
  
  <script>
    // ==================== 应用状态 ====================
    const state = {
      isLoggedIn: false,
      user: null,
      farmData: null,
      crops: [],
      landTypes: [],
      fertilizerTypes: [],
      reminders: [],
      autoConfig: {
        autoHarvest: false,
        autoWater: false,
        autoPlant: false,
        autoSteal: false
      }
    };
    
    // ==================== API 调用 ====================
    const api = {
      async get(url) {
        const res = await fetch(url);
        return res.json();
      },
      
      async post(url, data = {}) {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        return res.json();
      },
      
      async delete(url) {
        const res = await fetch(url, { method: 'DELETE' });
        return res.json();
      }
    };
    
    // ==================== 工具函数 ====================
    function formatNumber(num) {
      return num ? num.toLocaleString() : '0';
    }
    
    function formatTime(ms) {
      if (ms <= 0) return '已成熟';
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      if (h > 0) return h + '时' + m + '分';
      if (m > 0) return m + '分' + s + '秒';
      return s + '秒';
    }
    
    function showToast(message, type = 'success') {
      const toast = document.createElement('div');
      toast.className = 'toast ' + type;
      toast.textContent = message;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3000);
    }
    
    // ==================== Tab 切换 ====================
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
      });
    });
    
    // ==================== 初始化 ====================
    async function init() {
      await Promise.all([
        loadCropsData(),
        checkLoginStatus(),
        loadKeeperStatus()
      ]);
    }
    
    // 加载作物数据
    async function loadCropsData() {
      try {
        const data = await api.get('/api/crops');
        state.crops = data.crops;
        state.landTypes = data.landTypes;
        state.fertilizerTypes = data.fertilizerTypes;
        
        renderCropsGrid();
        renderLandTypes();
        renderFertilizerTypes();
        populateCropSelect();
      } catch (err) {
        console.error('加载作物数据失败:', err);
      }
    }
    
    // 渲染作物网格
    function renderCropsGrid(filter = 'all') {
      const grid = document.getElementById('crops-grid');
      const filtered = filter === 'all' ? state.crops : state.crops.filter(c => c.category === filter);
      
      grid.innerHTML = filtered.map(crop => \`
        <div class="crop-card" onclick="selectCrop(\${crop.id})">
          <div class="crop-icon" style="color: \${crop.color}">\${crop.icon}</div>
          <div class="crop-info">
            <div class="crop-name">\${crop.name}</div>
            <div class="crop-meta">
              💰 \${crop.baseGold} · ⭐ \${crop.baseExp} · ⏱️ \${crop.growthMinutes}分钟
            </div>
            <span class="tag tag-\${crop.category === '普通' ? 'normal' : crop.category === '稀有' ? 'rare' : crop.category === '快速' ? 'fast' : crop.category === '红土地' ? 'red' : crop.category === '黑土地' ? 'black' : 'gold'}">\${crop.category}</span>
          </div>
        </div>
      \`).join('');
    }
    
    // 渲染土地类型
    function renderLandTypes() {
      const container = document.getElementById('land-types');
      container.innerHTML = state.landTypes.map(land => \`
        <div style="display: flex; align-items: center; gap: 12px; padding: 10px; background: var(--bg-secondary); border-radius: 8px; margin-bottom: 8px;">
          <div style="width: 32px; height: 32px; background: \${land.color}; border-radius: 6px;"></div>
          <div>
            <div style="font-weight: 600;">\${land.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-secondary);">化肥效果: ×\${land.fertilizerEffect} · 经验加成: +\${(land.expBonus * 100).toFixed(0)}%</div>
          </div>
        </div>
      \`).join('');
    }
    
    // 渲染化肥类型
    function renderFertilizerTypes() {
      const container = document.getElementById('fertilizer-types');
      container.innerHTML = state.fertilizerTypes.map(fert => \`
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px; background: var(--bg-secondary); border-radius: 8px; margin-bottom: 8px;">
          <div>
            <div style="font-weight: 600;">\${fert.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-secondary);">\${fert.desc}</div>
          </div>
          <div style="font-weight: 600; color: var(--warning);">💰 \${fert.cost}</div>
        </div>
      \`).join('');
    }
    
    // 填充作物选择框
    function populateCropSelect() {
      const select = document.getElementById('calc-crop');
      select.innerHTML = '<option value="">请选择作物...</option>' + 
        state.crops.map(crop => \`<option value="\${crop.id}">\${crop.icon} \${crop.name}</option>\`).join('');
    }
    
    // 作物筛选
    document.getElementById('crop-filter').addEventListener('change', (e) => {
      renderCropsGrid(e.target.value);
    });
    
    // 选择作物（用于计算器）
    function selectCrop(cropId) {
      document.getElementById('calc-crop').value = cropId;
      document.querySelector('[data-tab="calculator"]').click();
    }
    
    // ==================== 登录状态 ====================
    async function checkLoginStatus() {
      try {
        const data = await api.get('/api/login/status');
        state.isLoggedIn = data.isLoggedIn;
        
        if (data.isLoggedIn) {
          state.user = {
            uin: data.uin,
            nickName: data.nickName,
            loginMethod: data.loginMethod
          };
          
          document.getElementById('user-display').textContent = data.nickName;
          document.getElementById('login-badge').textContent = '在线';
          document.getElementById('login-badge').className = 'badge online';
          document.getElementById('logout-btn').style.display = 'inline-flex';
          
          await loadFarmData();
        }
      } catch (err) {
        console.error('检查登录状态失败:', err);
      }
    }
    
    // 登出
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await api.post('/api/logout');
      location.reload();
    });
    
    // ==================== 农场数据 ====================
    async function loadFarmData() {
      try {
        const data = await api.get('/api/farm/data');
        state.farmData = data;
        
        updateStats(data.user);
        renderLandGrid(data.farm.crops);
      } catch (err) {
        console.error('加载农场数据失败:', err);
      }
    }
    
    // 更新统计数据
    function updateStats(user) {
      document.getElementById('stat-gold').textContent = formatNumber(user.gold);
      document.getElementById('stat-exp').textContent = formatNumber(user.exp);
      document.getElementById('stat-level').textContent = user.level;
      document.getElementById('stat-voucher').textContent = formatNumber(user.voucher);
    }
    
    // 渲染土地网格
    function renderLandGrid(crops) {
      const grid = document.getElementById('land-grid');
      grid.innerHTML = crops.map(crop => \`
        <div class="land-cell \${crop.status === 'ready' ? 'ready' : ''}" title="\${crop.cropName} - \${crop.remainingText}">
          <div class="land-icon">\${crop.icon}</div>
          <div class="land-progress">
            <div class="land-progress-fill" style="width: \${crop.progress}%; background: \${crop.color};"></div>
          </div>
        </div>
      \`).join('');
    }
    
    // 刷新农场
    document.getElementById('refresh-farm').addEventListener('click', async () => {
      await loadFarmData();
      showToast('农场数据已刷新');
    });
    
    // ==================== 收益计算 ====================
    document.getElementById('calc-btn').addEventListener('click', async () => {
      const cropId = document.getElementById('calc-crop').value;
      const landType = document.getElementById('calc-land').value;
      const fertilizerId = document.getElementById('calc-fertilizer').value;
      
      if (!cropId) {
        showToast('请选择作物', 'warning');
        return;
      }
      
      try {
        const result = await api.post('/api/crops/calculate', { cropId, landType, fertilizerId });
        renderCalcResult(result);
        
        // 加载排行榜
        const ranking = await api.post('/api/crops/ranking', { landType, fertilizerId });
        renderRankingTable(ranking);
      } catch (err) {
        showToast('计算失败: ' + err.message, 'error');
      }
    });
    
    // 渲染计算结果
    function renderCalcResult(data) {
      const container = document.getElementById('calc-result');
      const r = data.result;
      
      container.innerHTML = \`
        <div class="grid grid-2" style="gap: 12px;">
          <div class="stat-card">
            <div style="font-size: 0.85rem; color: var(--text-secondary);">净利润</div>
            <div style="font-size: 1.5rem; font-weight: 700; color: \${r.netProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">
              \${r.netProfit >= 0 ? '+' : ''}\${r.netProfit} 💰
            </div>
          </div>
          <div class="stat-card">
            <div style="font-size: 0.85rem; color: var(--text-secondary);">获得经验</div>
            <div style="font-size: 1.5rem; font-weight: 700; color: var(--accent);">+\${r.totalExp} ⭐</div>
          </div>
        </div>
        <div class="divider"></div>
        <div style="font-size: 0.9rem; line-height: 1.8;">
          <p><strong>生长周期:</strong> \${r.growthMinutes} 分钟</p>
          <p><strong>总成本:</strong> \${r.totalCost} 金币</p>
          <p><strong>金币效率:</strong> \${r.goldPerHour} 金币/小时</p>
          <p><strong>经验效率:</strong> \${r.expPerHour} 经验/小时</p>
          <p><strong>投资回报率:</strong> \${r.ROI}%</p>
        </div>
      \`;
    }
    
    // 渲染排行榜
    function renderRankingTable(data) {
      const tbody = document.querySelector('#ranking-table tbody');
      const sortBy = document.getElementById('rank-filter').value;
      const sorted = sortBy === 'exp' ? data.expRank : data.goldRank;
      
      tbody.innerHTML = sorted.map((crop, i) => \`
        <tr>
          <td><strong>#\${i + 1}</strong></td>
          <td>\${crop.icon} \${crop.name}</td>
          <td>\${crop.totalCost}</td>
          <td>\${crop.netProfit}</td>
          <td>\${crop.growthMinutes}分</td>
          <td style="color: var(--success);">\${crop.goldPerHour}</td>
          <td style="color: var(--accent);">\${crop.expPerHour}</td>
          <td>\${crop.ROI}%</td>
        </tr>
      \`).join('');
    }
    
    // ==================== 好友可偷 ====================
    async function loadFriendsAlerts() {
      try {
        const data = await api.get('/api/friends/alerts');
        renderFriendsList(data.friends);
      } catch (err) {
        console.error('加载好友列表失败:', err);
      }
    }
    
    function renderFriendsList(friends) {
      const container = document.getElementById('friends-list');
      
      if (friends.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div><p>暂无可偷好友</p></div>';
        return;
      }
      
      container.innerHTML = friends.slice(0, 5).map(friend => \`
        <div class="friend-item">
          <div class="friend-info">
            <div class="friend-avatar">\${friend.nickName[0]}</div>
            <div>
              <div style="font-weight: 600;">\${friend.nickName}</div>
              <div style="font-size: 0.8rem; color: var(--text-secondary);">\${friend.icon} \${friend.cropName} · \${friend.remainingText}</div>
            </div>
          </div>
          \${friend.canSteal ? '<button class="btn btn-success btn-sm">偷菜</button>' : '<span style="color: var(--text-muted); font-size: 0.85rem;">等待中</span>'}
        </div>
      \`).join('');
    }
    
    document.getElementById('refresh-friends').addEventListener('click', async () => {
      await loadFriendsAlerts();
      showToast('好友列表已刷新');
    });
    
    // ==================== 微信登录 ====================
    document.getElementById('gen-wechat-qr').addEventListener('click', async () => {
      try {
        const data = await api.post('/api/wechat/qr/generate');
        if (data.success) {
          const container = document.getElementById('wechat-qr-container');
          container.innerHTML = \`
            <div class="qr-container">
              <img src="\${data.qrCode.dataUri}" alt="微信扫码登录">
            </div>
            <p style="margin-top: 12px; font-size: 0.85rem; color: var(--text-secondary);">请使用微信扫码授权</p>
          \`;
          
          // 轮询检查状态
          pollWeChatLogin(data.qrCode.sceneId);
        }
      } catch (err) {
        showToast('生成二维码失败', 'error');
      }
    });
    
    async function pollWeChatLogin(sceneId) {
      const maxAttempts = 30;
      let attempts = 0;
      
      const poll = async () => {
        if (attempts >= maxAttempts) {
          showToast('二维码已过期，请重新生成', 'warning');
          return;
        }
        
        try {
          const data = await api.get('/api/wechat/qr/status?sceneId=' + sceneId);
          
          if (data.status === 'confirmed') {
            showToast('登录成功！', 'success');
            setTimeout(() => location.reload(), 1000);
            return;
          }
          
          if (data.status === 'expired') {
            showToast('二维码已过期', 'warning');
            return;
          }
          
          attempts++;
          setTimeout(poll, 2000);
        } catch (err) {
          setTimeout(poll, 2000);
        }
      };
      
      poll();
    }
    
    // ==================== QQ登录 ====================
    document.getElementById('gen-qq-qr').addEventListener('click', async () => {
      try {
        const data = await api.post('/api/qq/qr/generate');
        if (data.success) {
          const container = document.getElementById('qq-qr-container');
          container.innerHTML = \`
            <div class="qr-container">
              <img src="\${data.dataUri}" alt="QQ扫码登录">
            </div>
            <p style="margin-top: 12px; font-size: 0.85rem; color: var(--text-secondary);">请使用QQ扫码登录</p>
          \`;
          
          // 轮询检查状态
          pollQQLogin(data.sig, data.cookies);
        }
      } catch (err) {
        showToast('生成二维码失败', 'error');
      }
    });
    
    async function pollQQLogin(sig, cookies) {
      const maxAttempts = 60;
      let attempts = 0;
      
      const poll = async () => {
        if (attempts >= maxAttempts) {
          showToast('二维码已过期，请重新生成', 'warning');
          return;
        }
        
        try {
          const data = await api.post('/api/qq/qr/check', { sig, cookies });
          
          if (data.success) {
            showToast('登录成功！欢迎 ' + data.nickName, 'success');
            setTimeout(() => location.reload(), 1000);
            return;
          }
          
          if (data.status === 'expired') {
            showToast('二维码已过期', 'warning');
            return;
          }
          
          attempts++;
          setTimeout(poll, 2000);
        } catch (err) {
          setTimeout(poll, 2000);
        }
      };
      
      poll();
    }
    
    // ==================== Cookie 提交 ====================
    document.getElementById('submit-cookie').addEventListener('click', async () => {
      const cookie = document.getElementById('cookie-input').value.trim();
      if (!cookie) {
        showToast('请输入 Cookie', 'warning');
        return;
      }
      
      try {
        // 尝试微信 Token 方式
        const data = await api.post('/api/wechat/token/submit', { token: cookie });
        if (data.success) {
          showToast('Cookie 提交成功！', 'success');
          setTimeout(() => location.reload(), 1000);
        }
      } catch (err) {
        showToast('提交失败: ' + err.message, 'error');
      }
    });
    
    // ==================== Keeper 状态 ====================
    async function loadKeeperStatus() {
      try {
        const data = await api.get('/api/keeper/status');
        
        // QQ Keeper
        const qqStatus = document.getElementById('qq-keeper-status');
        if (data.qq.connected) {
          qqStatus.innerHTML = '<span class="status-dot connected"></span><span>已连接</span>';
        } else {
          qqStatus.innerHTML = '<span class="status-dot disconnected"></span><span>未连接</span>';
        }
        document.getElementById('qq-keeper-url').textContent = data.qq.url || 'http://localhost:4000';
        
        // WX Keeper
        const wxStatus = document.getElementById('wx-keeper-status');
        if (data.wx.connected) {
          wxStatus.innerHTML = '<span class="status-dot connected"></span><span>已连接</span>';
        } else {
          wxStatus.innerHTML = '<span class="status-dot disconnected"></span><span>未连接</span>';
        }
        document.getElementById('wx-keeper-url').textContent = data.wx.url || 'http://localhost:4001';
      } catch (err) {
        console.error('加载 Keeper 状态失败:', err);
      }
    }
    
    // ==================== 自动化开关 ====================
    document.querySelectorAll('.switch').forEach(switchEl => {
      switchEl.addEventListener('click', async () => {
        const id = switchEl.id;
        const isActive = switchEl.classList.toggle('active');
        
        const modeMap = {
          'auto-harvest': 'autoHarvest',
          'auto-water': 'autoWater',
          'auto-plant': 'autoPlant',
          'auto-steal': 'autoSteal'
        };
        
        const mode = modeMap[id];
        if (mode) {
          try {
            await api.post('/api/auto/toggle', { enabled: isActive, mode });
            showToast(isActive ? '已开启' : '已关闭');
          } catch (err) {
            switchEl.classList.toggle('active');
            showToast('操作失败', 'error');
          }
        }
      });
    });
    
    // ==================== 调试登录 ====================
    async function debugLogin() {
      await api.post('/api/debug/login', {
        uin: '10001',
        nickName: '测试玩家',
        loginMethod: 'wechat'
      });
      showToast('模拟登录成功');
      setTimeout(() => location.reload(), 500);
    }
    
    // 添加调试按钮（开发模式）
    if (location.hostname === 'localhost') {
      const debugBtn = document.createElement('button');
      debugBtn.className = 'btn btn-secondary btn-sm';
      debugBtn.textContent = '🧪 调试登录';
      debugBtn.onclick = debugLogin;
      debugBtn.style.marginLeft = '8px';
      document.querySelector('.user-info').appendChild(debugBtn);
    }
    
    // ==================== 启动 ====================
    init();
    
    // 定时刷新
    setInterval(() => {
      if (state.isLoggedIn) {
        loadFarmData();
        loadFriendsAlerts();
      }
    }, 30000);
  </script>
</body>
</html>`;

const targetPath = path.join(__dirname, 'index.html');

try {
  fs.writeFileSync(targetPath, html, 'utf8');
  
  const stats = fs.statSync(targetPath);
  const content = fs.readFileSync(targetPath, 'utf8');
  
  console.log('');
  console.log('✅ index.html 生成成功！');
  console.log(`📄 路径: ${targetPath}`);
  console.log(`📊 文件大小: ${stats.size.toLocaleString()} 字节`);
  console.log('');
  console.log('🔍 中文字符检查:');
  console.log('  - 监控台:', content.includes('监控台') ? '✅' : '❌');
  console.log('  - 农场百科:', content.includes('农场百科') ? '✅' : '❌');
  console.log('  - 收益计算:', content.includes('收益计算') ? '✅' : '❌');
  console.log('  - 种植策略:', content.includes('种植策略') ? '✅' : '❌');
  console.log('  - 真实模式:', content.includes('真实模式') ? '✅' : '❌');
  console.log('  - 协议版:', content.includes('协议版') ? '✅' : '❌');
  console.log('');
  console.log('🔍 Emoji 检查:');
  console.log('  - 🍀:', content.includes('🍀') ? '✅' : '❌');
  console.log('  - 📊:', content.includes('📊') ? '✅' : '❌');
  console.log('  - 🌾:', content.includes('🌾') ? '✅' : '❌');
  console.log('  - 🧮:', content.includes('🧮') ? '✅' : '❌');
  console.log('  - 📋:', content.includes('📋') ? '✅' : '❌');
  console.log('  - 🔗:', content.includes('🔗') ? '✅' : '❌');
  console.log('  - ⚙️:', content.includes('⚙️') ? '✅' : '❌');
  console.log('');
  
} catch (err) {
  console.error('❌ 生成失败:', err.message);
  process.exit(1);
}
