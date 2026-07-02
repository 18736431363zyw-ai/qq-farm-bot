/**
 * QQ 扫码登录 - 通过 QQ 互联开发者工具获取农场登录凭证
 * 来源: ref/mdai52/src/qqQrLogin.js (适配版)
 * 
 * 注意: 此方式需要在 QQ 开发者平台注册开发者账号
 * 适用于个人开发/测试
 */

const axios = require('axios');
const QRCode = require('qrcode');

const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const QUA = 'V1_HT5_QDT_0.70.2209190_x64_0_DEV_D';
const FARM_APP_ID = '1112386029';  // QQ 农场小程序 AppID

function getHeaders() {
    return {
        qua: QUA,
        host: 'q.qq.com',
        accept: 'application/json',
        'content-type': 'application/json',
        'user-agent': CHROME_UA,
    };
}

/**
 * 获取 QQ 开发者工具登录码和二维码 URL
 */
async function requestLoginCode() {
    const response = await axios.get(
        'https://q.qq.com/ide/devtoolAuth/GetLoginCode',
        { headers: getHeaders() }
    );

    const { code, data } = response.data || {};
    if (+code !== 0 || !data || !data.code) {
        throw new Error('获取 QQ 扫码登录码失败: ' + JSON.stringify(response.data));
    }

    return {
        loginCode: data.code,
        url: `https://h5.qzone.qq.com/qqq/code/${data.code}?_proxy=1&from=ide`,
    };
}

/**
 * 轮询扫码状态
 */
async function queryScanStatus(loginCode) {
    try {
        const response = await axios.get(
            `https://q.qq.com/ide/devtoolAuth/syncScanSateGetTicket?code=${encodeURIComponent(loginCode)}`,
            { headers: getHeaders(), timeout: 10000 }
        );

        if (response.status !== 200) return { status: 'Error' };

        const { code, data } = response.data || {};
        if (+code === 0) {
            if (+data?.ok !== 1) return { status: 'Wait' };
            return { status: 'OK', ticket: data.ticket || '' };
        }
        if (+code === -10003) return { status: 'Used' };
        return { status: 'Error' };
    } catch (err) {
        return { status: 'Error', error: err.message };
    }
}

/**
 * 通过 ticket 获取农场 authCode
 */
async function getAuthCode(ticket) {
    const response = await axios.post(
        'https://q.qq.com/ide/login',
        { appid: FARM_APP_ID, ticket },
        { headers: getHeaders() }
    );

    if (response.status !== 200 || !response.data || !response.data.code) {
        throw new Error('获取农场登录 code 失败');
    }

    return response.data.code;
}

/**
 * 生成二维码图片（Base64）
 */
async function generateQRCodeImage(url) {
    try {
        const dataUri = await QRCode.toDataURL(url, {
            width: 300,
            margin: 2,
            color: { dark: '#000000', light: '#ffffff' },
        });
        return dataUri;
    } catch (err) {
        throw new Error('QR 码生成失败: ' + err.message);
    }
}

/**
 * 执行完整的 QQ 扫码登录流程
 * @param {Function} onQRReady - QR 码就绪回调（传入 dataUri）
 * @param {Function} onStatus - 状态变化回调 ('waiting'|'scanned'|'confirmed')
 * @param {Object} options - { pollIntervalMs, timeoutMs }
 * @returns {string} - 农场 authCode
 */
async function getQQFarmCodeByScan(onQRReady, onStatus, options = {}) {
    const pollIntervalMs = Number(options.pollIntervalMs) > 0 ? Number(options.pollIntervalMs) : 2000;
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 180000;

    // 步骤 1: 获取登录码和二维码
    const { loginCode, url } = await requestLoginCode();
    const dataUri = await generateQRCodeImage(url);

    if (onQRReady) onQRReady(dataUri);
    if (onStatus) onStatus('waiting');

    // 步骤 2: 轮询扫码状态
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        const status = await queryScanStatus(loginCode);

        if (status.status === 'OK') {
            if (onStatus) onStatus('confirmed');
            // 步骤 3: 交换 ticket → authCode
            const authCode = await getAuthCode(status.ticket);
            return authCode;
        }

        if (status.status === 'Used') {
            throw new Error('二维码已失效，请重新登录');
        }

        if (status.status === 'Error') {
            throw new Error('扫码状态查询失败: ' + (status.error || 'unknown'));
        }

        if (onStatus) onStatus('waiting');

        await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }

    throw new Error('扫码超时，请重试');
}

module.exports = {
    getQQFarmCodeByScan,
    generateQRCodeImage,
    requestLoginCode,
    queryScanStatus,
    getAuthCode,
};
