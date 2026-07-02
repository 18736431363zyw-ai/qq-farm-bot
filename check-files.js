const fs = require('fs');
const files = [
    'src/crypto-wasm.js',
    'src/tsdk.wasm',
    'src/config.js',
    'src/network.js',
    'src/proto.js',
    'src/farm.js',
    'real-mode.js',
    'server.js',
];
files.forEach(f => {
    try {
        const stat = fs.statSync(f);
        console.log('OK', f, stat.size + 'B');
    } catch(e) {
        console.log('MISSING', f);
    }
});
try {
    const wasm = fs.statSync('src/tsdk.wasm');
    console.log('WASM size:', wasm.size, 'bytes');
} catch(e) {
    console.log('WASM MISSING');
}
