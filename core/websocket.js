// QQ农场协议 WebSocket 连接器
// 参考: MoeGrid/qq-farm-bot

const WebSocket = require('ws');
const proto = require('protobufjs');
const crypto = require('crypto');

let ws = null;
let isConnected = false;
let messageHandlers = new Map();

// WebSocket 地址（需根据实际抓包结果更新）
const FARM_WS_URL = 'wss://farm.qq.com/ws';

// 消息类型（需根据实际抓包结果更新）
const MsgType = {
  AUTH: 1,
  FARM_DATA: 2,
  HARVEST: 3,
  STEAL: 4,
  WATER: 5,
  ERROR: 99
};

/**
 * 连接到农场服务器
 */
async function connect(uin, token, cookies) {
  return new Promise((resolve, reject) => {
    try {
      ws = new WebSocket(FARM_WS_URL);

      ws.on('open', () => {
        console.log('[WS] 连接成功');
        isConnected = true;

        // 发送认证消息
        const authMsg = {
          type: MsgType.AUTH,
          uin: uin,
          token: token,
          timestamp: Date.now()
        };
        sendMessage(authMsg);
      });

      ws.on('message', (data) => {
        handleMessage(data);
      });

      ws.on('close', () => {
        console.log('[WS] 连接关闭');
        isConnected = false;
      });

      ws.on('error', (err) => {
        console.error('[WS] 错误:', err.message);
        reject(err);
      });

      // 等待认证成功
      const authPromise = new Promise((res) => {
        messageHandlers.set(MsgType.AUTH, (msg) => {
          if (msg.code === 0) {
            console.log('[WS] 认证成功');
            res(true);
          } else {
            reject(new Error('认证失败: ' + msg.msg));
          }
        });
      });

      setTimeout(() => resolve(true), 1000); // 模拟
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * 发送消息
 */
function sendMessage(msg) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    console.error('[WS] 未连接');
    return;
  }

  try {
    const data = JSON.stringify(msg);
    ws.send(data);
    console.log('[WS] 发送:', msg.type);
  } catch (err) {
    console.error('[WS] 发送失败:', err.message);
  }
}

/**
 * 处理收到的消息
 */
function handleMessage(data) {
  try {
    const msg = JSON.parse(data.toString());
    console.log('[WS] 收到:', msg.type);

    const handler = messageHandlers.get(msg.type);
    if (handler) {
      handler(msg);
    }
  } catch (err) {
    console.error('[WS] 解析消息失败:', err.message);
  }
}

/**
 * 获取农场数据
 */
function getFarmData() {
  return new Promise((resolve, reject) => {
    messageHandlers.set(MsgType.FARM_DATA, (msg) => {
      resolve(msg.data);
    });

    sendMessage({ type: MsgType.FARM_DATA, timestamp: Date.now() });

    setTimeout(() => reject(new Error('获取农场数据超时')), 10000);
  });
}

/**
 * 执行操作
 */
function doAction(action, params = {}) {
  return new Promise((resolve, reject) => {
    const msgType = {
      harvest: MsgType.HARVEST,
      water: MsgType.WATER,
      steal: MsgType.STEAL
    }[action];

    if (!msgType) {
      return reject(new Error('未知操作: ' + action));
    }

    messageHandlers.set(msgType, (msg) => {
      resolve(msg);
    });

    sendMessage({ type: msgType, ...params, timestamp: Date.now() });

    setTimeout(() => reject(new Error('操作超时')), 10000);
  });
}

/**
 * 断开连接
 */
function disconnect() {
  if (ws) {
    ws.close();
    ws = null;
    isConnected = false;
  }
}

module.exports = {
  connect,
  getFarmData,
  doAction,
  disconnect,
  isConnected: () => isConnected
};
