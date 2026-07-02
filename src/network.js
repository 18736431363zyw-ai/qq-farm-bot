/**
 * WebSocket 网络层 - 连接/消息编解码/登录/心跳
 * 来源: ref/mdai52/src/network.js (适配版)
 * 
 * 主要改动:
 * - 使用 src/utils.js 中的日志函数
 * - 使用 src/status.js 中的状态更新函数
 * - 登录成功后通过 farmEvents 通知 API 层
 * - 兼容 Cookie 注入登录（从 express-session 获取凭证）
 */

const WebSocket = require('ws');
const EventEmitter = require('events');
const { CONFIG } = require('./config');
const { types } = require('./proto');
const { toLong, toNum, syncServerTime, log, logWarn, logError, emitFarmEvent } = require('./utils');
const { updateStatusFromLogin, updateStatusGold, updateStatusLevel } = require('./status');
const cryptoWasm = require('./crypto-wasm');  // 新版协议：WASM加密

// ============ 事件发射器（推送通知 → API 层） ============
const networkEvents = new EventEmitter();

// ============ 内部状态 ============
let ws = null;
let clientSeq = 1;
let serverSeq = 0;
let heartbeatTimer = null;
let pendingCallbacks = new Map();

// ============ 用户状态（登录后设置） ============
const userState = {
    gid: 0,
    name: '',
    level: 0,
    gold: 0,
    exp: 0,
    connected: false,
};

function getUserState() {
    return { ...userState };
}

function setUserState(patch) {
    Object.assign(userState, patch);
}

// ============ 消息编解码 ============
async function encodeMsg(serviceName, methodName, bodyBytes) {
    if (!types.GateMessage) {
        throw new Error('Proto 未加载，请先调用 loadProto()');
    }

    // 新版协议：WASM加密 body
    let finalBody = bodyBytes || Buffer.alloc(0);
    try {
        finalBody = await cryptoWasm.encryptBuffer(finalBody);
    } catch (e) {
        logWarn('编码', `WASM加密失败: ${e.message}，降级为明文`);
    }

    const msg = types.GateMessage.create({
        meta: {
            service_name: serviceName,
            method_name: methodName,
            message_type: 1,  // 1=Request
            client_seq: toLong(clientSeq),
            server_seq: toLong(serverSeq),
        },
        body: finalBody,
    });

    const encoded = types.GateMessage.encode(msg).finish();
    clientSeq++;
    return encoded;
}

async function sendMsg(serviceName, methodName, bodyBytes, callback) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        logWarn('WS', `连接未打开，无法发送: ${serviceName}.${methodName}`);
        if (callback) callback(new Error('连接未打开'));
        return false;
    }

    const seq = clientSeq;
    let encoded;
    try {
        encoded = await encodeMsg(serviceName, methodName, bodyBytes);
    } catch (err) {
        if (callback) callback(err);
        return false;
    }

    if (callback) pendingCallbacks.set(seq, callback);

    // 再次检查连接状态（因为 await 期间可能断开）
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        if (callback) {
            pendingCallbacks.delete(seq);
            callback(new Error('连接已在加密途中关闭'));
        }
        return false;
    }

    try {
        ws.send(encoded);
    } catch (err) {
        if (callback) {
            pendingCallbacks.delete(seq);
            callback(err);
        }
        return false;
    }
    return true;
}

/** Promise 版发送 */
function sendMsgAsync(serviceName, methodName, bodyBytes, timeout = 10000) {
    return new Promise((resolve, reject) => {
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            reject(new Error(`连接未打开: ${serviceName}.${methodName}`));
            return;
        }

        const seq = clientSeq;
        const timer = setTimeout(() => {
            pendingCallbacks.delete(seq);
            reject(new Error(`请求超时: ${serviceName}.${methodName} (seq=${seq}, pending=${pendingCallbacks.size})`));
        }, timeout);

        sendMsg(serviceName, methodName, bodyBytes, (err, body, meta) => {
            clearTimeout(timer);
            if (err) reject(err);
            else resolve({ body, meta });
        });
    });
}

