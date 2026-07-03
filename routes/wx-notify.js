/**
 * 微信订阅消息路由 + 作物成熟自动推送服务
 * 
 * 流程：
 *   1. 用户在小程序点击「订阅提醒」→ wx.requestSubscribeMessage → 前端调 /api/wx/subscribe
 *   2. 后端记录剩余推送次数（每次订阅 +N 次）
 *   3. 定时扫描已绑定 QQ 的用户 → 检查作物成熟 → 消耗配额 → 推送微信消息
 */

const db = require('../db');
const { sendSubscribeMessage, getFarmTemplateId } = require('../wx-api');
const { authMiddleware } = require('./wx-auth');

function registerWxNotifyRoutes(app) {
  // ==================== 记录订阅 ====================
  // POST /api/wx/subscribe
  // Header: Authorization: Bearer <token>
  // Body: { templateIds: ['xxx'], acceptCount: 3 }
  app.post('/api/wx/subscribe', authMiddleware, (req, res) => {
    try {
      const { templateIds, acceptCount } = req.body;
      const count = typeof acceptCount === 'number' ? acceptCount : 0;
      const ids = Array.isArray(templateIds) ? templateIds : [];

      if (ids.length === 0 || count === 0) {
        console.log('[WX] 用户未订阅任何模板消息, openid:', req.openid.substring(0, 10) + '...');
        return res.json({ success: true, message: '未选择订阅', subscriptions: [] });
      }

      const results = ids.map(tid => db.addSubscription(req.openid, tid, count));

      console.log('[WX] 订阅成功, openid:', req.openid.substring(0, 10) + '..., 模板数:', ids.length, '新增次数:', count);
      res.json({
        success: true,
        message: '订阅成功',
        subscriptions: results.map(r => ({
          templateId: r.template_id,
          remaining: r.remaining,
        })),
      });
    } catch (err) {
      console.error('[WX] 记录订阅失败:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==================== 手动触发推送（测试用） ====================
  // POST /api/wx/test-notify
  // Header: Authorization: Bearer <token>
  // Body: { cropName: '白萝卜' }
  app.post('/api/wx/test-notify', authMiddleware, async (req, res) => {
    try {
      const { cropName } = req.body;
      const templateId = getFarmTemplateId();
      const sub = db.consumeSubscription(req.openid, templateId);

      if (!sub) {
        return res.status(400).json({
          success: false,
          error: '没有可用的推送配额，请先在小程序中订阅消息',
        });
      }

      await sendSubscribeMessage(req.openid, templateId, {
        thing1: { value: (cropName || '测试作物').substring(0, 20) },
        time2: { value: new Date().toLocaleString('zh-CN') },
        thing3: { value: '点击查看你的农场' },
      });

      db.logNotification(req.openid, templateId, 0, cropName || '测试', true, null);
      console.log('[WX] 测试推送成功, openid:', req.openid.substring(0, 10) + '..., 剩余:', sub.remaining - 1);

      res.json({ success: true, message: '测试推送已发送', remaining: sub.remaining - 1 });
    } catch (err) {
      db.logNotification(req.openid, getFarmTemplateId(), 0, cropName || '测试', false, err.message);
      console.error('[WX] 测试推送失败:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==================== 更新自动设置 ====================
  // POST /api/wx/auto-settings
  // Header: Authorization: Bearer <token>
  // Body: { autoHarvest, autoPlant, autoWater, autoWeed }
  app.post('/api/wx/auto-settings', authMiddleware, (req, res) => {
    try {
      const { autoHarvest, autoPlant, autoWater, autoWeed } = req.body;
      db.upsertUser(req.openid, {
        auto_harvest: autoHarvest ? 1 : 0,
        auto_plant: autoPlant ? 1 : 0,
        auto_water: autoWater ? 1 : 0,
        auto_weed: autoWeed ? 1 : 0,
      });

      console.log('[WX] 自动设置更新, openid:', req.openid.substring(0, 10) + '...');
      res.json({ success: true });
    } catch (err) {
      console.error('[WX] 更新自动设置失败:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });
}

// ==================== 定时扫描：检查绑定了 QQ 的用户是否有成熟作物 ====================

let scanInterval = null;

function startFarmNotifyScanner({ getFarmData, intervalMs = 30000 } = {}) {
  if (scanInterval) return;

  scanInterval = setInterval(async () => {
    try {
      const sqlite = db.getDb();
      if (!sqlite) return;

      const users = sqlite.prepare(`
        SELECT u.wx_openid, u.qq_cookies, s.template_id, s.remaining
        FROM users u
        INNER JOIN subscriptions s ON u.wx_openid = s.wx_openid
        WHERE u.qq_uin IS NOT NULL AND u.qq_cookies IS NOT NULL AND s.remaining > 0
      `).all();

      await processUsers(users, getFarmData);
    } catch (err) {
      if (err.message && !err.message.includes('readonly')) {
        console.error('[NotifyScanner] 扫描出错:', err.message);
      }
    }
  }, intervalMs);

  console.log(`[NotifyScanner] 已启动，扫描间隔: ${intervalMs / 1000}秒`);
}

async function processUsers(users, getFarmData) {
  for (const user of users) {
    try {
      // 获取农场数据
      const farmData = getFarmData ? await getFarmData(user.qq_cookies) : null;
      if (!farmData || !farmData.fields) continue;

      // 检查成熟作物
      const matureFields = farmData.fields.filter(
        f => f.status === 'mature' || (f.progress !== undefined && f.progress >= 100)
      );

      for (const field of matureFields) {
        // 防重复推送（5分钟内不重复发）
        if (db.wasRecentlySent(user.wx_openid, field.id, field.cropName)) continue;

        // 消耗配额
        const sub = db.consumeSubscription(user.wx_openid, user.template_id);
        if (!sub) break;

        // 发送订阅消息
        try {
          await sendSubscribeMessage(user.wx_openid, user.template_id, {
            thing1: { value: (field.cropName || '作物').substring(0, 20) },
            time2: { value: new Date().toLocaleString('zh-CN') },
            thing3: { value: `地块${field.id}已成熟，快去收获！`.substring(0, 20) },
          });

          db.logNotification(user.wx_openid, user.template_id, field.id, field.cropName, true, null);
          console.log(`[NotifyScanner] 推送成功, openid: ${user.wx_openid.substring(0, 8)}..., 作物: ${field.cropName}`);
        } catch (err) {
          db.logNotification(user.wx_openid, user.template_id, field.id, field.cropName, false, err.message);
          console.error(`[NotifyScanner] 推送失败:`, err.message);
        }
      }
    } catch (err) {
      // 单用户失败不影响其他用户
      console.error(`[NotifyScanner] 处理用户 ${user.wx_openid?.substring(0, 8)} 失败:`, err.message);
    }
  }
}

function stopFarmNotifyScanner() {
  if (scanInterval) {
    clearInterval(scanInterval);
    scanInterval = null;
    console.log('[NotifyScanner] 已停止');
  }
}

module.exports = { registerWxNotifyRoutes, startFarmNotifyScanner, stopFarmNotifyScanner };
