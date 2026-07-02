const wasm = require('./src/crypto-wasm');
(async () => {
    try {
        await wasm.initWasm();
        console.log('WASM_OK');
        const testData = Buffer.from([0x08, 0x96, 0x01, 0x18, 0x01]);
        const encrypted = await wasm.encryptBuffer(testData);
        const decrypted = await wasm.decryptBuffer(encrypted);
        console.log('ORIG:', testData.toString('hex'));
        console.log('ENCR:', encrypted.toString('hex'));
        console.log('DECR:', decrypted.toString('hex'));
        console.log(Buffer.compare(testData, decrypted) === 0 ? 'MATCH' : 'NOMATCH');
    } catch (e) {
        console.error('ERR:', e.message);
    }
})();