// ============ 消息处理 ============
async function handleMessage(data) {
    try {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        const msg = types.GateMessage.decode(buf);
        const meta = msg.meta;
        if (!meta) return;

        if (meta.server_seq) {
            const seq = toNum(meta.server_seq);
            if (seq > serverSeq) serverSeq = seq;
        }

        const msgType = meta.message_type;

        // 推送通知
        if (msgType === 3) {
            await handleNotify(msg);
            return;
        }

        // 响应
        if (msgType === 2) {
            const errorCode = toNum(meta.error_code);
            const clientSeqVal = toNum(meta.client_seq);

            const cb = pendingCallbacks.get(clientSeqVal);
            if (cb) {
                pendingCallbacks.delete(clientSeqVal);
                if (errorCode !== 0) {
                    cb(new Error(`${meta.service_name}.${meta.method_name} 错误: code=${errorCode} ${meta.error_message || ''}`));
                } else {
                    // 新版协议：WASM解密响应body
                    let responseBody = msg.body;
                    if (msg.body && msg.body.length > 0) {
                        try {
                            responseBody = await cryptoWasm.decryptBuffer(msg.body);
                        } catch (e) {
                            logWarn('响应', `WASM解密失败: ${e.message}`);
                        }
                    }
                    cb(null, responseBody, meta);
                }
            }
            return;
        }
    } catch (err) {
        // 解码失败时打印原始 hex，便于诊断
        const hex = (Buffer.isBuffer(data) ? data : Buffer.from(data)).toString('hex').substring(0, 200);
        logWarn('解码', `失败: ${err.message} | HEX: ${hex}`);
    }
}

// ============ 推送处理 ============
async function handleNotify(msg) {
    if (!msg.body || msg.body.length === 0) return;
    try {
        // 注意：推送消息（msgType=3）的body是明文protobuf，**不要**调用decryptBuffer！
        // 只有响应消息（msgType=2）才需要解密。
        const event = types.EventMessage.decode(msg.body);
        const type = event.message_type || '';
        const eventBody = event.body;

        log('推送', `类型: ${type}`);

        // 被踢下线
        if (type.includes('Kickout')) {
            try {
                const notify = types.KickoutNotify.decode(eventBody);
                logWarn('系统', `被踢下线! 原因: ${notify.reason_message || '未知'}`);
                emitFarmEvent('kickout', { reason: notify.reason_message });
            } catch (e) { }
            return;
        }

        // 土地状态变化（被放虫/放草/偷菜等）
        if (type.includes('LandsNotify')) {
            try {
                const notify = types.LandsNotify.decode(eventBody);
                const lands = notify.lands || [];
                log('推送', `土地变化通知: ${lands.length} 块`);
                networkEvents.emit('landsChanged', lands);
                emitFarmEvent('landsChanged', { lands });
            } catch (e) { }
            return;
        }

        // 物品变化（金币/经验）
        if (type.includes('ItemNotify')) {
            try {
                const notify = types.ItemNotify.decode(eventBody);
                const items = notify.items || [];
                for (const itemChg of items) {
                    const item = itemChg.item;
                    if (!item) continue;
                    const id = toNum(item.id);
                    const count = toNum(item.count);
                    const delta = toNum(itemChg.delta);

                    if (id === 1101 || id === 2) {
                        // 经验
                        userState.exp = count;
                        updateStatusLevel(userState.level, count);
                    } else if (id === 1 || id === 1001) {
                        // 金币
                        userState.gold = count;
                        updateStatusGold(count);
                        if (delta !== 0) {
                            emitFarmEvent('goldChange', { gold: count, delta, source: 'notify' });
                        }
                    }
                }
            } catch (e) { }
            return;
        }

        // 基础信息变化（升级等）
        if (type.includes('BasicNotify')) {
            try {
                const notify = types.BasicNotify.decode(eventBody);
                if (notify.basic) {
                    const oldLevel = userState.level;
                    userState.level = toNum(notify.basic.level) || userState.level;
                    userState.gold = toNum(notify.basic.gold) || userState.gold;
                    const exp = toNum(notify.basic.exp);
                    if (exp > 0) {
                        userState.exp = exp;
                        updateStatusLevel(userState.level, exp);
                    }
                    updateStatusGold(userState.gold);
                    if (userState.level !== oldLevel) {
                        log('系统', `升级! Lv${oldLevel} → Lv${userState.level}`);
                        emitFarmEvent('levelUp', { oldLevel, newLevel: userState.level });
                    }
                    emitFarmEvent('statusUpdate', { ...userState });
                }
            } catch (e) { }
            return;
        }

        // 好友申请
        if (type.includes('FriendApplicationReceivedNotify')) {
            try {
                const notify = types.FriendApplicationReceivedNotify.decode(eventBody);
                const applications = notify.applications || [];
                if (applications.length > 0) {
                    networkEvents.emit('friendApplicationReceived', applications);
                    emitFarmEvent('friendApplication', { applications });
                }
            } catch (e) { }
            return;
        }

        // 好友添加成功
        if (type.includes('FriendAddedNotify')) {
            try {
                const notify = types.FriendAddedNotify.decode(eventBody);
                const friends = notify.friends || [];
                if (friends.length > 0) {
                    log('好友', `新好友: ${friends.map(f => f.name || f.remark || `GID:${toNum(f.gid)}`).join(', ')}`);
                    emitFarmEvent('friendAdded', { friends });
                }
            } catch (e) { }
            return;
        }

        // 商品解锁
        if (type.includes('GoodsUnlockNotify')) {
            try {
                const notify = types.GoodsUnlockNotify.decode(eventBody);
                const goods = notify.goods_list || [];
                if (goods.length > 0) {
                    log('商店', `解锁 ${goods.length} 个新商品!`);
                    emitFarmEvent('goodsUnlocked', { goods });
                }
            } catch (e) { }
            return;
        }

        // 任务状态
        if (type.includes('TaskInfoNotify')) {
            try {
                const notify = types.TaskInfoNotify.decode(eventBody);
                if (notify.task_info) {
                    networkEvents.emit('taskInfoNotify', notify.task_info);
                    emitFarmEvent('taskUpdate', { taskInfo: notify.task_info });
                }
            } catch (e) { }
            return;
        }
    } catch (e) {
        logWarn('推送', `解码失败: ${e.message}`);
    }
}

