/**
 * QQ农场真实协议客户端（基于 mdai52/qq-farm-bot 参考实现）
 * 
 * 真实服务器: wss://gate-obt.nqf.qq.com/prod/ws
 * 协议格式: GateMessage 包装 + Protobuf 编码
 * 参考: https://github.com/mdai52/qq-farm-bot
 */

const WebSocket = require('ws');
const protobuf = require('protobufjs');
const path = require('path');
const fs = require('fs');
const Long = require('long');

// ========== 配置（从参考项目复制） ==========
const CONFIG = {
  serverUrl: 'wss://gate-obt.nqf.qq.com/prod/ws',
  clientVersion: '1.6.0.14_20251224',
  platform: 'qq',  // 'qq' 或 'wx'
  os: 'Windows',
  heartbeatInterval: 25000,
  device_info: {
    client_version: '1.6.0.14_20251224',
    sys_software: 'Windows 10',
    network: 'wifi',
    memory: '16384',
    device_id: 'QClawFarm/1.0',
  }
};

// ========== Protobuf 类型缓存 ==========
let types = null;  // 加载后的 protobuf 类型
let root = null;

/**
 * 加载 Protobuf 定义（从参考项目的 proto 文件）
 */
async function loadProto() {
  if (root) return root;

  try {
    root = new protobuf.Root();
    
    // 加载参考项目的 proto 文件
    const protoDir = path.join(__dirname, '../ref/mdai52');
    const protoFiles = [
      'proto__corepb.proto',
      'proto__plantpb.proto',
      'proto__game.proto',
      'proto__userpb.proto',
      'proto__friendpb.proto',
      'proto__itempb.proto',
      'proto__shoppb.proto',
      'proto__taskpb.proto',
      'proto__visitpb.proto',
      'proto__notifypb.proto',
    ];

    // 读取并解析 proto 文件
    const loaded = [];
    for (const f of protoFiles) {
      const fp = path.join(protoDir, f);
      if (fs.existsSync(fp)) {
        loaded.push(fp);
      }
    }

    if (loaded.length > 0) {
      await root.load(loaded);
      console.log(`[RealClient] 已加载 ${loaded.length} 个 proto 文件`);
    } else {
      // 降级：使用项目自带的 proto/farm.proto
      const localProto = path.join(__dirname, '../proto/farm.proto');
      if (fs.existsSync(localProto)) {
        await root.load(localProto);
        console.log('[RealClient] 已加载本地 proto/farm.proto');
      }
    }

    // 缓存常用类型
    types = {
      // GateMessage (参考项目: gatepb.Message)
      GateMessage: root.lookupType('gatepb.Message'),
      GateMeta: root.lookupType('gatepb.Meta'),
      EventMessage: root.lookupType('gatepb.EventMessage'),

      // User (gamepb.userpb)
      LoginRequest: root.lookupType('gamepb.userpb.LoginRequest'),
      LoginReply: root.lookupType('gamepb.userpb.LoginReply'),
      HeartbeatRequest: root.lookupType('gamepb.userpb.HeartbeatRequest'),
      HeartbeatReply: root.lookupType('gamepb.userpb.HeartbeatReply'),

      // Farm/Plant (gamepb.plantpb)
      AllLandsRequest: root.lookupType('gamepb.plantpb.AllLandsRequest'),
      AllLandsReply: root.lookupType('gamepb.plantpb.AllLandsReply'),
      HarvestRequest: root.lookupType('gamepb.plantpb.HarvestRequest'),
      HarvestReply: root.lookupType('gamepb.plantpb.HarvestReply'),
      WaterLandRequest: root.lookupType('gamepb.plantpb.WaterLandRequest'),
      WaterLandReply: root.lookupType('gamepb.plantpb.WaterLandReply'),
      PlantRequest: root.lookupType('gamepb.plantpb.PlantRequest'),
      PlantReply: root.lookupType('gamepb.plantpb.PlantReply'),
      RemovePlantRequest: root.lookupType('gamepb.plantpb.RemovePlantRequest'),
      RemovePlantReply: root.lookupType('gamepb.plantpb.RemovePlantReply'),
      FertilizeRequest: root.lookupType('gamepb.plantpb.FertilizeRequest'),
      FertilizeReply: root.lookupType('gamepb.plantpb.FertilizeReply'),

      // Friend (gamepb.friendpb)
      FriendListRequest: root.lookupType('gamepb.friendpb.FriendListRequest'),
      FriendListReply: root.lookupType('gamepb.friendpb.FriendListReply'),

      // Item (gamepb.itempb)
      ItemBagRequest: root.lookupType('gamepb.itempb.ItemBagRequest'),
      ItemBagReply: root.lookupType('gamepb.itempb.ItemBagReply'),
    };

    return root;
  } catch (err) {
    console.error('[RealClient] Proto 加载失败:', err.message);
    throw err;
  }
}

