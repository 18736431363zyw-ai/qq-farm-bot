const QRCode = require('qrcode');
const crypto = require('crypto');

// ==================== 微信扫码登录状态 ====================
const wechatQRStore = new Map();

function generateSceneId() {
  return 'farm_' + Date.now() + '_' + crypto.randomBytes(6).toString('hex');
}

setInterval(() => {
  const now = Date.now();
  for (const [id, data] of wechatQRStore) {
    if (now - data.createdAt > 15 * 60 * 1000) {
      wechatQRStore.delete(id);
    }
  }
}, 60000);
// ==================== 核心状态 ====================
let loginState = {
  isLoggedIn: false,
  uin: null,
  nickName: null,
  cookies: null,
  token: null,
  qrSig: null,
  wsConnected: false,
  farmData: null
};

let autoTimer = null;

// ==================== QR码登录 ====================
let currentQR = null;
let loginCheckTimer = null;

async function generateQRCode() {
  const { appId, ua, qrUrl: url } = config.farm;

  try {
    const response = await axios.get(url, {
      params: {
        appid: appId,
        e: 2,
        l: 'L',
        s: 3,
        d: 15,
        v: 4,
        t: Date.now()
      },
      headers: {
        'User-Agent': ua,
        'Referer': 'https://xui.ptlogin2.qq.com/'
      },
      responseType: 'arraybuffer',
      timeout: 10000
    });

    const cookies = response.headers['set-cookie']?.map(c => c.split(';')[0]).join('; ') || '';
    const sig = extractSigFromCookie(cookies);
    loginState.qrSig = sig;
    loginState.cookies = cookies;

    // 生成base64图片
    const base64 = Buffer.from(response.data, 'binary').toString('base64');
    const dataUri = `data:image/png;base64,${base64}`;

    currentQR = { sig, cookies, dataUri, createdAt: Date.now() };

    console.log(`[QR] QR码已生成，sig: ${sig.substring(0, 20)}...`);
    return { sig, dataUri, cookies };
  } catch (err) {
    console.error('[QR] 生成QR码失败:', err.message);
    throw err;
  }
}

function extractSigFromCookie(cookies) {
  const match = cookies.match(/ptqrtoken=([^;]+)/);
  return match ? match[1] : '';
}

async function checkQRLogin(sig, cookies) {
  const { ua, loginUrl } = config.farm;

  try {
    const response = await axios.get(loginUrl, {
      params: {
        u1: encodeURIComponent('https://farm.qq.com/'),
        ptqrtoken: hash33(sig),
        ptredirect: 0,
        h: 1,
        t: 1,
        g: 1,
        i: 1,
        ptui: 'wsLogin',
        appid: config.farm.appId,
        lang: 2052,
        styles: 1
      },
      headers: {
        'User-Agent': ua,
        'Cookie': cookies,
        'Referer': 'https://xui.ptlogin2.qq.com/'
      },
      timeout: 10000
    });

    const text = response.data;
    console.log('[QR] 登录状态检查:', text.substring(0, 150));

    const match = text.match(/ptuiCB\s*\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/);
    if (match) {
      const [_, code, uin, url, errCode, msg, nick] = match;

      if (code === '0') {
        loginState.isLoggedIn = true;
        loginState.uin = uin;
        loginState.nickName = decodeURIComponent(nick || 'QQ用户');
        loginState.cookies = extractLoginCookies(response);

        const tokenMatch = url.match(/token=([^&]+)/);
        if (tokenMatch) loginState.token = tokenMatch[1];

        console.log(`[QR] ✅ 登录成功: ${loginState.nickName} (${loginState.uin})`);
        return { success: true, uin, nickName: loginState.nickName };
      } else if (errCode === '65') {
        return { status: 'expired', message: 'QR码已过期，请刷新重新获取' };
      } else if (code === '1') {
        return { status: 'scanned', message: '已扫码，等待确认' };
      } else {
        return { status: 'waiting', message: msg };
      }
    }

    return { status: 'waiting' };
  } catch (err) {
    console.error('[QR] 检查登录失败:', err.message);
    return { status: 'error', message: err.message };
  }
}

function extractLoginCookies(response) {
  const setCookies = response.headers['set-cookie'] || [];
  return setCookies.map(c => c.split(';')[0]).join('; ');
}

