const WebSocket = require('ws');
const ws = new WebSocket('wss://gate-obt.nqf.qq.com/prod/ws?platform=qq&os=iOS&ver=1.6.0.14_20251224&code=test123&openID=', {
  headers: { 'User-Agent': 'Mozilla/5.0', 'Origin': 'https://gate-obt.nqf.qq.com' }
});
setTimeout(() => process.exit(0), 8000);
ws.on('open', () => console.log('OPEN'));
ws.on('message', d => {
  const s = d.toString('utf8').replace(/[^\x20-\x7E一-鿿]/g, '?');
  if (s.length > 0) console.log('MSG:', s.substring(0, 80));
});
ws.on('close', c => console.log('CLOSE:', c));
ws.on('error', e => console.log('ERR:', e.message));