// ============ 登录 ============
function sendLogin(onLoginSuccess) {
    const body = types.LoginRequest.encode(types.LoginRequest.create({
        sharer_id: toLong(0),
        sharer_open_id: '',
        device_info: CONFIG.device_info,
        share_cfg_id: toLong(0),
        scene_id: '1256',
        report_data: {
            callback: '', cd_extend_info: '', click_id: '', clue_token: '',
            minigame_channel: 'other', minigame_platid: 2, req_id: '', trackid: '',
        },
    })).finish();

    sendMsg('gamepb.userpb.UserService', 'Login', body, (err, bodyBytes, meta) => {
        if (err) {
            logError('登录', `失败: ${err.message}`);
            emitFarmEvent('loginError', { error: err.message });
            return;
        }

        try {
            const reply = types.LoginReply.decode(bodyBytes);

            userState.gid = toNum(reply.basic?.gid) || 0;
            userState.name = reply.basic?.name || '未知';
            userState.level = toNum(reply.basic?.level) || 0;
            userState.gold = toNum(reply.basic?.gold) || 0;
            userState.exp = toNum(reply.basic?.exp) || 0;

            updateStatusFromLogin({
                name: userState.name,
                level: userState.level,
                gold: userState.gold,
                exp: userState.exp,
            });

            console.log('');
            console.log('========== 真实协议登录成功 ==========');
            console.log(`  GID:    ${userState.gid}`);
            console.log(`  昵称:   ${userState.name}`);
            console.log(`  等级:   ${userState.level}`);
            console.log(`  金币:   ${userState.gold}`);
            if (reply.time_now_millis) {
                syncServerTime(toNum(reply.time_now_millis));
                console.log(`  时间:   ${new Date(toNum(reply.time_now_millis)).toLocaleString()}`);
            }
            console.log('======================================');
            console.log('');

            userState.connected = true;
            emitFarmEvent('login', { ...userState });
            startHeartbeat();

            if (onLoginSuccess) onLoginSuccess();
        } catch (e) {
            logError('登录', `解码失败: ${e.message}`);
            emitFarmEvent('loginError', { error: e.message });
        }
    });
}

// ============ 心跳 ============
let lastHeartbeatResponse = Date.now();
let heartbeatMissCount = 0;

