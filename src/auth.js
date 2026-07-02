/**
 * QQ 农场真实登录模块
 *
 * 支持的登录方式：
 * 1. Cookie 注入（推荐）- 用户从浏览器获取 cookie 后输入
 * 2. QR 码登录（模拟）- 生成QQ登录QR码，扫码后获取cookie
 *
 * ⚠️ 封号风险：腾讯可检测非官方客户端，建议小号使用
 */

const axios = require('axios');
const https = require('https');

// ========== 配置 ==========
const LOGIN_CONFIG = {
  // QQ 登录相关 URL
  qrLoginUrl: 'https://ssl.ptlogin2.qq.com/ptqrshow',
  qrCheckUrl: 'https://ssl.ptlogin2.qq.com/ptqrlogin',
  // 农场 API（需替换为真实地址）
  farmApiBase: 'https://nc.web.q.com/api', // 猜测地址
};

// ========== Cookie 注入登录 ==========

/**
 * 验证 Cookie 是否有效
 * @param {string} cookieStr - 浏览器复制的 cookie 字符串
 * @returns {Promise<object>} - { valid, uin, nickName }
 */
async function verifyCookie(cookieStr) {
  try {
    // 解析 cookie
    const cookies = parseCookieString(cookieStr);
    const uin = cookies.uin || cookies.QQNUM;

    if (!uin) {
      return { valid: false, error: 'Cookie 中未找到 uin' };
    }

    // TODO: 用这个 cookie 请求农场 API 验证是否有效
    // const res = await axios.get(`${LOGIN_CONFIG.farmApiBase}/user/info`, {
    //   headers: { Cookie: cookieStr }
    // });

    return {
      valid: true,
      uin: parseInt(uin),
      nickName: cookies.nick || 'QQ用户',
      cookies: cookieStr,
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * 解析 Cookie 字符串
 */
function parseCookieString(str) {
  const cookies = {};
  str.split(';').forEach(part => {
    const [key, ...vals] = part.trim().split('=');
    if (key) cookies[key] = vals.join('=');
  });
  return cookies;
}

// ========== QR 码登录（真实QQ登录） ==========

/**
 * 获取真实 QQ 登录 QR 码
 * @returns {Promise<object>} - { sig, dataUri, cookies }
 */
async function getRealQQQRCode() {
  try {
    const agent = new https.Agent({ rejectUnauthorized: false });

    // 第1步：获取 QR 码图片
    const qrRes = await axios.get(LOGIN_CONFIG.qrLoginUrl, {
      params: {
        appid: 1600000084, // QQ 农场所需 appid（需确认）
        daid: 0,
        style: 9,
        s_url: 'https://nc.qq.com/',
        _: Date.now(),
      },
      responseType: 'arraybuffer',
      httpsAgent: agent,
    });

    // 提取 cookie（set-cookie 头）
    const setCookies = qrRes.headers['set-cookie'] || [];
    const cookies = setCookies.map(c => c.split(';')[0]).join('; ');

    // 提取 sig（从响应头或cookie中）
    const sigMatch = cookies.match(/qrsig=([^;]+)/);
    const sig = sigMatch ? sigMatch[1] : '';

    // 转 base64
    const base64 = Buffer.from(qrRes.data).toString('base64');
    const dataUri = `data:image/png;base64,${base64}`;

    return { success: true, sig, dataUri, cookies };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 轮询检查 QR 码扫码状态
 */
async function checkRealQQQRStatus(sig, cookies) {
  try {
    const res = await axios.get(LOGIN_CONFIG.qrCheckUrl, {
      params: {
        uin: 0,
        pttype: 1,
        qmflag: 0,
        // 其他参数...
      },
      headers: { Cookie: cookies },
    });

    // 解析响应（通常是类似 `ptuiCB(1, '0', '...')` 的格式）
    const text = res.data;
    if (text.includes('登录成功') || text.includes('成功')) {
      // 提取最终 cookie / token
      const finalCookies = res.headers['set-cookie']?.map(c => c.split(';')[0]).join('; ') || cookies;
      const uinMatch = finalCookies.match(/uin=(\d+)/);
      const uin = uinMatch ? uinMatch[1] : '';

      return {
        status: 'confirmed',
        uin,
        cookies: finalCookies,
        nickName: 'QQ用户', // 需额外请求获取
      };
    } else if (text.includes('已扫码')) {
      return { status: 'scanned' };
    } else {
      return { status: 'waiting' };
    }
  } catch (err) {
    return { status: 'error', error: err.message };
  }
}

// ========== 微信登录（类似） ==========

/**
 * 获取微信登录 QR 码（农场小程序）
 * 注：微信登录需要通过微信小程序 SDK，这里仅提供思路
 */
async function getWechatFarmQRCode() {
  // 微信小程序 WebSocket 地址（需抓包获取）
  // wss://nc.app.weixin.qq.com/ws/...
  // 需要微信登录态（通过 wx.login 获取 code，换 session）
  return { success: false, error: '微信登录需在小程序环境中运行' };
}

// ========== 导出 ==========

module.exports = {
  verifyCookie,
  getRealQQQRCode,
  checkRealQQQRStatus,
  parseCookieString,
};