function hash33(s) {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash += (hash << 5) + s.charCodeAt(i);
    hash &= 0x7fffffff;
  }
  return hash;
}

// ==================== 农场WebSocket连接 ====================
async function connectToFarm() {
  if (farmSocket) {
    farmSocket.terminate();
  }

  console.log('[Farm] 正在连接农场服务器...');
  loginState.wsConnected = false;

  return new Promise((resolve, reject) => {
    try {
      // 暂时返回模拟数据
      // 实际实现需要连接到 farm.qq.com 的 WebSocket 服务器
      // 并发送认证消息
      console.log('[Farm] WebSocket连接（模拟模式）');
      loginState.wsConnected = true;
      resolve(true);
    } catch (err) {
      console.error('[Farm] 连接失败:', err.message);
      reject(err);
    }
  });
}

async function fetchFarmData() {
  if (!loginState.isLoggedIn || !loginState.uin) {
    throw new Error('未登录');
  }

  // 模拟数据，实际需通过WebSocket获取
  const mockData = {
    user: {
      uin: loginState.uin,
      nickName: loginState.nickName,
      level: 85,
      gold: 125680,
      exp: 89200,
      nextLevelExp: 100000
    },
    farm: {
      landCount: 12,
      usedLand: 8,
      crops: [
        { id: 1, cropId: 101, status: 'growing', progress: 65, harvestTime: null },
        { id: 2, cropId: 102, status: 'ready', progress: 100, harvestTime: Date.now() },
        { id: 3, cropId: 103, status: 'growing', progress: 30, harvestTime: null }
      ]
    },
    friends: [
      { uin: '123456', nickName: '好友A', canSteal: true, crops: [{ landId: 5, cropName: '西瓜', progress: 100 }] },
      { uin: '789012', nickName: '好友B', canSteal: false, crops: [] },
      { uin: '345678', nickName: '好友C', canSteal: true, crops: [{ landId: 3, cropName: '草莓', progress: 100 }] }
    ],
    tools: {
      water: 50,
      fertilizer: 20,
      pesticide: 10
    },
    timestamp: Date.now()
  };

  loginState.farmData = mockData;
  return mockData;
}

async function autoHarvest() {
  if (!loginState.farmData || !config.auto.autoHarvest) return;

  const readyCrops = loginState.farmData.farm.crops.filter(c => c.status === 'ready');
  console.log(`[Auto] 发现 ${readyCrops.length} 个作物可收获`);

  for (const crop of readyCrops) {
    console.log(`[Auto] 收获作物 #${crop.id}`);
    await sleep(config.auto.actionDelay);
  }
}

async function autoWater() {
  if (!loginState.farmData || !config.auto.autoWater) return;

  const growingCrops = loginState.farmData.farm.crops.filter(c => c.status === 'growing');
  console.log(`[Auto] 为 ${growingCrops.length} 个作物浇水`);

  for (const crop of growingCrops) {
    console.log(`[Auto] 浇水作物 #${crop.id}`);
    await sleep(config.auto.actionDelay);
  }
}

async function autoSteal() {
  if (!loginState.farmData || !config.auto.autoSteal) return;

  const stealable = loginState.farmData.friends.filter(f => f.canSteal);
  let stolen = 0;

  for (const friend of stealable) {
    for (const crop of friend.crops) {
      if (crop.progress === 100) {
        console.log(`[Auto] 偷取 ${friend.nickName} 的 ${crop.cropName}`);
        stolen++;
        await sleep(config.auto.actionDelay);
      }
    }
  }

  console.log(`[Auto] 本次偷取 ${stolen} 个作物`);
  return stolen;
}

function startAutoMode() {
  if (autoTimer) clearInterval(autoTimer);
  
  console.log('[Auto] 自动模式已启动');
  autoTimer = setInterval(async () => {
    try {
      await fetchFarmData();
      await autoHarvest();
      await autoWater();
      await autoSteal();
    } catch (err) {
      console.error('[Auto] 自动操作出错:', err.message);
    }
  }, config.auto.stealInterval);
}

function stopAutoMode() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
    console.log('[Auto] 自动模式已停止');
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  generateQRCode,
  checkQRLogin,
  connectToFarm,
  fetchFarmData,
  autoHarvest,
  autoWater,
  autoSteal,
  startAutoMode,
  stopAutoMode,
  loginState,
  wechatQRStore,
  generateSceneId
};
