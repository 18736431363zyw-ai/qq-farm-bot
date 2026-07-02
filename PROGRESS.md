# QQ农场助手 - 项目进度

> 最后更新: 2026-07-02 09:25

## 📊 当前状态

| 项目 | 状态 | 说明 |
|------|------|------|
| Web 版本（模拟） | ✅ 完成 | 完整 UI + 所有功能 |
| Cookie 注入登录 | ✅ 完成 | `/api/auth/cookie` |
| Railway 部署 | ✅ 完成 | `https://qq-farm-bot-production-8848.up.railway.app` |
| 真实协议 WebSocket | ⏳ 待集成 | 参考代码已下载 |
| QQ 小程序 | 📋 路线图 | 见 QQ_MINI_PROGRAM_GUIDE.md |

---

## 🎯 三条路线

### Route A: 协议版（风险高）
- 状态：基础设施就绪，`real-mode.js` 存根
- 问题：Tencent 封号风险，逆向协议不稳定
- 建议：除非必须自动化操作，否则不推荐

### Route B: 合规计算器（安全）
- 状态：✅ 完成，UI 已集成到 index.html
- 功能：农场百科、收益计算、种植策略、定时提醒
- 优势：零封号风险，可正常发布

### Route C: QQ 小程序（推荐）
- 状态：📋 路线图已规划（QQ_MINI_PROGRAM_GUIDE.md）
- 推荐方案：QQ 小游戏（开发快、免审核）
- 下一步：用户在 open.qq.com 注册开发者账号

---

## 🌐 在线地址

- **Railway**: https://qq-farm-bot-production-8848.up.railway.app
- **本地**: http://localhost:3000

## 🔧 技术栈

- **前端**: Vanilla JS + CSS（6 Tab 暗色 UI）
- **后端**: Express.js + Node.js
- **部署**: Railway (免费套餐)
- **协议**: 参考 mdai52/qq-farm-bot 开源实现

## 📁 项目结构

```
qq-farm-bot-deploy/
├── server.js           # 主服务器
├── real-mode.js        # 真实协议存根
├── src/
│   ├── auth.js         # Cookie 验证
│   └── real-client.js  # WebSocket 客户端
├── proto/
│   └── farm.proto      # Protobuf 消息定义
├── public/
│   └── index.html      # 前端（50KB，6 Tab）
├── ref/                # 参考代码
│   └── mdai52/         # mdai52/qq-farm-bot
├── railway.json        # Railway 配置
├── QQ_MINI_PROGRAM_GUIDE.md  # 小程序路线图
└── PROGRESS.md         # 本文件
```

## 🔑 API 端点

```
认证：
  GET  /api/auth/qq-qr      → 说明页（Cookie 注入方式）
  POST /api/auth/cookie     → Cookie 注入登录
  GET  /api/auth/status     → 当前登录状态
  POST /api/auth/logout     → 退出登录

农场数据：
  GET  /api/farm/data       → 农场状态（金币/等级/地块）
  POST /api/farm/harvest    → 收获指定地块
  POST /api/farm/plant      → 播种指定地块
  POST /api/farm/auto-harvest → 开启自动收获
  POST /api/farm/auto-plant   → 开启自动播种

作物：
  GET  /api/crops           → 作物数据库（12种）
  GET  /api/crops/ranking   → TOP5 高收益作物

好友：
  GET  /api/friends/alerts  → 好友偷菜提醒

提醒：
  GET  /api/reminders/pending → 待触发提醒
  POST /api/reminders/add      → 添加提醒
```

## 🔧 已知限制

1. **QQ 扫码 403**：Tencent 服务器阻止服务器端请求 → 已切换为 Cookie 注入
2. **协议逆向**：参考代码已下载但未完整集成
3. **Railway CLI**：需每次手动 `railway link`（token 会话问题）
4. **编码问题**：原 server.js 有 BOM 问题，已用干净版本替换
