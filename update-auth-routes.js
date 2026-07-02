// 更新 server.js - 替换 QQ 扫码登录为 Cookie 注入方式
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server.js');
let content = fs.readFileSync(filePath, 'utf8');
if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);

// 新的 QQ 认证路由（Cookie 注入 + OAuth 说明）
const newAuthRoutes = `// ==================== QQ 认证路由（Cookie 注入 + OAuth）====================
const { verifyCookie, getQQOAuthUrl } = require('./src/auth');

// 当前登录会话（内存存储）
let currentLogin = null;

// 获取登录状态
app.get('/api/auth/status', (req, res) => {
  res.json({
    loggedIn: !!currentLogin,
    uin: currentLogin?.uin || null,
    nickName: currentLogin?.nickName || null,
    loginMethod: currentLogin?.loginMethod || null,
  });
});

// 获取 Cookie 注入说明
app.get('/api/auth/qq-qr', (req, res) => {
  res.json({
    success: false,
    error: 'QQ扫码登录已切换为 Cookie 注入方式',
    instruction: true,
    steps: [
      '1. 在浏览器打开 https://q.qq.com 或 https://nc.qq.com',
      '2. 使用 QQ 账号登录',
      '3. 按 F12 打开开发者工具 → Network（网络）',
      '4. 刷新页面，找到任意请求，查看 Request Headers 中的 Cookie',
      '5. 复制完整的 Cookie 值，粘贴到下方输入框',
      '6. 点击"注入登录"按钮',
    ],
    alternative: '如果配置了 QQ OAuth（需在 config.js 设置），可使用 OAuth 方式',
    oauthUrl: getQQOAuthUrl(),
  });
});

// Cookie 注入登录
app.post('/api/auth/cookie', async (req, res) => {
  try {
    const { cookie } = req.body;
    
    if (!cookie || !cookie.trim()) {
      return res.status(400).json({ success: false, error: '请提供 Cookie' });
    }

    const result = await verifyCookie(cookie.trim());
    
    if (!result.valid) {
      return res.status(400).json({ success: false, error: result.error });
    }

    // 保存登录状态
    currentLogin = {
      uin: result.uin,
      nickName: result.nickName,
      cookies: result.coins,
      loginMethod: result.loginMethod,
      loginAt: Date.now(),
      skey: result.skey,
      p_skey: result.p_skey,
      superkey: result.superkey,
    };

    console.log('[登录] Cookie 注入成功！QQ:', result.uin, result.nickName);
    res.json({
      success: true,
      uin: result.uin,
      nickName: result.nickName,
      message: '登录成功！欢迎 ' + result.nickName,
    });
  } catch (err) {
    console.error('[登录] Cookie 验证失败:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 检查扫码状态（兼容旧版前端，但返回说明）
app.get('/api/auth/qq-qr/check', (req, res) => {
  res.json({
    status: 'cookie_required',
    message: '请使用 Cookie 注入方式登录，访问 /api/auth/qq-qr 查看说明',
  });
});

// 退出登录
app.post('/api/auth/logout', (req, res) => {
  currentLogin = null;
  res.json({ success: true, message: '已退出登录' });
});

`;

const oldStart = '// QR 登录会话存储（内存）\nconst qqLoginSessions = new Map();\n\n// 生成真实 QQ 扫码二维码';
const oldEnd = '\n});\n\n\n// ==================== 挂载真实协议模式 ====================';

const oldBlockStart = content.indexOf(oldStart);
const oldBlockEnd = content.indexOf(oldEnd, oldBlockStart);

if (oldBlockStart === -1 || oldBlockEnd === -1) {
  console.log('Could not find exact block boundaries');
  console.log('Start index:', oldBlockStart, 'End index:', oldBlockEnd);
} else {
  const oldBlock = content.substring(oldBlockStart, oldBlockEnd + 3);
  content = content.substring(0, oldBlockStart) + newAuthRoutes + content.substring(oldBlockEnd + 3);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('✅ server.js 认证路由已更新');
}

// 验证
const verify = fs.readFileSync(filePath, 'utf8');
if (verify.includes('/api/auth/cookie')) {
  console.log('Verification: PASSED - Cookie 注入路由已添加');
} else {
  console.log('Verification: FAILED');
}
