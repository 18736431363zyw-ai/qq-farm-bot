/**
 * SQLite 数据库模块
 * 存储微信用户绑定、订阅消息配额、access_token 缓存
 */

const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'farm.db');

let db;

function initDatabase() {
  // 确保 data 目录存在
  const fs = require('fs');
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // 用户表：绑定微信 openid 和 QQ 农场登录信息
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wx_openid TEXT UNIQUE NOT NULL,
      wx_unionid TEXT,
      wx_nickname TEXT DEFAULT '',
      wx_avatar TEXT DEFAULT '',
      qq_uin TEXT,
      qq_nickname TEXT DEFAULT '',
      qq_cookies TEXT,
      qq_skey TEXT,
      qq_p_skey TEXT,
      qq_superkey TEXT,
      login_method TEXT DEFAULT 'cookie',
      auto_harvest INTEGER DEFAULT 0,
      auto_plant INTEGER DEFAULT 0,
      auto_water INTEGER DEFAULT 0,
      auto_weed INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
    )
  `);

  // 订阅消息表：记录每用户每个模板的剩余推送次数
  db.exec(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wx_openid TEXT NOT NULL,
      template_id TEXT NOT NULL,
      remaining INTEGER DEFAULT 0,
      max_count INTEGER DEFAULT 3,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
      UNIQUE(wx_openid, template_id)
    )
  `);

  // 微信 access_token 缓存表
  db.exec(`
    CREATE TABLE IF NOT EXISTS wx_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      access_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
    )
  `);

  // 推送记录表（防重复推送）
  db.exec(`
    CREATE TABLE IF NOT EXISTS notify_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wx_openid TEXT NOT NULL,
      template_id TEXT NOT NULL,
      field_id INTEGER,
      crop_name TEXT,
      sent_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
      success INTEGER DEFAULT 0,
      error_msg TEXT
    )
  `);

  console.log('[DB] 数据库初始化完成:', DB_PATH);
  return db;
}

// ==================== 用户操作 ====================

