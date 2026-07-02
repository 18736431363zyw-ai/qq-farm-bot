/**
 * 通用工具函数
 * 来源: ref/mdai52/src/utils.js (适配版)
 */

const Long = require('long');
const { EventEmitter } = require('events');

// ============ 日志 ============
const LOG_COLORS = {
    reset: '\x1b[0m', red: '\x1b[31m', green: '\x1b[32m',
    yellow: '\x1b[33m', blue: '\x1b[34m', magenta: '\x1b[35m',
    cyan: '\x1b[36m', gray: '\x1b[90m',
};

// 全局日志级别
let LOG_LEVEL = process.env.NODE_ENV === 'production' ? 'info' : 'debug';

function log(tag, ...args) {
    const prefix = `${LOG_COLORS.cyan}[${new Date().toLocaleTimeString()}]${LOG_COLORS.reset} ${LOG_COLORS.green}[${tag}]${LOG_COLORS.reset}`;
    console.log(prefix, ...args);
}

function logWarn(tag, ...args) {
    const prefix = `${LOG_COLORS.yellow}[${new Date().toLocaleTimeString()}]${LOG_COLORS.reset} ${LOG_COLORS.yellow}[WARN][${tag}]${LOG_COLORS.reset}`;
    console.warn(prefix, ...args);
}

function logError(tag, ...args) {
    const prefix = `${LOG_COLORS.red}[${new Date().toLocaleTimeString()}]${LOG_COLORS.reset} ${LOG_COLORS.red}[ERROR][${tag}]${LOG_COLORS.reset}`;
    console.error(prefix, ...args);
}

function logDebug(tag, ...args) {
    if (LOG_LEVEL !== 'debug') return;
    const prefix = `${LOG_COLORS.gray}[${new Date().toLocaleTimeString()}]${LOG_COLORS.reset} ${LOG_COLORS.gray}[DEBUG][${tag}]${LOG_COLORS.reset}`;
    console.log(prefix, ...args);
}

// ============ Long/Number 互转 ============
function toLong(value) {
    if (!value && value !== 0) return Long.fromNumber(0);
    if (Long.isLong(value)) return value;
    if (typeof value === 'number') return Long.fromNumber(Math.floor(value));
    if (typeof value === 'string') return Long.fromString(value);
    return Long.fromNumber(0);
}

function toNum(value) {
    if (!value && value !== 0) return 0;
    if (typeof value === 'number') return Math.floor(value);
    if (Long.isLong(value)) return value.toNumber();
    if (typeof value === 'string') return parseInt(value, 10) || 0;
    if (value && typeof value === 'object' && value.low !== undefined && value.high !== undefined) {
        return Long.fromBits(value.low, value.high, value.unsigned || false).toNumber();
    }
    return 0;
}

// ============ 服务器时间同步 ============
let serverTimeOffset = 0;

function syncServerTime(serverTimeMs) {
    const localNow = Date.now();
    serverTimeOffset = serverTimeMs - localNow;
    logDebug('时间', `服务器时间偏移: ${serverTimeOffset}ms (本地=${localNow}, 服务器=${serverTimeMs})`);
}

function getServerTimeMs() {
    return Date.now() + serverTimeOffset;
}

function getServerTimeSec() {
    return Math.floor(getServerTimeMs() / 1000);
}

function toTimeSec(ms) {
    return Math.floor(ms / 1000);
}

// ============ sleep ============
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============ 事件总线（协议层 → API 层） ============
const farmEvents = new EventEmitter();

// 发出农场事件（协议层调用）
function emitFarmEvent(event, data) {
    farmEvents.emit(event, data);
}

// 监听农场事件（API 层调用）
function onFarmEvent(event, handler) {
    farmEvents.on(event, handler);
}

module.exports = {
    log, logWarn, logError, logDebug,
    toLong, toNum,
    syncServerTime, getServerTimeMs, getServerTimeSec, toTimeSec,
    sleep,
    farmEvents, emitFarmEvent, onFarmEvent,
};
