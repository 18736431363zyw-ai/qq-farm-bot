/**
 * WebSocket 诊断工具 - 直接测试连接 QQ 农场服务器
 */
const WebSocket = require('ws');
const CONFIG = {
    serverUrl: 'wss://gate-obt.nqf.qq.com/prod/ws',
    clientVersion: '1.6.2.18_20260227',
    platform: 'qq',
    os: 'iOS',
};
const TEST_CODE = process.argv[2] || 'TEST_CODE_PLACEHOLDER';

const url = `${CONFIG.serverUrl}?platform=${CONFIG.platform}&os=${CONFIG.os}&ver=${CONFIG.clientVersion}&code=${TEST_CODE}&openID=`;
console.log('URL:', url);
console.log('');

const ws = new WebSocket(url, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13)',
        'Origin': 'https://gate-obt.nqf.qq.com',
    },
});

ws.on('open', () => {
    console.log('[OPEN] 连接已打开，等待服务器响应...');
    // 不发送任何消息，等待服务器主动推送
    // 设置 5 秒超时
    setTimeout(() => {
        console.log('[TIMEOUT] 5秒内无响应，关闭连接');
        ws.close(1000, 'client-timeout');
    }, 5000);
});

ws.on('message', (data) => {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    console.log('[MSG]', buf.length, 'bytes');
    console.log('HEX:', buf.toString('hex').substring(0, 200));
});

ws.on('close', (code, reason) => {
    const reasonStr = reason ? reason.toString('utf8') : '(none)';
    console.log('[CLOSE] code=', code, 'reason=', reasonStr);
});

ws.on('error', (err) => {
    console.log('[ERR]', err.message);
});

ws.on('unexpected-response', (req, res) => {
    console.log('[UNEXPECTED RESP]', res.statusCode, res.statusMessage);
    const headers = {};
    res.headers.forEach((v, k) => headers[k] = v);
    console.log('[HEADERS]', JSON.stringify(headers, null, 2));
});
