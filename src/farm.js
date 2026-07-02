/**
 * 农场操作 - 收获/浇水/除草/除虫/铲除/种植/商店/巡田
 * 来源: ref/mdai52/src/farm.js (适配版)
 */

const { CONFIG, PlantPhase, PHASE_NAMES } = require('./config');
const { types } = require('./proto');
const { sendMsgAsync, getUserState, networkEvents } = require('./network');
const { toLong, toNum, getServerTimeSec, log, logWarn, emitFarmEvent } = require('./utils');

// ============ 内部状态 ============
let farmCheckTimer = null;
let farmLoopRunning = false;
let isCheckingFarm = false;

// ============ 操作限制更新回调 ============
let onOperationLimitsUpdate = null;
function setOperationLimitsCallback(callback) { onOperationLimitsUpdate = callback; }

// ============ 农场 API ============

/** 获取所有土地信息 */
async function getAllLands() {
    const body = types.AllLandsRequest.encode(types.AllLandsRequest.create({})).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'AllLands', body);
    const reply = types.AllLandsReply.decode(replyBody);
    if (reply.operation_limits && onOperationLimitsUpdate) {
        onOperationLimitsUpdate(reply.operation_limits);
    }
    return reply;
}

/** 收获 */
async function harvest(landIds) {
    const state = getUserState();
    const body = types.HarvestRequest.encode(types.HarvestRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
        is_all: landIds.length === 0,
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'Harvest', body);
    return types.HarvestReply.decode(replyBody);
}

/** 浇水 */
async function waterLand(landIds) {
    const state = getUserState();
    const body = types.WaterLandRequest.encode(types.WaterLandRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'WaterLand', body);
    return types.WaterLandReply.decode(replyBody);
}

/** 除草 */
async function weedOut(landIds) {
    const state = getUserState();
    const body = types.WeedOutRequest.encode(types.WeedOutRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'WeedOut', body);
    return types.WeedOutReply.decode(replyBody);
}

/** 除虫 */
async function insecticide(landIds) {
    const state = getUserState();
    const body = types.InsecticideRequest.encode(types.InsecticideRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'Insecticide', body);
    return types.InsecticideReply.decode(replyBody);
}

/** 铲除 */
async function removePlant(landIds) {
    const state = getUserState();
    const body = types.RemovePlantRequest.encode(types.RemovePlantRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'RemovePlant', body);
    return types.RemovePlantReply.decode(replyBody);
}

/** 普通肥料 ID */
const NORMAL_FERTILIZER_ID = 1011;