// ========== 消息编码/解码（参考项目: network.js encodeMsg） ==========

/**
 * 编码消息（GateMessage 包装格式）
 * @param {string} serviceName - 服务名 (如 'gamepb.plantpb.PlantService')
 * @param {string} methodName - 方法名 (如 'Harvest')
 * @param {Buffer} bodyBytes - protobuf 编码后的请求体
 * @returns {Buffer} - GateMessage 编码后的二进制数据
 */
function encodeMsg(serviceName, methodName, bodyBytes) {
  const meta = types.GateMeta.create({
    service_name: serviceName,
    method_name: methodName,
    // trace_id, client_ts 等可选字段
  });

  const msg = types.GateMessage.create({
    meta: meta,
    body: bodyBytes,
  });

  return types.GateMessage.encode(msg).finish();
}

/**
 * 解码消息
 * @param {Buffer} buf - 接收到的二进制数据
 * @returns {object} - { meta, body, serviceName, methodName }
 */
function decodeMsg(buf) {
  const msg = types.GateMessage.decode(buf);
  return {
    meta: msg.meta,
    body: msg.body,
    serviceName: msg.meta?.service_name || '',
    methodName: msg.meta?.method_name || '',
  };
}

// ========== 主客户端类 ==========
class QQFarmRealClient {
  constructor(options = {}) {
    this.serverUrl = options.serverUrl || CONFIG.serverUrl;
    this.platform = options.platform || CONFIG.platform;
    this.code = null;      // 登录 code（从扫码/cookie 获取）
    this.openID = null;    // 用户 openID
    this.ws = null;
    this.isConnected = false;
    this.clientSeq = 0;
    this.heartbeatTimer = null;
    this.pendingCallbacks = new Map(); // seq -> callback

    // 状态
    this.userState = {
      uid: 0,
      gid: 0,
      nickName: '',
      level: 0,
      exp: 0,
      gold: 0,
    };

    // 回调
    this.onLogin = null;
    this.onFarmData = null;
    this.onFriendData = null;
    this.onNotify = null;
    this.onError = null;
  }

  // ========== 登录 ==========

