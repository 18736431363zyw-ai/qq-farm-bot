/**
 * 微信小程序登录路由
 * 
 * 流程：小程序 wx.login() 拿 code → 后端换 openid → 创建/查找用户 → 返回 JWT
 */

const jwt = require('jsonwebtoken');
const db = require('../db');
const { code2session, getFarmTemplateId } = require('../wx-api');

const JWT_SECRET = process.env.JWT_SECRET || 'qq-farm-bot-jwt-secret-change-me';
const JWT_EXPIRES = '30d';

function registerWxAuthRoutes(app) {
  // ==================== 微信登录 ====================
  // POST /api/wx/login
  // Body: { code, nickname?, avatar? }
  app.post('/api/wx/login', async (req, res) => {
    try {
      const { code, nickname, avatar } = req.body;
      if (!code) {
        return res.status(400).json({ success: false, error: '缺少登录凭证 code' });
      }

      // 用 code 换 openid
      const session = await code2session(code);
      console.log('[WX] 登录成功, openid:', session.openid.substring(0, 10) + '...');

      // 创建或更新用户
      const user = db.upsertUser(session.openid, {
        wx_unionid: session.unionid,
        wx_nickname: nickname || '',
        wx_avatar: avatar || '',
      });

      // 生成 JWT
      const token = jwt.sign(
        { openid: session.openid, uid: user.id },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES }
      );

      return res.json({
        success: true,
        token,
        user: {
          id: user.id,
          openid: user.wx_openid,
          nickname: user.wx_nickname,
          avatar: user.wx_avatar,
          qqBound: !!user.qq_uin,
          qqNickname: user.qq_nickname || null,
        },
      });
    } catch (err) {
      console.error('[WX] 登录失败:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==================== 获取用户信息 ====================
  // GET /api/wx/user
  // Header: Authorization: Bearer <token>
  app.get('/api/wx/user', authMiddleware, (req, res) => {
    const user = db.getUserByOpenid(req.openid);
    if (!user) {
      return res.status(404).json({ success: false, error: '用户不存在' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        openid: user.wx_openid,
        nickname: user.wx_nickname,
        avatar: user.wx_avatar,
        qqBound: !!user.qq_uin,
        qqNickname: user.qq_nickname || null,
        qqUin: user.qq_uin || null,
        loginMethod: user.login_method,
        autoHarvest: !!user.auto_harvest,
        autoPlant: !!user.auto_plant,
        autoWater: !!user.auto_water,
        autoWeed: !!user.auto_weed,
      },
    });
  });

  // ==================== 绑定 QQ 农场 ====================
  // POST /api/wx/bind-qq
  // Header: Authorization: Bearer <token>
  // Body: { cookie }
  app.post('/api/wx/bind-qq', authMiddleware, async (req, res) => {
    try {
      const { cookie } = req.body;
      if (!cookie || !cookie.trim()) {
        return res.status(400).json({ success: false, error: '请提供 QQ 农场 Cookie' });
      }

      // 解析 Cookie 中的关键字段
      const parseCookie = (str) => {
        const result = {};
        str.split(';').forEach(pair => {
          const [key, ...vals] = pair.trim().split('=');
          if (key) result[key.trim()] = vals.join('=').trim();
        });
        return result;
      };

      const parsed = parseCookie(cookie.trim());
      const uin = parsed.uin || parsed.p_uin?.replace(/^o0*/, '') || null;
      const skey = parsed.skey || null;
      const p_skey = parsed.p_skey || null;
      const superkey = parsed.superkey || null;

      if (!uin) {
        return res.status(400).json({ success: false, error: 'Cookie 中未找到 uin，请确保复制了完整的 Cookie' });
      }

      // 保存绑定关系
      db.updateQQBinding(req.openid, {
        qq_uin: uin,
        qq_cookies: cookie.trim(),
        qq_skey: skey,
        qq_p_skey: p_skey,
        qq_superkey: superkey,
        login_method: 'cookie',
      });

      // 同步到共享认证状态（供 real-mode 使用）
      try {
        const { setLogin } = require('../auth-state');
        setLogin({
          uin,
          nickName: req.openid,
          cookies: cookie.trim(),
          loginMethod: 'cookie',
          loginAt: Date.now(),
          skey, p_skey, superkey,
          wxOpenid: req.openid,
        });
      } catch (e) { /* auth-state 不是强依赖 */ }

      console.log('[WX] QQ 农场绑定成功, uin:', uin, 'openid:', req.openid.substring(0, 10) + '...');
      res.json({ success: true, uin, message: 'QQ 农场绑定成功' });
    } catch (err) {
      console.error('[WX] 绑定失败:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==================== 获取订阅状态 ====================
  // GET /api/wx/subscribe-status
  app.get('/api/wx/subscribe-status', authMiddleware, (req, res) => {
    const subs = db.getSubscriptions(req.openid);
    const farmTemplateId = getFarmTemplateId();
    const farmSub = subs.find(s => s.template_id === farmTemplateId);

    res.json({
      success: true,
      subscribed: !!farmSub,
      remaining: farmSub ? farmSub.remaining : 0,
      templateId: farmTemplateId,
    });
  });
}

// ==================== JWT 认证中间件 ====================

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: '未登录' });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.openid = decoded.openid;
    req.uid = decoded.uid;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: '登录已过期，请重新登录' });
  }
}

module.exports = { registerWxAuthRoutes, authMiddleware };