/** 施肥 */
async function fertilize(landIds) {
    const state = getUserState();
    const body = types.FertilizeRequest.encode(types.FertilizeRequest.create({
        land_ids: landIds,
        host_gid: toLong(state.gid),
        fertilizer_id: NORMAL_FERTILIZER_ID,
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'Fertilize', body);
    return types.FertilizeReply.decode(replyBody);
}

/** 种植 */
async function plant(seedId, landIds) {
    const state = getUserState();
    const body = types.PlantRequest.encode(types.PlantRequest.create({
        seed_id: seedId,
        land_ids: landIds,
        host_gid: toLong(state.gid),
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.plantpb.PlantService', 'Plant', body);
    return types.PlantReply.decode(replyBody);
}

/** 获取背包 */
async function getBag() {
    const body = types.BagRequest.encode(types.BagRequest.create({})).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.itempb.ItemService', 'GetBag', body);
    return types.BagReply.decode(replyBody);
}

/** 出售物品 */
async function sellItems(itemIds) {
    const body = types.SellRequest.encode(types.SellRequest.create({ item_ids: itemIds })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.itempb.ItemService', 'Sell', body);
    return types.SellReply.decode(replyBody);
}

/** 获取商店信息 */
async function getShopProfiles() {
    const body = types.ShopProfilesRequest.encode(types.ShopProfilesRequest.create({})).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.shoppb.ShopService', 'GetShopProfiles', body);
    return types.ShopProfilesReply.decode(replyBody);
}

/** 购买商品 */
async function buyGoods(goodsId, count = 1) {
    const body = types.BuyGoodsRequest.encode(types.BuyGoodsRequest.create({
        goods_id: goodsId,
        count,
    })).finish();
    const { body: replyBody } = await sendMsgAsync('gamepb.shoppb.ShopService', 'BuyGoods', body);
    return types.BuyGoodsReply.decode(replyBody);
}

// ============ 作物状态判断 ============

/**
 * 判断作物是否成熟
 */
function isCropMature(land) {
    if (!land.plant_info) return false;
    const phase = toNum(land.plant_info.phase);
    return phase === PlantPhase.MATURE;
}

/**
 * 判断作物是否缺水
 */
function isCropThirsty(land) {
    return land.water_level === 0;
}

/**
 * 判断是否有杂草
 */
function hasWeed(land) {
    return land.weed_num > 0;
}

/**
 * 判断是否有害虫
 */
function hasInsects(land) {
    return land.insect_num > 0;
}

/**
 * 判断是否枯死
 */
function isCropDead(land) {
    if (!land.plant_info) return false;
    const phase = toNum(land.plant_info.phase);
    return phase === PlantPhase.DEAD;
}

/**
 * 判断是否可种植（空地）
 */
function isEmpty(land) {
    return !land.plant_info || toNum(land.plant_info.seed_id) === 0;
}

/**
 * 获取作物剩余成熟时间（秒）
 */
function getMatureTimeLeft(land) {
    if (!land.plant_info) return 0;
    const now = getServerTimeSec();
    const matureTime = toNum(land.plant_info.mature_time);
    const remaining = matureTime - now;
    return Math.max(0, remaining);
}

/**
 * 格式化土地信息为可读对象
 */
function formatLand(land) {
    const plantInfo = land.plant_info || {};
    const seedId = toNum(plantInfo.seed_id);
    const phase = toNum(plantInfo.phase);
    const matureTime = toNum(plantInfo.mature_time);
    const now = getServerTimeSec();

    return {
        land_id: toNum(land.land_id),
        seed_id: seedId,
        crop_name: seedId > 0 ? getCropName(seedId) : '空地',
        phase: phase,
        phase_name: PHASE_NAMES[phase] || '未知',
        mature_time: matureTime,
        mature_time_left: Math.max(0, matureTime - now),
        water_level: land.water_level || 0,
        weed_num: land.weed_num || 0,
        insect_num: land.insect_num || 0,
        is_empty: seedId === 0,
        is_mature: phase === PlantPhase.MATURE,
        is_dead: phase === PlantPhase.DEAD,
        is_thirsty: land.water_level === 0,
    };
}

// ============ 作物名称映射（简化版） ============
const CROP_NAMES = {
    1: '白萝卜', 2: '草莓', 3: '西瓜', 4: '玉米', 5: '南瓜',
    6: '茄子', 7: '番茄', 8: '黄瓜', 9: '辣椒', 10: '葡萄',
    11: '苹果', 12: '葫芦', 13: '人参', 14: '灵芝',
};
const CROP_EXP = {
    1: 10, 2: 15, 3: 20, 4: 25, 5: 30,
    6: 35, 7: 40, 8: 45, 9: 50, 10: 55,
    11: 60, 12: 65, 13: 80, 14: 100,
};
const CROP_GROW_TIME = {
    1: 3600, 2: 7200, 3: 10800, 4: 14400, 5: 18000,
    6: 21600, 7: 25200, 8: 28800, 9: 32400, 10: 36000,
    11: 43200, 12: 50400, 13: 64800, 14: 86400,
};

function getCropName(seedId) {
    return CROP_NAMES[seedId] || `种子${seedId}`;
}
function getCropExp(seedId) {
    return CROP_EXP[seedId] || 10;
}
function getCropGrowTime(seedId) {
    return CROP_GROW_TIME[seedId] || 3600;
}

// ============ 巡田循环 ============
// 自动功能开关（对象，引用传递，修复 CommonJS require 按值拷贝问题）
const autoSettings = {
  harvest: false,
  plant: false,
  water: false,
  weed: false,
  insect: false,
  fertilize: false,
};

let autoHarvestEnabled = false;
let autoPlantEnabled = false;
let autoWaterEnabled = false;
let autoWeedEnabled = false;
let autoInsectEnabled = false;
let autoFertilizeEnabled = false;

function enableAutoHarvest(v) { autoSettings.harvest = !!v; autoHarvestEnabled = !!v; }
function enableAutoPlant(v) { autoSettings.plant = !!v; autoPlantEnabled = !!v; }
function enableAutoWater(v) { autoSettings.water = !!v; autoWaterEnabled = !!v; }
function enableAutoWeed(v) { autoSettings.weed = !!v; autoWeedEnabled = !!v; }
function enableAutoInsect(v) { autoSettings.insect = !!v; autoInsectEnabled = !!v; }
function enableAutoFertilize(v) { autoSettings.fertilize = !!v; autoFertilizeEnabled = !!v; }

async function checkFarmOnce() {
    if (isCheckingFarm) return;
    isCheckingFarm = true;

    try {
        const reply = await getAllLands();
        const lands = reply.lands || [];
        const formatted = lands.map(formatLand);

        emitFarmEvent('farmData', { lands: formatted });

        const toHarvest = formatted.filter(l => l.is_mature).map(l => l.land_id);
        const toWater = formatted.filter(l => !l.is_empty && l.is_thirsty).map(l => l.land_id);
        const toWeed = formatted.filter(l => l.weed_num > 0).map(l => l.land_id);
        const toInsect = formatted.filter(l => l.insect_num > 0).map(l => l.land_id);
        const toRemove = formatted.filter(l => l.is_dead || (l.is_empty && !l.is_mature)).map(l => l.land_id);

        if (autoSettings.harvest && toHarvest.length > 0) {
            log('农场', `自动收获 ${toHarvest.length} 块...`);
            try {
                const result = await harvest(toHarvest);
                const earned = toNum(result.gain_gold);
                log('农场', `收获完成，收益 ${earned} 金币`);
                emitFarmEvent('harvest', { count: toHarvest.length, gold: earned });
            } catch (e) {
                logWarn('农场', `收获失败: ${e.message}`);
            }
        }

        if (autoSettings.water && toWater.length > 0) {
            try {
                await waterLand(toWater);
                log('农场', `浇水 ${toWater.length} 块`);
            } catch (e) { logWarn('农场', `浇水失败: ${e.message}`); }
        }

        if (autoSettings.weed && toWeed.length > 0) {
            try {
                await weedOut(toWeed);
                log('农场', `除草 ${toWeed.length} 块`);
            } catch (e) { logWarn('农场', `除草失败: ${e.message}`); }
        }

        if (autoSettings.insect && toInsect.length > 0) {
            try {
                await insecticide(toInsect);
                log('农场', `除虫 ${toInsect.length} 块`);
            } catch (e) { logWarn('农场', `除虫失败: ${e.message}`); }
        }

    } catch (err) {
        logWarn('农场', `检查失败: ${err.message}`);
    } finally {
        isCheckingFarm = false;
    }
}

function startFarmCheckLoop(intervalMs = 5000) {
    if (farmCheckTimer) clearInterval(farmCheckTimer);
    farmLoopRunning = true;

    // 立即执行一次
    checkFarmOnce();

    farmCheckTimer = setInterval(() => {
        if (!farmLoopRunning) return;
        checkFarmOnce();
    }, intervalMs);

    log('农场', `自动巡查已启动 (间隔 ${intervalMs / 1000}s)`);
}

function stopFarmCheckLoop() {
    farmLoopRunning = false;
    if (farmCheckTimer) { clearInterval(farmCheckTimer); farmCheckTimer = null; }
    log('农场', '自动巡查已停止');
}

// ============ 监听推送触发检查 ============
networkEvents.on('landsChanged', (lands) => {
    if (!farmLoopRunning) return;
    log('农场', `收到土地变化推送，触发检查...`);
    checkFarmOnce();
});

module.exports = {
    getAllLands, harvest, waterLand, weedOut, insecticide,
    removePlant, fertilize, plant, getBag, sellItems,
    getShopProfiles, buyGoods,
    getCropName, getCropExp, getCropGrowTime,
    formatLand, isCropMature, isCropDead, isEmpty, getMatureTimeLeft,
    setOperationLimitsCallback,
    autoSettings,
    autoHarvestEnabled, autoPlantEnabled, autoWaterEnabled,
    autoWeedEnabled, autoInsectEnabled, autoFertilizeEnabled,
    enableAutoHarvest, enableAutoPlant, enableAutoWater,
    enableAutoWeed, enableAutoInsect, enableAutoFertilize,
    startFarmCheckLoop, stopFarmCheckLoop, checkFarmOnce,
};
