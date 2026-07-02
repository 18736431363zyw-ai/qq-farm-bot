// QQ农场登录模块
// 支持两种方式：
// 1. Cookie 注入（推荐）- 用户从浏览器复制 Cookie
// 2. QQ OAuth 2.0（需注册 QQ 互联开发者账号）

// QQ 互联 OAuth 2.0 配置（需要申请）
const QQ_OAUTH = {
  client_id: 'YOUR_APP_ID',      // 在 https://connect.qq.com/ 申请
  client_secret: 'YOUR_APP_SECRET',
  redirect_uri: 'YOUR_REDIRECT_URI',
  auth_url: 'https://graph.qq.com/oauth2.0/authorize',
  token_url: 'https://graph.qq.com/oauth2.0/token',
  openid_url: 'https://graph.qq.com/oauth2.0/me',
};

/**
 * 验证 Cookie 是否有效
 * Cookie 格式: uin=o123456789; skey=xxxx; p_skey=xxxx;
 */
async function verifyCookie(cookieStr) {
  try {
    const cookies = parseCookieString(cookieStr);
    const uin = cookies.uin || cookies.QQNUM || '';
    const uinClean = uin.replace(/^o/, '');

    if (!uinClean || !uinClean.match(/^\d+$/)) {
      return { valid: false, error: 'Cookie 中未找到有效的 QQ 号 (uin)' };
    }

    // 验证 Cookie 格式
    const hasSkey = !!cookies.skey;
    const hasP_skey = !!cookies.p_skey;
    const hasSuperkey = !!cookies.superkey;

    if (!hasSkey && !hasP_skey && !hasSuperkey) {
      return { 
        valid: false, 
        error: 'Cookie 缺少认证凭证（skey/p_skey/superkey 至少需要一个）' 
      };
    }

    // 模拟验证（实际需要请求 QQ 服务器验证）
    return {
      valid: true,
      uin: uinClean,
      nickName: cookies.nick || 'QQ用户',
      cookies: cookieStr,
      hasSkey,
      hasP_skey,
      hasSuperkey,
      loginMethod: hasSuperkey ? 'wx' : 'qq',
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * 生成 QQ 互联授权 URL
 * 用户访问此 URL 进行 OAuth 授权
 */
function getQQOAuthUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: QQ_OAUTH.client_id,
    redirect_uri: QQ_OAUTH.redirect_uri,
    state: state || 'farm_' + Date.now(),
    scope: 'get_user_info,add_share',
  });
  return QQ_OAUTH.auth_url + '?' + params.toString();
}

/**
 * 通过授权码获取 Access Token
 */
async function exchangeCodeForToken(code) {
  try {
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: QQ_OAUTH.client_id,
      client_secret: QQ_OAUTH.client_secret,
      code,
      redirect_uri: QQ_OAUTH.redirect_uri,
    });

    const response = await require('axios').get(
      QQ_OAUTH.token_url + '?' + params.toString()
    );

    const data = new URLSearchParams(response.data);
    return {
      success: true,
      access_token: data.get('access_token'),
      expires_in: parseInt(data.get('expires_in')),
      refresh_token: data.get('refresh_token'),
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 获取 OpenID（QQ OAuth 必须步骤）
 */
async function getOpenId(accessToken) {
  try {
    const response = await require('axios').get(QQ_OAUTH.openid_url, {
      params: { access_token: accessToken },
    });

    // 响应格式: callback({"client_id":"...","openid":"..."});
    const match = response.data.match(/\"openid\":\"([^\"]+)\"/);
    if (match) {
      return { success: true, openid: match[1] };
    }
    return { success: false, error: '无法解析 OpenID' };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 解析 Cookie 字符串
 */
function parseCookieString(str) {
  const cookies = {};
  (str || '').split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.substring(0, idx).trim();
      const val = part.substring(idx + 1).trim();
      cookies[key] = val;
    }
  });
  return cookies;
}

// ========== 兼容旧的导出 ==========
// 这些函数在旧代码中被引用，但已不再需要
async function generateQQQRCode() {
  return { 
    success: false, 
    error: 'QQ 扫码登录需要在浏览器中完成，请使用"Cookie 注入"方式登录' 
  };
}

async function checkQQQRStatus() {
  return { status: 'error', error: '请使用 Cookie 注入登录' };
}

module.exports = {
  verifyCookie,
  getQQOAuthUrl,
  exchangeCodeForToken,
  getOpenId,
  parseCookieString,
  generateQQQRCode,
  checkQQQRStatus,
  QQ_OAUTH,
};
