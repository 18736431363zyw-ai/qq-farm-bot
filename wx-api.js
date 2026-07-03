/**
 * 微信 API 服务
 * 封装微信服务端 API 调用（access_token 管理、登录、订阅消息推送）
 */

const axios = require('axios');
const db = require('./db');

const WX_APPID = process.env.WX_APPID || '';
const WX_SECRET = process.env.WX_SECRET || '';
const WX_API_BASE = 'https://api.weixin.qq.com';

// 微信 API 错误码映射
const WX_ERR_MAP = {
  40001: 'access_token 无效或过期',
  40003: 'openid 无效',
  40013: 'AppID 无效',
  40037: '模板 ID 无效',
  41001: '缺少 access_token',
  41002: 'appid 为空',
  41003: '缺少 openid',
  43004: '用户未订阅该模板消息',
  43101: '用户拒绝接收消息',
  45009: '接口调用超过限额',
  45011: '频率超限',
};

function wxError(errCode) {
  return WX_ERR_MAP[errCode] || `微信 API 错误 (${errCode})`;
}

// ==================== access_token 管理 ====================

async function getAccessToken() {
  const cached = db.getValidAccessToken();
  if (cached) {
    return cached.access_token;
  }

  if (!WX_APPID || !WX_SECRET) {
    throw new Error('WX_APPID 和 WX_SECRET 未配置，请在 .env 中设置');
  }

  const url = `${WX_API_BASE}/cgi-bin/token`;
  const { data } = await axios.get(url, {
    params: { grant_type: 'client_credential', appid: WX_APPID, secret: WX_SECRET },
    timeout: 10000,
  });

  if (data.errcode) {
    throw new Error(`获取 access_token 失败: ${wxError(data.errcode)}`);
  }

  db.saveAccessToken(data.access_token, data.expires_in);
  console.log('[WX] access_token 已刷新，有效期:', data.expires_in, '秒');
  return data.access_token;
}

// ==================== 小程序登录 ====================

/**
 * 用 wx.login() 返回的 code 换取 openid 和 session_key
 * @param {string} code
 * @returns {{ openid, session_key, unionid }}
 */
async function code2session(code) {
  if (!WX_APPID || !WX_SECRET) {
    throw new Error('WX_APPID 和 WX_SECRET 未配置');
  }

  const url = `${WX_API_BASE}/sns/jscode2session`;
  const { data } = await axios.get(url, {
    params: { appid: WX_APPID, secret: WX_SECRET, js_code: code, grant_type: 'authorization_code' },
    timeout: 10000,
  });

  if (data.errcode) {
    throw new Error(`微信登录失败: ${wxError(data.errcode)} (code: ${data.errcode})`);
  }

  return {
    openid: data.openid,
    session_key: data.session_key,
    unionid: data.unionid || null,
  };
}

// ==================== 订阅消息推送 ====================

/**
 * 发送订阅消息
 * @param {string} openid
 * @param {string} templateId - 模板 ID
 * @param {object} data - 模板数据 { thing1: {value: 'xxx'}, time2: {value: 'xxx'}, ... }
 * @param {string} page - 点击消息跳转的小程序页面（可选）
 */
async function sendSubscribeMessage(openid, templateId, data, page = 'pages/farm/farm') {
  const accessToken = await getAccessToken();

  const url = `${WX_API_BASE}/cgi-bin/message/subscribe/send`;
  const { data: result } = await axios.post(url, {
    touser: openid,
    template_id: templateId,
    page,
    data,
    miniprogram_state: 'formal', // formal=正式版, trial=体验版, developer=开发版
    lang: 'zh_CN',
  }, {
    params: { access_token: accessToken },
    timeout: 10000,
  });

  if (result.errcode !== 0) {
    throw new Error(`发送订阅消息失败: ${wxError(result.errcode)} (code: ${result.errcode})`);
  }

  return result;
}

/**
 * 获取服务器配置的模板 ID
 */
function getFarmTemplateId() {
  return process.env.WX_TEMPLATE_FARM || 'FARM_MATURE_TEMPLATE_ID';
}

module.exports = {
  getAccessToken,
  code2session,
  sendSubscribeMessage,
  getFarmTemplateId,
  wxError,
};