function upsertUser(openid, data = {}) {
  const existing = getUserByOpenid(openid);
  const now = Date.now();

  if (existing) {
    const updates = [];
    const params = {};
    for (const [key, value] of Object.entries(data)) {
      const validKeys = ['wx_unionid', 'wx_nickname', 'wx_avatar', 'qq_uin', 'qq_nickname',
        'qq_cookies', 'qq_skey', 'qq_p_skey', 'qq_superkey', 'login_method',
        'auto_harvest', 'auto_plant', 'auto_water', 'auto_weed'];
      if (validKeys.includes(key) && value !== undefined) {
        updates.push(`${key} = @${key}`);
        params[key] = value;
      }
    }
    if (updates.length === 0) return existing;
    updates.push('updated_at = @now');
    params.now = now;
    params.openid = openid;

    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE wx_openid = @openid`).run(params);
    return getUserByOpenid(openid);
  }

  const stmt = db.prepare(`
    INSERT INTO users (wx_openid, wx_unionid, wx_nickname, wx_avatar,
      qq_uin, qq_nickname, qq_cookies, qq_skey, qq_p_skey, qq_superkey,
      login_method, auto_harvest, auto_plant, auto_water, auto_weed)
    VALUES (@wx_openid, @wx_unionid, @wx_nickname, @wx_avatar,
      @qq_uin, @qq_nickname, @qq_cookies, @qq_skey, @qq_p_skey, @qq_superkey,
      @login_method, @auto_harvest, @auto_plant, @auto_water, @auto_weed)
  `);

  stmt.run({
    wx_openid: openid,
    wx_unionid: data.wx_unionid || null,
    wx_nickname: data.wx_nickname || '',
    wx_avatar: data.wx_avatar || '',
    qq_uin: data.qq_uin || null,
    qq_nickname: data.qq_nickname || '',
    qq_cookies: data.qq_cookies || null,
    qq_skey: data.qq_skey || null,
    qq_p_skey: data.qq_p_skey || null,
    qq_superkey: data.qq_superkey || null,
    login_method: data.login_method || 'cookie',
    auto_harvest: data.auto_harvest || 0,
    auto_plant: data.auto_plant || 0,
    auto_water: data.auto_water || 0,
    auto_weed: data.auto_weed || 0,
  });

  return getUserByOpenid(openid);
}

function getUserByOpenid(openid) {
  return db.prepare('SELECT * FROM users WHERE wx_openid = ?').get(openid) || null;
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
}

function updateQQBinding(openid, qqData) {
  return upsertUser(openid, qqData);
}

// ==================== 订阅消息操作 ====================

function addSubscription(openid, templateId, count = 1) {
  const existing = db.prepare(
    'SELECT * FROM subscriptions WHERE wx_openid = ? AND template_id = ?'
  ).get(openid, templateId);

  const now = Date.now();
  if (existing) {
    const newRemaining = Math.min(existing.remaining + count, existing.max_count);
    db.prepare(`
      UPDATE subscriptions SET remaining = ?, updated_at = ? WHERE id = ?
    `).run(newRemaining, now, existing.id);
    return { ...existing, remaining: newRemaining };
  }

  db.prepare(`
    INSERT INTO subscriptions (wx_openid, template_id, remaining, max_count, updated_at)
    VALUES (?, ?, ?, 3, ?)
  `).run(openid, templateId, Math.min(count, 3), now);

  return db.prepare(
    'SELECT * FROM subscriptions WHERE wx_openid = ? AND template_id = ?'
  ).get(openid, templateId);
}

function consumeSubscription(openid, templateId) {
  const sub = db.prepare(
    'SELECT * FROM subscriptions WHERE wx_openid = ? AND template_id = ? AND remaining > 0'
  ).get(openid, templateId);

  if (!sub) return null;

  const now = Date.now();
  db.prepare(`
    UPDATE subscriptions SET remaining = remaining - 1, updated_at = ? WHERE id = ?
  `).run(now, sub.id);

  return { ...sub, remaining: sub.remaining - 1 };
}

function getSubscriptions(openid) {
  return db.prepare(
    'SELECT * FROM subscriptions WHERE wx_openid = ? AND remaining > 0'
  ).all(openid);
}

// ==================== access_token 操作 ====================

function getValidAccessToken() {
  const token = db.prepare(
    'SELECT * FROM wx_tokens WHERE expires_at > ? ORDER BY expires_at DESC LIMIT 1'
  ).get(Date.now() + 300000); // 提前5分钟过期

  return token || null;
}

function saveAccessToken(accessToken, expiresIn) {
  const expiresAt = Date.now() + (expiresIn - 300) * 1000; // 提前5分钟
  db.prepare(`
    INSERT INTO wx_tokens (access_token, expires_at) VALUES (?, ?)
  `).run(accessToken, expiresAt);
  return { access_token: accessToken, expires_at: expiresAt };
}

// ==================== 推送记录 ====================

function logNotification(openid, templateId, fieldId, cropName, success, errorMsg) {
  db.prepare(`
    INSERT INTO notify_logs (wx_openid, template_id, field_id, crop_name, success, error_msg)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(openid, templateId, fieldId, cropName, success ? 1 : 0, errorMsg || null);
}

function wasRecentlySent(openid, fieldId, cropName, withinMs = 300000) {
  const row = db.prepare(`
    SELECT id FROM notify_logs
    WHERE wx_openid = ? AND field_id = ? AND crop_name = ? AND success = 1
      AND sent_at > ?
    LIMIT 1
  `).get(openid, fieldId, cropName, Date.now() - withinMs);
  return !!row;
}

module.exports = {
  initDatabase,
  getDb: () => db,
  upsertUser,
  getUserByOpenid,
  getUserById,
  updateQQBinding,
  addSubscription,
  consumeSubscription,
  getSubscriptions,
  getValidAccessToken,
  saveAccessToken,
  logNotification,
  wasRecentlySent,
};