  /**
   * 设置登录凭证并连接
   * @param {string} code - 登录 code（从 QQ 小程序扫码获取）
   * @param {string} platform - 'qq' 或 'wx'
   */
  async connect(code, platform = 'qq') {
    this.code = code;
    this.platform = platform;

    // 加载 proto
    await loadProto();

    // 构造 WebSocket URL（参考项目格式）
    const url = `${CONFIG.serverUrl}?platform=${CONFIG.platform}&os=${CONFIG.os}&ver=${CONFIG.clientVersion}&code=${code}&openID=`;
    console.log(`[RealClient] 连接: ${url}`);

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Origin': 'https://q.qq.com',
          },
        });

        this.ws.on('open', () => {
          console.log('[RealClient] WebSocket 已连接');
          this.isConnected = true;
          this._startHeartbeat();
          this._sendLogin((err) => {
            if (err) reject(err);
            else resolve(true);
          });
        });

        this.ws.on('message', (data) => {
          this._handleMessage(data);
        });

        this.ws.on('close', () => {
          console.log('[RealClient] WebSocket 已关闭');
          this.isConnected = false;
          this._stopHeartbeat();
        });

        this.ws.on('error', (err) => {
          console.error('[RealClient] WebSocket 错误:', err.message);
          if (this.onError) this.onError(err);
          reject(err);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * 发送登录请求（参考项目: sendLogin）
   */
  _sendLogin(callback) {
    const body = types.LoginRequest.encode(types.LoginRequest.create({
      platform: CONFIG.platform,
      code: this.code,
      client_version: CONFIG.clientVersion,
      device_info: CONFIG.device_info,
      // 其他可选字段...
    })).finish();

    this._sendMsg('gamepb.userpb.UserService', 'Login', body, (err, bodyBytes, meta) => {
      if (err) {
        console.error('[RealClient] 登录失败:', err);
        if (callback) callback(err);
        return;
      }

      const reply = types.LoginReply.decode(bodyBytes);
      console.log('[RealClient] 登录成功:', reply);

      // 保存用户状态
      this.userState.uid = reply.uid;
      this.userState.gid = reply.gid;
      this.userState.nickName = reply.nick_name;
      this.openID = reply.open_id;

      if (this.onLogin) this.onLogin(reply);
      if (callback) callback(null, reply);
    });
  }

  // ========== 心跳 ==========
  _startHeartbeat() {
    this._stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected) {
        this._sendHeartbeat();
      }
    }, CONFIG.heartbeatInterval);
  }

  _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  _sendHeartbeat() {
    try {
      const body = types.HeartbeatRequest.encode(types.HeartbeatRequest.create({
        timestamp: Date.now(),
      })).finish();
      this._sendMsg('gamepb.userpb.UserService', 'Heartbeat', body);
    } catch (err) {
      console.error('[RealClient] 心跳发送失败:', err.message);
    }
  }

  // ========== 消息发送/接收 ==========

  /**
   * 发送消息（参考项目: sendMsg）
   */
  _sendMsg(serviceName, methodName, bodyBytes, callback) {
    if (!this.isConnected || !this.ws) {
      if (callback) callback(new Error('WebSocket 未连接'));
      return false;
    }

    try {
      const encoded = encodeMsg(serviceName, methodName, bodyBytes);
      this.clientSeq++;

      if (callback) {
        this.pendingCallbacks.set(this.clientSeq, callback);
      }

      this.ws.send(encoded);
      return true;
    } catch (err) {
      console.error('[RealClient] 发送失败:', err.message);
      if (callback) callback(err);
      return false;
    }
  }

  /**
   * 处理接收消息
   */
  _handleMessage(data) {
    try {
      const msg = decodeMsg(data);
      console.log(`[RealClient] 收到: ${msg.serviceName}/${msg.methodName}`);

      // 处理响应（通过 seq 匹配 pending callback）
      // 注意：参考项目中用 meta.seq 匹配，这里简化

      // 处理推送通知
      if (msg.serviceName === 'gatepb.EventService' || msg.methodName.includes('Notify')) {
        if (this.onNotify) this.onNotify(msg);
      }
    } catch (err) {
      console.error('[RealClient] 消息解析失败:', err.message);
    }
  }

  // ========== API 方法 ==========

  /**
   * 获取所有土地/作物信息
   */
  async getAllLands() {
    const body = types.AllLandsRequest.encode(types.AllLandsRequest.create({})).finish();
    return new Promise((resolve, reject) => {
      this._sendMsg('gamepb.plantpb.PlantService', 'AllLands', body, (err, bodyBytes) => {
        if (err) reject(err);
        else resolve(types.AllLandsReply.decode(bodyBytes));
      });
    });
  }

  /**
   * 收获指定土地
   * @param {number[]} landIds - 土地ID数组
   */
  async harvest(landIds) {
    const body = types.HarvestRequest.encode(types.HarvestRequest.create({
      land_ids: landIds,
    })).finish();
    return new Promise((resolve, reject) => {
      this._sendMsg('gamepb.plantpb.PlantService', 'Harvest', body, (err, bodyBytes) => {
        if (err) reject(err);
        else resolve(types.HarvestReply.decode(bodyBytes));
      });
    });
  }

  /**
   * 浇水
   * @param {number[]} landIds - 土地ID数组
   */
  async waterLand(landIds) {
    const body = types.WaterLandRequest.encode(types.WaterLandRequest.create({
      land_ids: landIds,
    })).finish();
    return new Promise((resolve, reject) => {
      this._sendMsg('gamepb.plantpb.PlantService', 'WaterLand', body, (err, bodyBytes) => {
        if (err) reject(err);
        else resolve(types.WaterLandReply.decode(bodyBytes));
      });
    });
  }

  /**
   * 种植
   * @param {number} seedId - 种子ID
   * @param {number[]} landIds - 土地ID数组
   */
  async plant(seedId, landIds) {
    const body = types.PlantRequest.encode(types.PlantRequest.create({
      seed_id: seedId,
      land_ids: landIds,
    })).finish();
    return new Promise((resolve, reject) => {
      this._sendMsg('gamepb.plantpb.PlantService', 'Plant', body, (err, bodyBytes) => {
        if (err) reject(err);
        else resolve(types.PlantReply.decode(bodyBytes));
      });
    });
  }

  /**
   * 获取好友列表
   */
  async getFriendList() {
    const body = types.FriendListRequest.encode(types.FriendListRequest.create({})).finish();
    return new Promise((resolve, reject) => {
      this._sendMsg('gamepb.friendpb.FriendService', 'List', body, (err, bodyBytes) => {
        if (err) reject(err);
        else resolve(types.FriendListReply.decode(bodyBytes));
      });
    });
  }

  /**
   * 断开连接
   */
  disconnect() {
    this._stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }
}

module.exports = { QQFarmRealClient, CONFIG, loadProto };
