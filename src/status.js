/**
 * 状态显示模块（适配 Express 服务器）
 * 来源: ref/mdai52/src/status.js (适配版)
 * 
 * 注意：原始版本使用终端状态栏，在服务器环境下
 * 我们将状态变化通过 EventEmitter 传递给 API 层
 */

const { emitFarmEvent } = require('./utils');

// ============ 状态存储 ============
const statusState = {
    platform: 'qq',
    name: '',
    level: 0,
    exp: 0,
    gold: 0,
    expProgress: 0,
};

// ============ 状态更新函数（协议层调用） ============

function updateStatusPlatform(platform) {
    statusState.platform = platform;
    emitFarmEvent('statusUpdate', { ...statusState });
}

function updateStatusFromLogin(data) {
    statusState.name = data.name || '';
    statusState.level = data.level || 0;
    statusState.gold = data.gold || 0;
    statusState.exp = data.exp || 0;
    emitFarmEvent('login', { ...statusState });
    emitFarmEvent('statusUpdate', { ...statusState });
}

function updateStatusGold(gold) {
    statusState.gold = gold;
    emitFarmEvent('goldChange', { gold });
    emitFarmEvent('statusUpdate', { ...statusState });
}

function updateStatusLevel(level, exp) {
    statusState.level = level;
    statusState.exp = exp || statusState.exp;
    emitFarmEvent('levelChange', { level, exp });
    emitFarmEvent('statusUpdate', { ...statusState });
}

// ============ 状态栏初始化/清理（空操作，在 Express 下不需要） ============
function initStatusBar() { /* 服务器模式不需要终端状态栏 */ }
function cleanupStatusBar() { /* 同上 */ }
function setStatusPlatform(p) { statusState.platform = p; }

// ============ 获取当前状态 ============
function getStatusState() {
    return { ...statusState };
}

module.exports = {
    initStatusBar, cleanupStatusBar, setStatusPlatform,
    updateStatusFromLogin, updateStatusGold, updateStatusLevel,
    getStatusState,
};
