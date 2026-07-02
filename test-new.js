const WebSocket = require('ws');
const newVer = '1.6.2.18_20260227';
const url = `wss://gate-obt.nqf.qq.com/prod/ws?platform=qq&os=iOS&ver=${newVer}&code=test123&openID=`;
console.log('TEST URL:', url);
const ws = new WebSocket(url, {
  headers: { 'User-Agent': 'Mozilla/5.0', 'Origin': 'https://gate-obt.nqf.qq.com' }
});
setTimeout(() => process.exit(0), 8000);
ws.on('open', () => console.log('✅ WebSocket OPEN'));
ws.on('message', d => {
  const hex = d.toString('hex');
  if (hex.includes('4b69636b6f75744e6f74696679')) {
    console.log('❌ 仍被踢 (KickoutNotify)');
  } else {
    console.log('📥 收到非 KickoutNotify 消息 (length=' + d.length + ')');
  }
});
ws.on('close', c => console.log('CLOSE:', c));
ws.on('error', e => console.log('ERR:', e.message));
