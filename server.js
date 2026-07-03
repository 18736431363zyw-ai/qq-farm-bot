// ==================== 环境变量 ====================
require('dotenv').config();

// ==================== 依赖导入 ====================
const express = require('express');
const QRCode = require('qrcode');
const axios = require('axios');
const path = require('path');
let config;
try { config = require('./config'); } catch(e) { config = {}; }
const { generateQQQRCode, checkQQQRStatus } = require('./src/auth');
const { getQQFarmCodeByScan } = require('./src/qqQrLogin');

// ==================== Express 初始化 ====================
const app = express();
const server = require('http').createServer(app);

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => {
  if (req.url.endsWith('.html') || req.url === '/' || req.url === '') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
  }
  next();
});
app.use(express.json({ limit: '10mb' }));

// CORS 中间件（微信小程序需要）
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// ==================== 真实 QQ 扫码登录 ====================
// ==================== QQ 认证路由（Cookie 注入 + OAuth）====================
const { verifyCookie, getQQOAuthUrl } = require('./src/auth');

// 当前登录会话（内存存储）
let currentLogin = null;
const { setLogin, getLogin, clearLogin, isLoggedIn } = require('./auth-state');

// 获取登录状态
app.get('/api/auth/status', (req, res) => {
  res.json({
    loggedIn: !!currentLogin,
    uin: currentLogin?.uin || null,
    nickName: currentLogin?.nickName || null,
    loginMethod: currentLogin?.loginMethod || null,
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
    setLogin(currentLogin);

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

// 检查扫码状态（旧版兼容，无 sessionId）
app.get('/api/auth/qq-qr/check', (req, res) => {
  res.json({
    status: 'cookie_required',
    message: '请使用 QQ 开发者工具扫码登录（自动调用 /api/auth/qq-qr 生成带 sessionId 的二维码）',
  });
});

// 退出登录
app.post('/api/auth/logout', (req, res) => {
  currentLogin = null;
  clearLogin();
  res.json({ success: true, message: '已退出登录' });
});

;


// ==================== 挂载真实协议模式 ====================
let realModeMounted = false;
try { 
  const { registerRoutes } = require('./real-mode');
  if (typeof registerRoutes === 'function') {
    registerRoutes(app);
    realModeMounted = true;
    console.log('✅ 真实协议模式已挂载（/real/* 路由已注册）');
  } else {
    console.log('⚠️ real-mode.js 导出格式不正确');
  }
} catch (e) { 
  console.log('⚠️ 真实协议模式加载失败:', e.message);
}

// ==================== 微信扫码登录状态管理 ====================
const wechatQRStore = new Map();

function generateSceneId() {
  return 'farm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
}

// 清理过期的QR码（15分钟）
setInterval(() => {
  const now = Date.now();
  for (const [id, data] of wechatQRStore) {
    if (now - data.createdAt > 15 * 60 * 1000) {
      wechatQRStore.delete(id);
    }
  }
}, 60000);

// ==================== ws-keeper SSE 连接管理 ====================
let qqKeeperEvents = null;
let wxKeeperEvents = null;
let keeperMessages = [];

function connectToKeeperSSE(platform) {
  const baseUrl = platform === 'qq'
    ? (process.env.WS_KEEPER_QQ_URL || 'http://localhost:4000')
    : (process.env.WS_KEEPER_WX_URL || 'http://localhost:4001');

  const url = `${baseUrl}/events`;
  console.log(`[Keeper] 连接 ${platform} SSE: ${url}`);

  const eventSource = new (require('events').EventEmitter)();
  let stopped = false;

  function poll() {
    if (stopped) return;

    axios.get(url, { timeout: 30000 })
      .then(res => {
        if (res.data && res.data !== '{}') {
          try {
            const data = JSON.parse(res.data);
            if (platform === 'qq') {
              qqKeeperEvents = data;
            } else {
              wxKeeperEvents = data;
            }
            keeperMessages.push({
              platform,
              data,
              timestamp: Date.now()
            });
            if (keeperMessages.length > 100) {
              keeperMessages = keeperMessages.slice(-100);
            }
          } catch (e) {
            console.error(`[Keeper] ${platform} 解析失败:`, e.message);
          }
        }
        if (!stopped) {
          setTimeout(poll, 1000);
        }
      })
      .catch(err => {
        console.error(`[Keeper] ${platform} 连接失败:`, err.message);
        if (!stopped) {
          setTimeout(poll, 5000);
        }
      });
  }

  poll();

  return {
    stop: () => { stopped = true; },
    getStatus: () => ({ platform, connected: !stopped })
  };
}

// ==================== 农场数据管理 ====================
let farmState = {
  coins: 125680,
  level: 85,
  exp: 8750,
  nextLevelExp: 12000,
  autoHarvest: false,
  autoPlant: false,
  lastUpdate: Date.now()
};

const CROP_DB = {
  '1': { id: '1', name: '白萝卜', season: '春', growTime: 10, sellPrice: 95, seedPrice: 55, exp: 38 },
  '2': { id: '2', name: '茄子', season: '春', growTime: 14, sellPrice: 128, seedPrice: 75, exp: 50 },
  '3': { id: '3', name: '葫芦', season: '夏', growTime: 12, sellPrice: 168, seedPrice: 95, exp: 45 },
  '4': { id: '4', name: '草莓', season: '冬', growTime: 32, sellPrice: 35, seedPrice: 20, exp: 128 },
  '5': { id: '5', name: '西瓜', season: '夏', growTime: 40, sellPrice: 125, seedPrice: 80, exp: 145 },
  '6': { id: '6', name: '向日葵', season: '秋', growTime: 46, sellPrice: 82, seedPrice: 58, exp: 78 },
  '7': { id: '7', name: '水稻', season: '秋', growTime: 20, sellPrice: 58, seedPrice: 35, exp: 62 },
  '8': { id: '8', name: '辣椒', season: '夏', growTime: 28, sellPrice: 108, seedPrice: 68, exp: 95 },
  '9': { id: '9', name: '番茄', season: '夏', growTime: 16, sellPrice: 145, seedPrice: 85, exp: 55 },
  '10': { id: '10', name: '玉米', season: '秋', growTime: 24, sellPrice: 78, seedPrice: 48, exp: 42 },
  '11': { id: '11', name: '土豆', season: '春', growTime: 18, sellPrice: 88, seedPrice: 52, exp: 48 },
  '12': { id: '12', name: '南瓜', season: '秋', growTime: 36, sellPrice: 115, seedPrice: 72, exp: 88 }
};

let fields = [
  { id: 1, cropId: '1', cropName: '白萝卜', plantTime: Date.now() - 5 * 3600000, growTime: 10, status: 'growing', progress: 50 },
  { id: 2, cropId: '3', cropName: '葫芦', plantTime: Date.now() - 8 * 3600000, growTime: 12, status: 'growing', progress: 67 },
  { id: 3, cropId: null, cropName: null, plantTime: null, growTime: null, status: 'empty', progress: 0 },
  { id: 4, cropId: '5', cropName: '西瓜', plantTime: Date.now() - 39 * 3600000, growTime: 40, status: 'mature', progress: 100 },
  { id: 5, cropId: '2', cropName: '茄子', plantTime: Date.now() - 10 * 3600000, growTime: 14, status: 'growing', progress: 71 },
  { id: 6, cropId: null, cropName: null, plantTime: null, growTime: null, status: 'empty', progress: 0 }
];

// 自动收菜功能
setInterval(() => {
  if (!farmState.autoHarvest) return;

  const now = Date.now();
  let harvested = 0;

  fields.forEach(field => {
    if (field.status === 'mature') {
      const crop = CROP_DB[field.cropId];
      if (crop) {
        farmState.coins += crop.sellPrice;
        farmState.exp += crop.exp;
        harvested++;

        field.cropId = null;
        field.cropName = null;
        field.plantTime = null;
        field.growTime = null;
        field.status = 'empty';
        field.progress = 0;
      }
    }
  });

  if (harvested > 0) {
    console.log(`[Auto] 自动收获 ${harvested} 块地块`);
    farmState.lastUpdate = now;
  }
}, 60000);

// 自动播种功能
setInterval(() => {
  if (!farmState.autoPlant) return;

  const now = Date.now();
  let planted = 0;

  fields.forEach(field => {
    if (field.status === 'empty') {
      const cropIds = Object.keys(CROP_DB);
      const randomCropId = cropIds[Math.floor(Math.random() * cropIds.length)];
      const crop = CROP_DB[randomCropId];

      if (farmState.coins >= crop.seedPrice) {
        farmState.coins -= crop.seedPrice;
        field.cropId = crop.id;
        field.cropName = crop.name;
        field.plantTime = now;
        field.growTime = crop.growTime;
        field.status = 'growing';
        field.progress = 0;
        planted++;
      }
    }
  });

  if (planted > 0) {
    console.log(`[Auto] 自动播种 ${planted} 块地块`);
    farmState.lastUpdate = now;
  }
}, 120000);

// 更新作物生长进度
setInterval(() => {
  const now = Date.now();

  fields.forEach(field => {
    if (field.status === 'growing' && field.plantTime) {
      const elapsed = (now - field.plantTime) / 3600000; // 小时
      field.progress = Math.min(100, Math.floor((elapsed / field.growTime) * 100));

      if (field.progress >= 100) {
        field.status = 'mature';
      }
    }
  });
}, 60000);

// ==================== 好友提醒 ====================
let friendAlerts = [
  { id: 1, friendName: '张三', fieldId: 3, cropName: '草莓', readyTime: Date.now() + 2 * 3600000, notified: false },
  { id: 2, friendName: '李四', fieldId: 1, cropName: '白萝卜', readyTime: Date.now() + 30 * 60000, notified: false }
];

setInterval(() => {
  const now = Date.now();

  friendAlerts.forEach(alert => {
    if (!alert.notified && alert.readyTime <= now) {
      console.log(`[Alert] 好友 ${alert.friendName} 的 ${alert.cropName} 可以收获了！`);
      alert.notified = true;
    }
  });
}, 60000);

// ==================== API 路由 ====================

// 微信扫码 - 生成QR码
app.post('/api/wechat/qr/generate', async (req, res) => {
  try {
    const sceneId = generateSceneId();
    const protocol = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${config.port}`;
    const baseUrl = `${protocol}://${host}`;
    const qrUrl = `${baseUrl}/api/wechat/scan/${sceneId}`;

    const qrDataUri = await QRCode.toDataURL(qrUrl, {
      width: 300,
      margin: 2,
      color: { dark: '#07c160', light: '#ffffff' }
    });

    wechatQRStore.set(sceneId, {
      status: 'waiting',
      createdAt: Date.now(),
      confirmedAt: null,
      userData: null,
      qrUrl
    });

    console.log(`[WeChat] 生成QR码: ${sceneId}`);
    res.json({
      success: true,
      qrCode: { sceneId, url: qrUrl, dataUri: qrDataUri }
    });
  } catch (err) {
    console.error('[WeChat] 生成QR码失败:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 微信扫码 - 查询状态
app.get('/api/wechat/qr/status', (req, res) => {
  const { sceneId } = req.query;
  const data = wechatQRStore.get(sceneId);

  if (!data) {
    return res.json({ status: 'expired' });
  }

  const age = Date.now() - data.createdAt;
  if (age > 15 * 60 * 1000) {
    wechatQRStore.delete(sceneId);
    return res.json({ status: 'expired' });
  }

  res.json({ status: data.status, userData: data.userData });
});

// 兼容前端 - GET 方法
app.get('/api/auth/wechat-qr', async (req, res) => {
  try {
    const sceneId = generateSceneId();
    const protocol = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${config.port}`;
    const baseUrl = `${protocol}://${host}`;
    const qrUrl = `${baseUrl}/api/wechat/scan/${sceneId}`;

    const qrDataUri = await QRCode.toDataURL(qrUrl, {
      width: 300,
      margin: 2,
      color: { dark: '#07c160', light: '#ffffff' }
    });

    wechatQRStore.set(sceneId, {
      status: 'waiting',
      createdAt: Date.now(),
      confirmedAt: null,
      userData: null,
      qrUrl
    });

    console.log(`[WeChat] 生成QR码(GET): ${sceneId}`);
    res.json({
      success: true,
      qrUrl,
      sceneId,
      dataUri: qrDataUri
    });
  } catch (err) {
    console.error('[WeChat] 生成QR码失败(GET):', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// QQ扫码 - 生成QR码
app.post('/api/qq/qr/generate', async (req, res) => {
  try {
    const sig = 'mock_sig_' + Date.now();
    const cookies = 'mock_cookies';
    const qrUrl = `https://xui.ptlogin2.qq.com/ptqrshow?appid=715030901&style=33`;

    const qrDataUri = await QRCode.toDataURL(qrUrl, {
      width: 200,
      margin: 1
    });

    console.log(`[QQ] 生成QR码: ${sig}`);
    res.json({
      success: true,
      sig,
      cookies,
      url: qrUrl,
      dataUri: qrDataUri
    });
  } catch (err) {
    console.error('[QQ] 生成QR码失败:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== QQ 开发者工具扫码登录 ====================
// QQ 开发者工具扫码登录会话存储
// sessionId → { loginCode, status: 'waiting'|'scanned'|'confirmed'|'error'|'timeout', authCode, qrDataUri, error }
const qqLoginSessions = new Map();
const QQ_SESSION_TTL = 10 * 60 * 1000; // 10分钟过期

// 清理过期会话
setInterval(() => {
  const now = Date.now();
  for (const [sid, sess] of qqLoginSessions) {
    if (now - sess.createdAt > QQ_SESSION_TTL) qqLoginSessions.delete(sid);
  }
}, 60000);

// GET /api/auth/qq-qr - 启动 QQ 开发者工具扫码登录
app.get('/api/auth/qq-qr', async (req, res) => {
  const sessionId = 'qq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  let sess = {
    sessionId,
    loginCode: null,
    status: 'init',
    authCode: null,
    qrDataUri: null,
    error: null,
    createdAt: Date.now(),
  };
  qqLoginSessions.set(sessionId, sess);

  // 异步启动扫码流程，不阻塞 HTTP 响应
  getQQFarmCodeByScan(
    // onQRReady: 二维码就绪
    (dataUri) => {
      sess.qrDataUri = dataUri;
      console.log(`[QQ Dev] 二维码已生成，sessionId=${sessionId}`);
    },
    // onStatus: 扫码状态变化
    (status) => {
      const statusMap = { waiting: 'waiting', scanned: 'scanned', confirmed: 'confirmed' };
      sess.status = statusMap[status] || status;
      console.log(`[QQ Dev] 状态变化=${sess.status}, sessionId=${sessionId}`);
    },
    // options: 轮询参数
    { pollIntervalMs: 2000, timeoutMs: 600000 }
  )
  .then((authCode) => {
    sess.authCode = authCode;
    sess.status = 'confirmed';
    console.log(`[QQ Dev] 扫码成功！authCode=${authCode ? authCode.substring(0, 20) + '...' : 'null'}, sessionId=${sessionId}`);
  })
  .catch((err) => {
    sess.error = err.message;
    sess.status = err.message.includes('超时') ? 'timeout' : 'error';
    console.log(`[QQ Dev] 扫码失败=${err.message}, sessionId=${sessionId}`);
  });

  // 立即返回 sessionId 和占位图，前端用这个 ID 轮询
  res.json({
    success: true,
    sessionId,
    message: '二维码生成中，请稍候...',
    // 前端先显示一个"加载中"占位图，轮询时替换
    qrDataUri: null,
    status: 'init',
    steps: [
      '1. 用 QQ 扫描二维码',
      '2. 在 QQ 开发者工具中确认登录',
      '3. 等待自动连接...',
    ],
    docUrl: 'https://q.qq.com',
  });
});

// GET /api/auth/qq-qr/check/:sessionId - 轮询扫码状态
app.get('/api/auth/qq-qr/check/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const sess = qqLoginSessions.get(sessionId);

  if (!sess) {
    return res.json({ success: false, status: 'not_found', error: '会话不存在或已过期，请重新生成二维码' });
  }

  // 如果 authCode 已就绪，立即返回（扫码已完成）
  if (sess.authCode) {
    qqLoginSessions.delete(sessionId); // 用完即删
    return res.json({
      success: true,
      status: 'confirmed',
      authCode: sess.authCode,
      message: '扫码成功！正在连接真实服务器...',
    });
  }

  // 处理错误状态
  if (sess.status === 'error') {
    const errMsg = sess.error;
    qqLoginSessions.delete(sessionId);
    return res.json({ success: false, status: 'error', error: errMsg });
  }

  if (sess.status === 'timeout') {
    qqLoginSessions.delete(sessionId);
    return res.json({ success: false, status: 'timeout', error: '二维码已过期，请重新生成' });
  }

  // 返回当前状态
  res.json({
    success: true,
    status: sess.status, // init | waiting | scanned
    qrDataUri: sess.qrDataUri, // 一旦就绪就持续返回
    message:
      sess.status === 'init' ? '二维码生成中，请稍候...' :
      sess.status === 'waiting' ? '请用 QQ 扫码...' :
      sess.status === 'scanned' ? '已扫码，请在手机确认登录' :
      sess.status,
  });
});

// ==================== 农场数据 API ====================

// 获取作物列表
app.get('/api/crops', (req, res) => {
  res.json(Object.values(CROP_DB));
});

// 获取作物排行
app.get('/api/crops/ranking', (req, res) => {
  const crops = Object.values(CROP_DB);
  crops.sort((a, b) => (b.sellPrice - b.seedPrice) - (a.sellPrice - a.seedPrice));
  res.json(crops.slice(0, 5));
});

// 获取农场数据
app.get('/api/farm/data', (req, res) => {
  res.json({
    coins: farmState.coins,
    level: farmState.level,
    exp: farmState.exp,
    nextLevelExp: farmState.nextLevelExp,
    autoHarvest: farmState.autoHarvest,
    autoPlant: farmState.autoPlant,
    fields: fields
  });
});

// 收获作物
app.post('/api/farm/harvest', (req, res) => {
  const { fieldId } = req.body;

  const field = fields.find(f => f.id === fieldId);
  if (!field) {
    return res.status(404).json({ success: false, error: '地块不存在' });
  }

  if (field.status !== 'mature') {
    return res.status(400).json({ success: false, error: '作物尚未成熟' });
  }

  const crop = CROP_DB[field.cropId];
  if (!crop) {
    return res.status(404).json({ success: false, error: '作物不存在' });
  }

  farmState.coins += crop.sellPrice;
  farmState.exp += crop.exp;

  field.cropId = null;
  field.cropName = null;
  field.plantTime = null;
  field.growTime = null;
  field.status = 'empty';
  field.progress = 0;

  farmState.lastUpdate = Date.now();

  res.json({
    success: true,
    message: `收获 ${crop.name}，获得 ${crop.sellPrice} 金币和 ${crop.exp} 经验`,
    coins: farmState.coins,
    exp: farmState.exp
  });
});

// 播种作物
app.post('/api/farm/plant', (req, res) => {
  const { fieldId, cropId } = req.body;

  const field = fields.find(f => f.id === fieldId);
  if (!field) {
    return res.status(404).json({ success: false, error: '地块不存在' });
  }

  if (field.status !== 'empty') {
    return res.status(400).json({ success: false, error: '地块已有作物' });
  }

  const crop = CROP_DB[cropId];
  if (!crop) {
    return res.status(404).json({ success: false, error: '作物不存在' });
  }

  if (farmState.coins < crop.seedPrice) {
    return res.status(400).json({ success: false, error: '金币不足' });
  }

  farmState.coins -= crop.seedPrice;

  field.cropId = crop.id;
  field.cropName = crop.name;
  field.plantTime = Date.now();
  field.growTime = crop.growTime;
  field.status = 'growing';
  field.progress = 0;

  farmState.lastUpdate = Date.now();

  res.json({
    success: true,
    message: `播种 ${crop.name}，消耗 ${crop.seedPrice} 金币`,
    coins: farmState.coins
  });
});

// 切换自动收菜
app.post('/api/farm/auto-harvest', (req, res) => {
  const { enabled } = req.body;
  farmState.autoHarvest = enabled;
  console.log(`[Auto] 自动收菜: ${enabled ? '开启' : '关闭'}`);
  res.json({ success: true, autoHarvest: farmState.autoHarvest });
});

// 切换自动播种
app.post('/api/farm/auto-plant', (req, res) => {
  const { enabled } = req.body;
  farmState.autoPlant = enabled;
  console.log(`[Auto] 自动播种: ${enabled ? '开启' : '关闭'}`);
  res.json({ success: true, autoPlant: farmState.autoPlant });
});

// ==================== 好友提醒 API ====================

// 获取好友提醒
app.get('/api/friends/alerts', (req, res) => {
  res.json(friendAlerts);
});

// 添加提醒
app.post('/api/reminders/add', (req, res) => {
  const { friendName, cropName, minutes } = req.body;

  const alert = {
    id: friendAlerts.length + 1,
    friendName,
    cropName,
    readyTime: Date.now() + minutes * 60000,
    notified: false
  };

  friendAlerts.push(alert);

  res.json({ success: true, alert });
});

// 获取待处理提醒
app.get('/api/reminders/pending', (req, res) => {
  const now = Date.now();
  const pending = friendAlerts.filter(a => !a.notified && a.readyTime <= now);
  res.json(pending);
});

// ==================== 真实协议模式 API ====================

// 获取真实模式状态
app.get('/api/real/status', (req, res) => {
  if (!realModeMounted) {
    return res.json({ 
      enabled: false, 
      mounted: false,
      message: '真实协议模式模块未加载' 
    });
  }

  try {
    const rm = require('./real-mode');
    const mode = typeof rm.currentMode === 'function' ? rm.currentMode() : 'unknown';
    const connected = typeof rm.isRealConnected === 'function' ? rm.isRealConnected() : false;
    const loggedIn = typeof rm.isRealLoggedIn === 'function' ? rm.isRealLoggedIn() : false;
    const client = typeof rm.realClient === 'function' ? rm.realClient() : null;

    res.json({
      enabled: true,
      mounted: true,
      mode,
      connected,
      loggedIn,
      user: client?.userState || null,
      message: mode === 'real' 
        ? (connected ? '真实协议模式已连接' : '真实协议模式已启用（未连接）')
        : '真实协议模式已启用（当前为模拟模式）'
    });
  } catch (e) {
    res.json({ enabled: false, mounted: false, message: e.message });
  }
});

// 切换真实模式（转发到 real-mode.js 的路由）
app.post('/api/real/switch', (req, res) => {
  if (!realModeMounted) {
    return res.status(400).json({ success: false, error: '真实协议模式模块未加载' });
  }

  // 转发给 real-mode.js 处理（real-mode.js 已在 /api/mode/switch 注册了路由）
  // 这里直接调用 real-mode.js 内部的切换逻辑
  const { mode } = req.body;
  if (!['simulation', 'real'].includes(mode)) {
    return res.status(400).json({ success: false, error: '无效模式，可选值: simulation, real' });
  }

  // 重新调用 real-mode 模块函数
  try {
    const axios = require('axios');
    const result = axios.post('http://localhost:' + (config.port || 3000) + '/api/mode/switch', { mode }, 
      { headers: { 'Content-Type': 'application/json' } }).catch(() => null);

    console.log(`[Real] 切换模式请求: ${mode}`);
    res.json({ success: true, mode, message: `已请求切换到 ${mode} 模式` });
  } catch (e) {
    res.json({ success: true, mode, message: `已请求切换到 ${mode} 模式` });
  }
});

// ==================== ws-keeper API ====================

// 获取 ws-keeper 状态
app.get('/api/keeper/status', (req, res) => {
  res.json({
    qq: qqKeeperEvents ? 'connected' : 'disconnected',
    wx: wxKeeperEvents ? 'connected' : 'disconnected',
    messages: keeperMessages.slice(-10)
  });
});

// ==================== 微信小程序集成 ====================
// 数据库初始化
let dbInitialized = false;
try {
  const db = require('./db');
  db.initDatabase();
  dbInitialized = true;
  console.log('✅ 数据库已初始化（SQLite）');
} catch (e) {
  console.log('⚠️ 数据库初始化失败（将无法持久化用户数据）:', e.message);
}

// 微信登录 / 绑定路由
try {
  const { registerWxAuthRoutes } = require('./routes/wx-auth');
  registerWxAuthRoutes(app);
  console.log('✅ 微信登录路由已挂载（/api/wx/*）');
} catch (e) {
  console.log('⚠️ 微信登录路由加载失败:', e.message);
}

// 微信订阅消息路由
let wxNotifyMounted = false;
try {
  const { registerWxNotifyRoutes, startFarmNotifyScanner } = require('./routes/wx-notify');
  registerWxNotifyRoutes(app);
  wxNotifyMounted = true;
  console.log('✅ 微信订阅消息路由已挂载（/api/wx/*）');
} catch (e) {
  console.log('⚠️ 微信订阅消息路由加载失败:', e.message);
}

// ==================== 启动服务器 ====================

const PORT = config.port || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('🍀 QQ农场助手 已启动（完整版）');
  console.log(`🌐 本机访问: http://localhost:${PORT}`);

  const os = require('os');
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`📱 手机访问: http://${iface.address}:${PORT}`);
      }
    }
  }

  console.log('');
  console.log('✅ 功能列表:');
  console.log('   - 微信/QQ 扫码登录');
  console.log('   - 农场数据管理（收获/播种）');
  console.log('   - 自动收菜/播种');
  console.log('   - 好友提醒');
  console.log('   - 真实协议模式（可选）');
  console.log('   - ws-keeper SSE 连接（可选）');
  console.log('   - 📱 微信小程序登录（JWT）');
  console.log('   - 📬 微信订阅消息推送');
  console.log('');
  console.log('🌐 API 端点:');
  console.log('   微信小程序:');
  console.log('     POST /api/wx/login           - 小程序登录');
  console.log('     GET  /api/wx/user            - 获取用户信息 🔒');
  console.log('     POST /api/wx/bind-qq         - 绑定QQ农场Cookie 🔒');
  console.log('     POST /api/wx/subscribe       - 记录订阅消息配额 🔒');
  console.log('     POST /api/wx/test-notify     - 测试推送 🔒');
  console.log('     GET  /api/wx/subscribe-status - 订阅状态 🔒');
  console.log('     POST /api/wx/auto-settings   - 自动设置 🔒');
  console.log('   🔒 = 需要 Header: Authorization: Bearer <token>');
  console.log('   通用:');
  console.log('     POST /api/wechat/qr/generate');
  console.log('     POST /api/qq/qr/generate');
  console.log('     GET  /api/auth/wechat-qr (兼容)');
  console.log('     GET  /api/auth/qq-qr (兼容)');
  console.log('     GET  /api/crops');
  console.log('     GET  /api/farm/data');
  console.log('     POST /api/farm/harvest');
  console.log('     POST /api/farm/plant');
  console.log('     POST /api/farm/auto-harvest');
  console.log('     POST /api/farm/auto-plant');
  console.log('     GET  /api/friends/alerts');
  console.log('     POST /api/reminders/add');
  console.log('');

  // 启动微信通知扫描器（仅在数据库可用时）
  if (wxNotifyMounted && dbInitialized) {
    try {
      const { startFarmNotifyScanner } = require('./routes/wx-notify');
      startFarmNotifyScanner({ intervalMs: 30000 });
      console.log('📬 作物成熟通知扫描器已启动');
    } catch (e) {
      console.log('⚠️ 通知扫描器启动失败:', e.message);
    }
  }
});
