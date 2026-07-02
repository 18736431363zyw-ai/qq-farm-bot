# 任务记录：自动功能状态同步修复

## 问题
开启/关闭自动收获/浇水等功能后，`GET /real/mode/status` 返回的状态值没有同步更新。

## 根本原因
CommonJS `require` 按值拷贝：
```javascript
// real-mode.js 中：
const { autoHarvestEnabled } = require('./src/farm');
// autoHarvestEnabled 是 farm.js 中原始变量的 COPY，后续在 farm.js 内部修改
// autoHarvestEnabled 的值不会同步回 real-mode.js
```

## 解决方案
引入 `autoSettings` 对象（引用传递），同时更新 setter 函数。

### 修改文件

#### src/farm.js
- 新增 `const autoSettings = { harvest: false, plant: false, water: false, weed: false, insect: false, fertilize: false }`
- 所有 enableAutoXXX(v) 函数同时更新 `autoSettings` 对应字段
- `checkFarmOnce()` 循环中用 `autoSettings.xxx` 判断而非旧布尔值
- `module.exports` 导出 `autoSettings`

#### real-mode.js
- 改用 `autoSettings` 读状态
- `mode/status` 路由返回 `{ ...autoSettings }` 避免引用泄漏

## 验证结果（本地）
```
/real/auto/harvest?enabled=true     → autoHarvest=True
/real/mode/status                   → harvest=True ✓
/real/auto/plant (body)            → autoPlant=True
/real/mode/status                   → harvest=True, plant=True ✓
/real/farm/lands (未登录)           → 400 BadRequest ✓
/real/farm/crops                    → 14种作物，含中文名
```

## 部署
- Railway: Online ✓
- URL: https://qq-farm-bot-production-8848.up.railway.app
- Deployment ID: 9c6bbc62-2773-45e0-b289-97e9865ea194
- Git: master branch, commit 8eb6d63
