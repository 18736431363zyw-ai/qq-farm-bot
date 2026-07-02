/**
 * 真实协议模式 - 完整集成
 * 
 * 将 src/ 下的协议模块接入 Express 服务器，
 * 通过 HTTP API 暴露真实协议操作。
 * 
 * 架构:
 *   HTTP API (Express) ←→ RealQQFarm (协议层) ←→ WebSocket (QQ服务器)
 */

const { CONFIG } = require('./src/config');
const { loadProto } = require('./src/proto');
const {
    connect, disconnect, isConnected,
    getUserState, networkEvents,
} = require('./src/network');
const {
    getAllLands, harvest, waterLand, weedOut, insecticide,
    removePlant, plant, getBag, getShopProfiles, buyGoods,
    formatLand, getCropName, getCropExp, getCropGrowTime,
    enableAutoHarvest, enableAutoPlant, enableAutoWater,
    enableAutoWeed, enableAutoInsect, enableAutoFertilize,
    startFarmCheckLoop, stopFarmCheckLoop, checkFarmOnce,
    autoSettings,
} = require('./src/farm');
const { getQQFarmCodeByScan, generateQRCodeImage } = require('./src/qqQrLogin');
const { onFarmEvent, log, logWarn, logError } = require('./src/utils');

// ============ 内部状态 ============
let isInitialized = false;
let isProtoLoaded = false;
let loginCode = null;
let loginStatus = 'idle'; // idle | connecting | connected | error
let loginError = null;

// 当前农场数据（缓存）
let cachedFarmData = null;
let cachedLands = [];

// ============ 初始化 ============
async function initialize() {
    if (isInitialized) return;
    try {
        console.log('[RealMode] 加载 Protobuf 定义...');
        await loadProto();
        isProtoLoaded = true;
        console.log('[RealMode] Protobuf 加载完成');
        setupEventHandlers();
        isInitialized = true;
    } catch (err) {
        console.error('[RealMode] 初始化失败:', err.message);
        throw err;
    }
}

// ============ 事件处理 ============
function setupEventHandlers() {
    // 农场数据更新
    onFarmEvent('farmData', ({ lands }) => {
        cachedLands = lands;
        cachedFarmData = {
            lands,
            timestamp: Date.now(),
        };
    });

    // 登录成功
    onFarmEvent('login', (data) => {
        loginStatus = 'connected';
        loginError = null;
        console.log('[RealMode] 真实协议登录成功:', data.name);
    });

    // 登录失败
    onFarmEvent('loginError', ({ error }) => {
        loginStatus = 'error';
        loginError = error;
        console.error('[RealMode] 登录失败:', error);
    });

    // 断开连接
    onFarmEvent('disconnected', ({ code }) => {
        loginStatus = 'idle';
        cachedFarmData = null;
        cachedLands = [];
        stopFarmCheckLoop();
        console.warn('[RealMode] 连接断开 (code=' + code + ')');
    });

    // 被踢下线
    onFarmEvent('kickout', ({ reason }) => {
        loginStatus = 'error';
        loginError = '被踢下线: ' + reason;
        cachedFarmData = null;
        cachedLands = [];
        stopFarmCheckLoop();
    });

    // 收获通知
    onFarmEvent('harvest', ({ count, gold }) => {
        log('真实模式', `收获 ${count} 块, 金币 +${gold}`);
    });

    // 金币变化
    onFarmEvent('goldChange', ({ gold, delta }) => {
        log('金币', `${delta > 0 ? '+' : ''}${delta} → ${gold}`);
    });
}

// ============ 模式切换 ============
async function switchToRealMode(code) {
    if (!isProtoLoaded) await initialize();
    if (isConnected()) {
        disconnect();
        await new Promise(r => setTimeout(r, 1000));
    }

    loginStatus = 'connecting';
    loginCode = code;

    console.log('[RealMode] 连接真实服务器...');

    connect(code, () => {
        // 登录成功后自动开始农场检查循环
        startFarmCheckLoop(5000);
    });

    // 等待连接建立（最多 10 秒）
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            loginStatus = 'error';
            loginError = '连接超时';
            reject(new Error('连接超时'));
        }, 10000);

        const checkConnected = () => {
            if (isConnected() && loginStatus === 'connected') {
                clearTimeout(timeout);
                resolve(true);
            }
        };

        // 监听事件
        onFarmEvent('login', () => {
            clearTimeout(timeout);
            resolve(true);
        });
        onFarmEvent('loginError', ({ error }) => {
            clearTimeout(timeout);
            reject(new Error(error));
        });
    });
}

