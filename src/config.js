/**
 * 配置常量与枚举定义
 * 来源: ref/mdai52/src/config.js
 */

const CONFIG = {
    // 真实 WebSocket 服务器
    serverUrl: 'wss://gate-obt.nqf.qq.com/prod/ws',

    // 客户端版本（需与小程序版本匹配 - 2026-07 最新版）
    clientVersion: '1.6.2.18_20260227',

    // 平台: 'qq' 或 'wx'
    platform: 'qq',

    os: 'iOS',

    // 心跳间隔（毫秒）
    heartbeatInterval: 25000,

    // 设备信息
    device_info: {
        client_version: '1.6.2.18_20260227',
        sys_software: 'iOS 26.2.1',
        network: 'wifi',
        memory: '7672',
        device_id: 'iPhone X<iPhone18,3>',
    },

    // 巡田间隔（毫秒）
    farmCheckInterval: 1000,
    friendCheckInterval: 10000,
};

// 生长阶段枚举
const PlantPhase = {
    UNKNOWN: 0,
    SEED: 1,
    GERMINATION: 2,
    SMALL_LEAVES: 3,
    LARGE_LEAVES: 4,
    BLOOMING: 5,
    MATURE: 6,
    DEAD: 7,
};

const PHASE_NAMES = ['未知', '种子', '发芽', '小叶', '大叶', '开花', '成熟', '枯死'];

module.exports = { CONFIG, PlantPhase, PHASE_NAMES };