function startHeartbeat() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    lastHeartbeatResponse = Date.now();
    heartbeatMissCount = 0;

    heartbeatTimer = setInterval(() => {
        if (!userState.gid) return;

        const timeSinceLastResponse = Date.now() - lastHeartbeatResponse;
        if (timeSinceLastResponse > 60000) {
            heartbeatMissCount++;
            logWarn('心跳', `连接可能已断开 (${Math.round(timeSinceLastResponse / 1000)}s 无响应)`);
            if (heartbeatMissCount >= 2) {
                log('心跳', '尝试重连...');
                pendingCallbacks.forEach((cb) => {
                    try { cb(new Error('连接超时')); } catch (e) { }
                });
                pendingCallbacks.clear();
            }
        }

        const body = types.HeartbeatRequest.encode(types.HeartbeatRequest.create({
            gid: toLong(userState.gid),
            client_version: CONFIG.clientVersion,
        })).finish();

        sendMsg('gamepb.userpb.UserService', 'Heartbeat', body, (err, replyBody) => {
            if (err || !replyBody) return;
            lastHeartbeatResponse = Date.now();
            heartbeatMissCount = 0;
            try {
                const reply = types.HeartbeatReply.decode(replyBody);
                if (reply.server_time) syncServerTime(toNum(reply.server_time));
            } catch (e) { }
        });
    }, CONFIG.heartbeatInterval);
}

// ============ WebSocket 连接 ============
function connect(code, onLoginSuccess) {
    if (ws) {
        ws.close();
        ws = null;
    }

    const url = `${CONFIG.serverUrl}?platform=${CONFIG.platform}&os=${CONFIG.os}&ver=${CONFIG.clientVersion}&code=${code}&openID=`;

    log('WS', `连接: ${CONFIG.serverUrl}`);

    // 详细诊断日志
    log('WS', `URL: ${url}`);
    log('WS', `Platform: ${CONFIG.platform}, OS: ${CONFIG.os}, Ver: ${CONFIG.clientVersion}`);

    ws = new WebSocket(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13)',
            'Origin': 'https://gate-obt.nqf.qq.com',
        },
    });

    ws.binaryType = 'arraybuffer';

    ws.on('open', () => {
        log('WS', '连接已打开，发送登录请求...');
        // 立即发送登录（服务器可能很快关闭连接）
        sendLogin(onLoginSuccess);
        // 同时设置一个"服务器响应"超时，5秒内没收到任何消息说明服务器立即关闭
        setTimeout(() => {
            if (userState && !userState.connected && !userState.gid) {
                logWarn('WS', '5秒内未收到任何服务器消息，怀疑连接被 WAF/IP 封锁');
            }
        }, 5000);
    });

    ws.on('message', (data) => {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        // 记录原始字节，便于诊断
        if (buf.length < 200) {
            log('WS', `收到消息 ${buf.length}B: ${buf.toString('hex')}`);
        } else {
            log('WS', `收到消息 ${buf.length}B (前200hex): ${buf.toString('hex').substring(0, 200)}`);
        }
        handleMessage(buf);
    });

    ws.on('close', (code, reason) => {
        const reasonStr = reason ? reason.toString() : 'none';
        logWarn('WS', `连接关闭 (code=${code}, reason=${reasonStr})`);
        userState.connected = false;
        cleanup(code, reasonStr);
        emitFarmEvent('disconnected', { code, reason: reasonStr });
    });

    ws.on('error', (err) => {
        logError('WS', `错误: ${err.message}`);
        emitFarmEvent('wsError', { error: err.message });
    });

    ws.on('unexpected-response', (req, res) => {
        const status = res.statusCode;
        let body = '';
        res.on('data', (chunk) => { body += chunk.toString(); });
        res.on('end', () => {
            logWarn('WS', `unexpected-response: HTTP ${status} ${res.statusMessage} | body: ${body.substring(0, 200)}`);
        });
    });
}

function cleanup(closeCode = null, closeReason = null) {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
    const errMsg = closeCode !== null
        ? `连接被服务器关闭 (code=${closeCode}, reason=${closeReason})`
        : '连接已关闭';
    pendingCallbacks.forEach((cb) => {
        try { cb(new Error(errMsg)); } catch (e) { }
    });
    pendingCallbacks.clear();
}

function disconnect() {
    userState.connected = false;
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
    if (ws) { ws.close(); ws = null; }
    pendingCallbacks.clear();
    log('WS', '主动断开连接');
}

function getWs() { return ws; }

function isConnected() { return userState.connected && ws && ws.readyState === WebSocket.OPEN; }

module.exports = {
    connect, disconnect, cleanup, getWs, isConnected,
    sendMsg, sendMsgAsync,
    getUserState, setUserState,
    networkEvents,
};
