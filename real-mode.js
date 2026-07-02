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
    getUserState, setUserState, networkEvents,
} = require('./src/network');
const { getLogin, isLoggedIn } = require('./auth-state');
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
let mode = 'simulation'; // simulation | authDemo | real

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

    // 等待连接建立（最多 15 秒）
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            loginStatus = 'error';
            loginError = '连接超时（服务器未响应）';
            reject(new Error('连接超时（服务器未响应）'));
        }, 15000);

        // 监听事件
        onFarmEvent('login', () => {
            clearTimeout(timeout);
            mode = 'real';
            resolve(true);
        });
        onFarmEvent('loginError', ({ error }) => {
            clearTimeout(timeout);
            loginStatus = 'error';
            loginError = error;
            reject(new Error(error));
        });
        onFarmEvent('disconnected', ({ code, reason }) => {
            clearTimeout(timeout);
            loginStatus = 'error';
            const msg = reason && reason !== 'none'
                ? `连接被关闭: ${reason} (code=${code})`
                : `连接被关闭 (code=${code})`;
            loginError = msg;
            reject(new Error(msg));
        });
        onFarmEvent('wsError', ({ error }) => {
            clearTimeout(timeout);
            loginStatus = 'error';
            loginError = `网络错误: ${error}`;
            reject(new Error(`网络错误: ${error}`));
        });
    });
}

function switchToSimulation() {
    if (isConnected()) disconnect();
    stopFarmCheckLoop();
    mode = 'simulation';
    loginStatus = 'idle';
    loginCode = null;
    loginError = null;
    cachedFarmData = null;
    cachedLands = [];
    console.log('[RealMode] 已切换到模拟模式');
}

// ============ 演示数据生成（体验模式） ============
function generateDemoLands() {
    const now = Math.floor(Date.now() / 1000);
    const lands = [];
    // 12块地，根据 crop_grow_time 计算成熟时间
    const stages = [
        { seed: 1011, name: '白萝卜', plantedAt: now - 3000 },  // 1小时
        { seed: 1011, name: '白萝卜', plantedAt: now - 3500 },
        { seed: 1012, name: '草莓', plantedAt: now - 6000 },     // 2小时
        { seed: 1012, name: '草莓', plantedAt: now - 7000 },
        { seed: 1013, name: '西瓜', plantedAt: now - 10000 },    // 3小时
        { seed: 1013, name: '西瓜', plantedAt: now - 11000 },
        { seed: 1014, name: '玉米', plantedAt: now - 14000 },    // 4小时
        { seed: 1014, name: '玉米', plantedAt: now - 15000 },
        { seed: 1015, name: '南瓜', plantedAt: now - 17000 },    // 5小时
        { seed: 1015, name: '南瓜', plantedAt: now - 18000 },
        { seed: 0, name: '空地', plantedAt: 0 },                  // 空地
        { seed: 0, name: '空地', plantedAt: 0 },
    ];

    for (let i = 0; i < stages.length; i++) {
        const s = stages[i];
        if (s.seed === 0) {
            lands.push({
                land_id: i + 1,
                seed_id: 0,
                crop_name: '空地',
                planted_at: 0,
                mature_at: 0,
                mature_time_left: 0,
                is_empty: true,
                is_mature: false,
                is_dead: false,
                weed_num: 0,
                insect_num: 0,
                water_times: 0,
                fertilizer_times: 0,
            });
            continue;
        }
        const growTime = 3600; // 简化为1小时
        const matureAt = s.plantedAt + growTime;
        const timeLeft = Math.max(0, matureAt - now);
        const isMature = timeLeft === 0;
        const hasWeed = i === 9;  // 演示一块地有草
        const hasInsect = i === 7; // 演示一块地有虫
        lands.push({
            land_id: i + 1,
            seed_id: s.seed,
            crop_name: s.name,
            planted_at: s.plantedAt,
            mature_at: matureAt,
            mature_time_left: timeLeft,
            is_empty: false,
            is_mature: isMature,
            is_dead: false,
            weed_num: hasWeed ? 1 : 0,
            insect_num: hasInsect ? 1 : 0,
            water_times: isMature ? 0 : 1,
            fertilizer_times: 0,
        });
    }
    return lands;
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
        const login = getLogin();
        const computedMode = isConnected() ? 'real' : (mode === 'authDemo' ? 'authDemo' : 'simulation');
        res.json({
            mode: computedMode,
            connected: isConnected(),
            loginStatus,
            loginError,
            auth: login ? {
                loggedIn: true,
                uin: login.uin,
                nickName: login.nickName,
                loginMethod: login.loginMethod,
            } : { loggedIn: false },
            user: (isConnected() || mode === 'authDemo') ? {
                gid: userState.gid,
                name: userState.name,
                level: userState.level,
                gold: userState.gold,
                exp: userState.exp,
            } : null,
            autoSettings: { ...autoSettings },
        });
    });

    // POST /real/connect/from-auth - 使用当前 Cookie 登录身份进入体验模式
    // 限制：实际未连接腾讯服务器，仅使用 auth 信息填充用户状态 + 演示农场数据
    app.post('/real/connect/from-auth', (req, res) => {
        const login = getLogin();
        if (!login) {
            return res.status(400).json({
                success: false,
                error: '尚未通过 Cookie 登录，请先在“QQ 扫码登录”区域注入 Cookie',
            });
        }

        // 填充 userState（仅使用 auth 提供的身份信息）
        setUserState({
            gid: Number(login.uin) || 0,
            name: login.nickName || 'QQ用户',
            level: 0,   // 真实等级需连接服务器后获取
            gold: 0,    // 真实金币需连接服务器后获取
            exp: 0,
        });

        mode = 'authDemo';
        loginStatus = 'connected';
        loginError = null;

        console.log('[RealMode] 体验模式已启动，使用 auth 身份:', login.uin, login.nickName);
        res.json({
            success: true,
            mode: 'authDemo',
            message: '体验模式已启动！已使用登录身份，但需 QQ 开发者 code 才能连接真实服务器',
            user: {
                uin: login.uin,
                nickName: login.nickName,
            },
            note: '当前为体验模式：使用你的登录身份显示真实接口，农场数据为演示',
        });
    });

    // POST /real/mode/simulation - 切换到模拟模式
    app.post('/real/mode/simulation', (req, res) => {
        switchToSimulation();
        mode = 'simulation';
        res.json({ success: true, message: '已切换到模拟模式' });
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

    // GET /real/farm/lands - 获取土地信息
    app.get('/real/farm/lands', async (req, res) => {
        if (isConnected()) {
            try {
                const reply = await getAllLands();
                const lands = (reply.lands || []).map(formatLand);
                return res.json({ success: true, lands, source: 'real' });
            } catch (err) {
                return res.status(500).json({ success: false, error: err.message });
            }
        }
        if (mode === 'authDemo') {
            // 体验模式：返回演示农场数据 + 当前登录身份
            const login = getLogin();
            const demoLands = generateDemoLands();
            return res.json({
                success: true,
                mode: 'authDemo',
                source: 'demo',
                user: { uin: login?.uin, nickName: login?.nickName },
                lands: demoLands,
                note: '体验模式：数据为演示，需 QQ 开发者 code 才能获取真实农场数据',
            });
        }
        return res.status(400).json({ success: false, error: '未连接真实服务器' });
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
