// 更新 server.js - 集成真实 QQ 扫码登录
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server.js');
let content = fs.readFileSync(filePath, 'utf8');

// 移除 BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.slice(1);
  console.log('Removed BOM');
}

// 查找 mock QQ QR 代码
const searchStr = "const sig = 'mock_sig_";
const idx = content.indexOf(searchStr);

if (idx === -1) {
  console.log('No mock code found. Current code:');
  // 检查是否已经有真实代码
  if (content.includes('generateQQQRCode')) {
    console.log('Already has real QQ QR code!');
  } else {
    console.log('Need to add real QQ QR code manually');
  }
  process.exit(0);
}

console.log('Found mock code at index:', idx);

// 找到整个 app.get('/api/auth/qq-qr' 函数
// 向前找到函数开始
let start = content.lastIndexOf("app.get('/api/auth/qq-qr'", idx);
if (start === -1) {
  start = content.lastIndexOf('app.get("/api/auth/qq-qr"', idx);
}
console.log('Function starts at:', start);

// 向后找到函数结束（下一个 app. 或空白行）
let end = content.indexOf('\n// ', start + 10);
if (end === -1 || end > start + 2000) {
  end = content.indexOf('\n\n//', start);
}
if (end === -1) {
  end = content.indexOf('\n// ====================', start);
}
if (end === -1) {
  // 找最后一个 }); 
  let temp = start;
  while (temp < content.length) {
    const next = content.indexOf('});', temp);
    if (next === -1 || next > start + 3000) break;
    temp = next + 3;
  }
  end = temp;
}
console.log('Function ends at:', end);

// 新的真实 QR 登录代码
const newCode = `// ==================== 真实 QQ 扫码登录 ====================
const { generateQQQRCode, checkQQQRStatus } = require('./src/auth');

// QR 登录会话存储（内存）
const qqLoginSessions = new Map();

// 生成真实 QQ 扫码二维码
app.get('/api/auth/qq-qr', async (req, res) => {
  try {
    const result = await generateQQQRCode();
    
    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }

    const sessionId = 'qq_' + Date.now();
    qqLoginSessions.set(sessionId, {
      qrsig: result.qrsig,
      cookies: result.cookies,
      createdAt: Date.now(),
      status: 'waiting',
    });

    // 5分钟后清理
    setTimeout(() => qqLoginSessions.delete(sessionId), 5 * 60 * 1000);

    res.json({
      success: true,
      sessionId,
      dataUri: result.dataUri,
      expiresIn: result.expiresIn,
      message: '请用手机QQ扫码登录',
    });
  } catch (err) {
    console.error('[QQ QR] 生成失败:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 检查扫码状态
app.get('/api/auth/qq-qr/check', async (req, res) => {
  try {
    const { sessionId } = req.query;
    
    if (!sessionId || !qqLoginSessions.has(sessionId)) {
      return res.status(400).json({ success: false, error: '无效的会话' });
    }

    const session = qqLoginSessions.get(sessionId);
    
    if (Date.now() - session.createdAt > 5 * 60 * 1000) {
      qqLoginSessions.delete(sessionId);
      return res.json({ status: 'expired', message: '二维码已过期' });
    }

    if (session.status === 'confirmed') {
      return res.json({
        status: 'confirmed',
        uin: session.uin,
        nickName: session.nickName,
        message: '登录成功',
      });
    }

    const result = await checkQQQRStatus(session.qrsig, session.cookies);
    session.status = result.status;

    if (result.status === 'confirmed') {
      session.uin = result.uin;
      session.nickName = result.nickName;
      session.finalCookies = result.cookies;
      session.skey = result.skey;
      session.p_skey = result.p_skey;
      console.log('[QQ登录] 扫码成功！QQ号:', result.uin, '昵称:', result.nickName);
      res.json({
        status: 'confirmed',
        uin: result.uin,
        nickName: result.nickName,
        message: '登录成功',
      });
    } else if (result.status === 'scanned') {
      res.json({ status: 'scanned', message: '已扫码，请确认' });
    } else if (result.status === 'expired') {
      qqLoginSessions.delete(sessionId);
      res.json({ status: 'expired', message: '二维码已过期' });
    } else {
      res.json({ status: 'waiting', message: '等待扫码...' });
    }
  } catch (err) {
    console.error('[QQ QR Check] 错误:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

`;

// 替换
const oldBlock = content.substring(start, end);
console.log('Old block length:', oldBlock.length);
console.log('New code length:', newCode.length);

content = content.substring(0, start) + newCode + content.substring(end);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Updated server.js successfully!');

// 验证
const verify = fs.readFileSync(filePath, 'utf8');
if (verify.includes('generateQQQRCode')) {
  console.log('Verification: PASSED - real QQ QR code integrated');
} else {
  console.log('Verification: FAILED');
}
