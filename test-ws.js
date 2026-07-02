// 测试 WebSocket 直接连接
const WebSocket = require('ws');

const URL = 'wss://gate-obt.nqf.qq.com/prod/ws?platform=qq&os=iOS&ver=1.6.2.18_20260227&code=test_invalid_code&openID=';

console.log('测试 WebSocket 连接...');
console.log('URL:', URL);

const ws = new WebSocket(URL, {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13)',
    'Origin': 'https://gate-obt.nqf.qq.com',
  },
});

const timeout = setTimeout(() => {
  console.log('⏱️  10秒无响应，主动关闭');
  ws.close();
  process.exit(1);
}, 10000);

ws.on('open', () => {
  clearTimeout(timeout);
  console.log('✅ WebSocket 连接已建立');
  setTimeout(() => {
    ws.close();
    process.exit(0);
  }, 3000);
});

ws.on('message', (data) => {
  console.log('📥 收到消息:', data.length, '字节');
  if (data.length < 200) {
    console.log('  内容:', data.toString('hex'));
  }
});

ws.on('close', (code, reason) => {
  clearTimeout(timeout);
  console.log(`❌ 连接关闭: code=${code}, reason=${reason ? reason.toString() : 'none'}`);
  process.exit(0);
});

ws.on('error', (err) => {
  clearTimeout(timeout);
  console.log('❌ 连接错误:', err.message);
  process.exit(0);
});