function switchToSimulation() {
    if (isConnected()) disconnect();
    stopFarmCheckLoop();
    loginStatus = 'idle';
    loginCode = null;
    loginError = null;
    cachedFarmData = null;
    cachedLands = [];
    console.log('[RealMode] 已切换到模拟模式');
}

// ============ Express 路由 ============
function registerRoutes(app) {
    // 延迟初始化（首次访问时初始化）
    app.use('/real', async (req, res, next) => {
        if (!isInitialized) {
            try { await initialize(); } catch (e) { /* continue */ }
        }
        next();
    });

    // GET /real/mode/status - 当前模式状态
    app.get('/real/mode/status', (req, res) => {
        const userState = getUserState();
        res.json({
            mode: isConnected() ? 'real' : 'simulation',
            connected: isConnected(),
            loginStatus,
            loginError,
            user: isConnected() ? {
                gid: userState.gid,
                name: userState.name,
                level: userState.level,
                gold: userState.gold,
                exp: userState.exp,
            } : null,
            autoSettings: { ...autoSettings },
        });
    });

    // POST /real/mode/switch - 切换到真实模式
    app.post('/real/mode/switch', async (req, res) => {
        try {
            const { code } = req.body;
            if (!code) {
                return res.status(400).json({ success: false, error: '缺少 login code 参数' });
            }

            await switchToRealMode(code);
            res.json({ success: true, message: '已切换到真实模式' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/mode/simulation - 切换到模拟模式
    app.post('/real/mode/simulation', (req, res) => {
        switchToSimulation();
        res.json({ success: true, message: '已切换到模拟模式' });
    });

    // GET /real/farm/lands - 获取土地信息
    app.get('/real/farm/lands', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const reply = await getAllLands();
            const lands = (reply.lands || []).map(formatLand);
            res.json({ success: true, lands });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/harvest - 收获
    app.post('/real/farm/harvest', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { land_ids } = req.body;
            const result = await harvest(land_ids || []);
            res.json({
                success: true,
                gain_gold: result.gain_gold?.toNumber?.() || 0,
                message: `收获成功，收益 ${result.gain_gold?.toNumber?.() || 0} 金币`,
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/plant - 种植
    app.post('/real/farm/plant', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { seed_id, land_ids } = req.body;
            if (!seed_id) {
                return res.status(400).json({ success: false, error: '缺少 seed_id 参数' });
            }
            const result = await plant(seed_id, land_ids || []);
            res.json({ success: true, message: `种植成功: ${getCropName(seed_id)}` });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/water - 浇水
    app.post('/real/farm/water', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { land_ids } = req.body;
            await waterLand(land_ids || []);
            res.json({ success: true, message: '浇水成功' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/weed - 除草
    app.post('/real/farm/weed', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { land_ids } = req.body;
            await weedOut(land_ids || []);
            res.json({ success: true, message: '除草成功' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/insect - 除虫
    app.post('/real/farm/insect', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { land_ids } = req.body;
            await insecticide(land_ids || []);
            res.json({ success: true, message: '除虫成功' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/farm/remove - 铲除
    app.post('/real/farm/remove', async (req, res) => {
        if (!isConnected()) {
            return res.status(400).json({ success: false, error: '未连接真实服务器' });
        }
        try {
            const { land_ids } = req.body;
            await removePlant(land_ids || []);
            res.json({ success: true, message: '铲除成功' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // GET /real/farm/crops - 获取作物信息
    app.get('/real/farm/crops', (req, res) => {
        // 返回内置作物数据
        const crops = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(id => ({
            id,
            name: getCropName(id),
            exp: getCropExp(id),
            grow_time: getCropGrowTime(id),
        }));
        res.json({ success: true, crops });
    });

    // POST /real/auto/harvest - 开启/关闭自动收获
    app.post('/real/auto/harvest', (req, res) => {
        const enabled = req.body?.enabled ?? (req.query?.enabled === 'true');
        enableAutoHarvest(!!enabled);
        res.json({ success: true, autoHarvest: autoSettings.harvest });
    });

    // POST /real/auto/plant - 开启/关闭自动种植
    app.post('/real/auto/plant', (req, res) => {
        const enabled = req.body?.enabled ?? (req.query?.enabled === 'true');
        enableAutoPlant(!!enabled);
        res.json({ success: true, autoPlant: autoSettings.plant });
    });

    // POST /real/auto/water - 开启/关闭自动浇水
    app.post('/real/auto/water', (req, res) => {
        const enabled = req.body?.enabled ?? (req.query?.enabled === 'true');
        enableAutoWater(!!enabled);
        res.json({ success: true, autoWater: autoSettings.water });
    });

    // POST /real/auto/weed - 开启/关闭自动除草
    app.post('/real/auto/weed', (req, res) => {
        const enabled = req.body?.enabled ?? (req.query?.enabled === 'true');
        enableAutoWeed(!!enabled);
        res.json({ success: true, autoWeed: autoSettings.weed });
    });

    // POST /real/auto/insect - 开启/关闭自动除虫
    app.post('/real/auto/insect', (req, res) => {
        const enabled = req.body?.enabled ?? (req.query?.enabled === 'true');
        enableAutoInsect(!!enabled);
        res.json({ success: true, autoInsect: autoSettings.insect });
    });

    // GET /real/login/qr - 获取 QQ 扫码二维码
    app.get('/real/login/qr', async (req, res) => {
        try {
            // 此方式需要 QQ 开发者工具账号
            // 如果不可用，返回提示信息
            const result = await getQQFarmCodeByScan(
                (dataUri) => { /* QR ready */ },
                (status) => { /* status update */ },
                { timeoutMs: 60000 }
            );
            res.json({ success: true, code: result });
        } catch (err) {
            // 扫码不可用（需要开发者账号），返回提示
            res.json({
                success: false,
                instruction: true,
                steps: [
                    '此登录方式需要 QQ 开发者账号',
                    '方案1: 在 https://q.qq.com 注册开发者 → 使用 devtoolAuth API',
                    '方案2: 通过 Cookie 注入方式（见 /api/auth/cookie）',
                    '方案3: 使用浏览器 F12 抓包获取 login code',
                ],
            });
        }
    });

    // POST /real/login/connect - 直接通过 login code 连接
    app.post('/real/login/connect', async (req, res) => {
        const { code, platform } = req.body;
        if (!code) {
            return res.status(400).json({ success: false, error: '缺少 code 参数' });
        }
        try {
            if (platform) CONFIG.platform = platform;
            await switchToRealMode(code);
            const state = getUserState();
            res.json({
                success: true,
                message: '真实协议连接成功',
                user: {
                    gid: state.gid,
                    name: state.name,
                    level: state.level,
                    gold: state.gold,
                },
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    // POST /real/disconnect - 断开连接
    app.post('/real/disconnect', (req, res) => {
        switchToSimulation();
        res.json({ success: true, message: '已断开真实协议连接' });
    });

    // GET /real/status - SSE 流式状态推送
    app.get('/real/status/stream', (req, res) => {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();

        // 发送初始状态
        const userState = getUserState();
        res.write(`data: ${JSON.stringify({ type: 'init', user: userState, connected: isConnected() })}\n\n`);

        const handler = (data) => {
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        };

        onFarmEvent('statusUpdate', handler);
        onFarmEvent('goldChange', handler);
        onFarmEvent('levelUp', handler);
        onFarmEvent('harvest', handler);
        onFarmEvent('login', handler);
        onFarmEvent('loginError', handler);
        onFarmEvent('disconnected', handler);

        req.on('close', () => {
            // 清理（不取消事件注册，因为事件总线是共享的）
        });
    });

    console.log('[RealMode] 路由已注册到 /real/*');
}

module.exports = { registerRoutes, initialize, switchToRealMode, switchToSimulation };
