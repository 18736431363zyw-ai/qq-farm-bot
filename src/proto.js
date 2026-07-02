/**
 * Proto 加载与消息类型管理
 * 来源: ref/mdai52/src/proto.js (适配版)
 * 
 * 适配: proto 文件在 ref/mdai52/ 目录（原始文件名）
 */

const protobuf = require('protobufjs');
const path = require('path');
const fs = require('fs');
const { log, logWarn } = require('./utils');
const cryptoWasm = require('./crypto-wasm');  // 新版协议：WASM加密

// Proto 根对象与所有消息类型
let root = null;
const types = {};

/**
 * 加载所有 proto 定义
 * proto 文件在 ref/mdai52/ 目录
 */
async function loadProto() {
    // 初始化WASM加密模块
    try {
        await cryptoWasm.initWasm();
        log('WASM', '加密模块初始化成功');
    } catch (e) {
        logWarn('WASM', `初始化失败: ${e.message}`);
    }

    // 优先从 proto/ (最新 HQEasy) 加载，否则降级到 ref/mdai52-old
    const protoDirNew = path.join(__dirname, '..', 'proto-new');
    const protoDirOld = path.join(__dirname, '..', 'ref', 'mdai52-old');
    const protoDir = fs.existsSync(protoDirNew) ? protoDirNew : protoDirOld;

    // 查找可用的 proto 文件
    const candidateFiles = [
        'corepb.proto',
        'plantpb.proto',
        'game.proto',
        'userpb.proto',
        'friendpb.proto',
        'itempb.proto',
        'shoppb.proto',
        'taskpb.proto',
        'visitpb.proto',
        'notifypb.proto',
        'emailpb.proto',
        'illustratedpb.proto',
        'mallpb.proto',
        'qqvippb.proto',
        'redpacketpb.proto',
        'sharepb.proto',
    ];

    const availableFiles = candidateFiles.filter(f =>
        fs.existsSync(path.join(protoDir, f))
    );

    if (availableFiles.length === 0) {
        throw new Error(`Proto 目录为空或不包含必要的 proto 文件: ${protoDir}`);
    }

    log('Proto', `加载 ${availableFiles.length} 个 proto 文件...`);

    root = new protobuf.Root();
    await root.load(availableFiles.map(f => path.join(protoDir, f)), { keepCase: true });

    // === 网关消息 ===
    types.GateMessage = root.lookupType('gatepb.Message');
    types.GateMeta = root.lookupType('gatepb.Meta');
    types.EventMessage = root.lookupType('gatepb.EventMessage');

    // === 用户服务 (gamepb.userpb) ===
    types.LoginRequest = root.lookupType('gamepb.userpb.LoginRequest');
    types.LoginReply = root.lookupType('gamepb.userpb.LoginReply');
    types.HeartbeatRequest = root.lookupType('gamepb.userpb.HeartbeatRequest');
    types.HeartbeatReply = root.lookupType('gamepb.userpb.HeartbeatReply');
    types.BasicNotify = root.lookupType('gamepb.userpb.BasicNotify');
    types.ReportArkClickRequest = root.lookupType('gamepb.userpb.ReportArkClickRequest');
    types.ReportArkClickReply = root.lookupType('gamepb.userpb.ReportArkClickReply');

    // === 农场/种植服务 (gamepb.plantpb) ===
    types.AllLandsRequest = root.lookupType('gamepb.plantpb.AllLandsRequest');
    types.AllLandsReply = root.lookupType('gamepb.plantpb.AllLandsReply');
    types.HarvestRequest = root.lookupType('gamepb.plantpb.HarvestRequest');
    types.HarvestReply = root.lookupType('gamepb.plantpb.HarvestReply');
    types.WaterLandRequest = root.lookupType('gamepb.plantpb.WaterLandRequest');
    types.WaterLandReply = root.lookupType('gamepb.plantpb.WaterLandReply');
    types.WeedOutRequest = root.lookupType('gamepb.plantpb.WeedOutRequest');
    types.WeedOutReply = root.lookupType('gamepb.plantpb.WeedOutReply');
    types.InsecticideRequest = root.lookupType('gamepb.plantpb.InsecticideRequest');
    types.InsecticideReply = root.lookupType('gamepb.plantpb.InsecticideReply');
    types.RemovePlantRequest = root.lookupType('gamepb.plantpb.RemovePlantRequest');
    types.RemovePlantReply = root.lookupType('gamepb.plantpb.RemovePlantReply');
    types.PutInsectsRequest = root.lookupType('gamepb.plantpb.PutInsectsRequest');
    types.PutInsectsReply = root.lookupType('gamepb.plantpb.PutInsectsReply');
    types.PutWeedsRequest = root.lookupType('gamepb.plantpb.PutWeedsRequest');
    types.PutWeedsReply = root.lookupType('gamepb.plantpb.PutWeedsReply');
    types.FertilizeRequest = root.lookupType('gamepb.plantpb.FertilizeRequest');
    types.FertilizeReply = root.lookupType('gamepb.plantpb.FertilizeReply');
    types.PlantRequest = root.lookupType('gamepb.plantpb.PlantRequest');
    types.PlantReply = root.lookupType('gamepb.plantpb.PlantReply');
    types.LandsNotify = root.lookupType('gamepb.plantpb.LandsNotify');

    // === 背包/仓库 (gamepb.itempb) ===
    types.BagRequest = root.lookupType('gamepb.itempb.BagRequest');
    types.BagReply = root.lookupType('gamepb.itempb.BagReply');
    types.SellRequest = root.lookupType('gamepb.itempb.SellRequest');
    types.SellReply = root.lookupType('gamepb.itempb.SellReply');
    types.ItemNotify = root.lookupType('gamepb.itempb.ItemNotify');

    // === 商店 (gamepb.shoppb) ===
    types.ShopProfilesRequest = root.lookupType('gamepb.shoppb.ShopProfilesRequest');
    types.ShopProfilesReply = root.lookupType('gamepb.shoppb.ShopProfilesReply');
    types.ShopInfoRequest = root.lookupType('gamepb.shoppb.ShopInfoRequest');
    types.ShopInfoReply = root.lookupType('gamepb.shoppb.ShopInfoReply');
    types.BuyGoodsRequest = root.lookupType('gamepb.shoppb.BuyGoodsRequest');
    types.BuyGoodsReply = root.lookupType('gamepb.shoppb.BuyGoodsReply');
    types.GoodsUnlockNotify = root.lookupType('gamepb.shoppb.GoodsUnlockNotify');

    // === 好友 (gamepb.friendpb) ===
    types.GetAllFriendsRequest = root.lookupType('gamepb.friendpb.GetAllRequest');
    types.GetAllFriendsReply = root.lookupType('gamepb.friendpb.GetAllReply');
    types.GetApplicationsRequest = root.lookupType('gamepb.friendpb.GetApplicationsRequest');
    types.GetApplicationsReply = root.lookupType('gamepb.friendpb.GetApplicationsReply');
    types.AcceptFriendsRequest = root.lookupType('gamepb.friendpb.AcceptFriendsRequest');
    types.AcceptFriendsReply = root.lookupType('gamepb.friendpb.AcceptFriendsReply');
    types.FriendApplicationReceivedNotify = root.lookupType('gamepb.friendpb.FriendApplicationReceivedNotify');
    types.FriendAddedNotify = root.lookupType('gamepb.friendpb.FriendAddedNotify');

    // === 访问/巡查 (gamepb.visitpb) ===
    types.VisitEnterRequest = root.lookupType('gamepb.visitpb.EnterRequest');
    types.VisitEnterReply = root.lookupType('gamepb.visitpb.EnterReply');
    types.VisitLeaveRequest = root.lookupType('gamepb.visitpb.LeaveRequest');
    types.VisitLeaveReply = root.lookupType('gamepb.visitpb.LeaveReply');

    // === 任务 (gamepb.taskpb) ===
    types.TaskInfoRequest = root.lookupType('gamepb.taskpb.TaskInfoRequest');
    types.TaskInfoReply = root.lookupType('gamepb.taskpb.TaskInfoReply');
    types.ClaimTaskRewardRequest = root.lookupType('gamepb.taskpb.ClaimTaskRewardRequest');
    types.ClaimTaskRewardReply = root.lookupType('gamepb.taskpb.ClaimTaskRewardReply');
    types.BatchClaimTaskRewardRequest = root.lookupType('gamepb.taskpb.BatchClaimTaskRewardRequest');
    types.BatchClaimTaskRewardReply = root.lookupType('gamepb.taskpb.BatchClaimTaskRewardReply');
    types.TaskInfoNotify = root.lookupType('gamepb.taskpb.TaskInfoNotify');

    // === 其他推送 ===
    types.KickoutNotify = root.lookupType('gatepb.KickoutNotify');

    log('Proto', '加载完成!');
    return { root, types };
}

function getRoot() { return root; }

module.exports = { loadProto, types, getRoot };
