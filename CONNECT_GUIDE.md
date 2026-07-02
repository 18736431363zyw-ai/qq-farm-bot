# 真实农场连接指南

## 🎯 核心突破：WASM 加密已集成

**发现问题：** 之前所有消息发送的都是明文 protobuf，腾讯服务器检测到后立即关闭连接（code=1006）。

**解决方案：** 从 HQEasy 官方协议库获取了 `tsdk.wasm`（116KB 加密模块），现在所有消息 body 都会经过 WASM 加密后再发送。

---

## 🚀 连接步骤

### 方式一：网页扫码（推荐）

1. 打开：https://qq-farm-bot-production-8848.up.railway.app
2. 在左侧或「真实模式」Tab 点击「生成二维码」
3. 用手机 QQ 扫码（二维码 10 分钟内有效）
4. 手机上确认登录
5. 自动连接真实农场服务器

### 方式二：API 直接调用

```bash
# Step 1: 生成扫码会话
curl https://qq-farm-bot-production-8848.up.railway.app/api/auth/qq-qr

# Step 2: 用返回的 sessionId 轮询（手机扫码后变为 confirmed）
curl https://qq-farm-bot-production-8848.up.railway.app/api/auth/qq-qr/check/{sessionId}

# Step 3: 用 authCode 连接真实服务器
curl -X POST https://qq-farm-bot-production-8848.up.railway.app/real/login/connect \
  -H "Content-Type: application/json" \
  -d '{"code": "你的authCode"}'
```

---

## 🔍 验证连接成功

```
GET /real/mode/status

预期返回：
{
  "mode": "real",
  "loginStatus": "connected",
  "user": {
    "gid": 你的QQ号,
    "name": "你的昵称",
    "level": 等级,
    "gold": 金币数
  },
  "autoSettings": {...}
}
```

## 🗺️ 真实模式功能

| 功能 | 路由 |
|------|------|
| 我的土地 | `GET /real/farm/lands` |
| 收获 | `POST /real/farm/harvest` |
| 播种 | `POST /real/farm/plant` |
| 自动收菜开关 | `POST /real/auto/harvest?enabled=true` |
| 自动播种开关 | `POST /real/auto/plant?enabled=true` |
| 背包道具 | `GET /real/farm/items` |
| 商店 | `GET /real/farm/shop` |

---

## ⚠️ 注意事项

- 扫码使用的 QQ 号需要已开通 QQ 农场游戏
- 每个 authCode 有效期约 10 分钟
- 真实模式下服务器每 25 秒发一次心跳
- 连接成功后能看到你真实的：金币、等级、土地、作物状态
