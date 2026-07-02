// 更新前端 QQ 扫码登录 - 使用真实 API + 轮询
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'index.html');
let content = fs.readFileSync(filePath, 'utf8');

// 移除 BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.slice(1);
}

// 找到 pollQQLogin 函数并替换
const oldPollFn = `async function pollQQLogin(sig, cookies) {
      const maxAttempts = 60;
      let attempts = 0;
      
      const poll = async () => {
        if (attempts >= maxAttempts) {
          showToast('浜岀淮鐮佸凡杩囨湡锛岃閲嶆柊鐢熸垚', 'warning');
          return;
        }
        
        try {
          const data = await api.post('/api/qq/qr/check', { sig, cookies });
          
          if (data.success) {
            showToast('鐧诲綍鎴愬姛锛佹杩?' + data.nickName, 'success');
            setTimeout(() => location.reload(), 1000);
            return;
          }
          
          if (data.status === 'expired') {
            showToast('浜岀淮鐮佸凡杩囨湡', 'warning');
            return;
          }
          
          attempts++;
          setTimeout(poll, 2000);
        } catch (err) {
          setTimeout(poll, 2000);
        }
      };
      
      poll();
    }`;

const newPollFn = `// QQ 扫码状态轮询（真实 API）
    let qqPollTimer = null;
    
    async function startRealQQLogin() {
      const container = document.getElementById('qq-qr-container');
      const statusEl = document.getElementById('qq-login-status') || createStatusEl(container);
      
      // 生成二维码
      statusEl.textContent = '正在生成二维码...';
      statusEl.style.color = '#888';
      
      try {
        const resp = await fetch('/api/auth/qq-qr');
        const data = await resp.json();
        
        if (!data.success) {
          statusEl.textContent = '生成失败: ' + data.error;
          statusEl.style.color = '#ff4444';
          showToast('生成二维码失败: ' + data.error, 'error');
          return;
        }
        
        const sessionId = data.sessionId;
        container.innerHTML = '<img src="' + data.dataUri + '" alt="QQ扫码登录" style="max-width:200px;border-radius:8px;">';
        statusEl.textContent = '请用手机QQ扫码登录（2分钟内有效）';
        statusEl.style.color = '#888';
        showToast('二维码已生成，请用手机QQ扫码', 'info');
        
        // 开始轮询
        if (qqPollTimer) clearInterval(qqPollTimer);
        qqPollTimer = setInterval(async () => {
          try {
            const checkResp = await fetch('/api/auth/qq-qr/check?sessionId=' + sessionId);
            const result = await checkResp.json();
            
            if (result.status === 'confirmed') {
              clearInterval(qqPollTimer);
              statusEl.textContent = '登录成功！QQ: ' + result.uin + ' (' + result.nickName + ')';
              statusEl.style.color = '#4caf50';
              showToast('登录成功！欢迎 ' + result.nickName, 'success');
              // 刷新页面以加载真实数据
              setTimeout(() => location.reload(), 1500);
            } else if (result.status === 'scanned') {
              statusEl.textContent = '已扫码，请在手机确认...';
              statusEl.style.color = '#ff9800';
            } else if (result.status === 'expired') {
              clearInterval(qqPollTimer);
              statusEl.textContent = '二维码已过期，请重新生成';
              statusEl.style.color = '#ff4444';
              showToast('二维码已过期', 'warning');
            } else {
              // waiting
            }
          } catch (e) {
            console.error('检查扫码状态失败:', e);
          }
        }, 2000);
        
        // 120秒后自动停止
        setTimeout(() => {
          if (qqPollTimer) {
            clearInterval(qqPollTimer);
            statusEl.textContent = '二维码已过期';
            statusEl.style.color = '#ff4444';
          }
        }, 120000);
        
      } catch (err) {
        statusEl.textContent = '请求失败: ' + err.message;
        statusEl.style.color = '#ff4444';
        showToast('生成二维码失败: ' + err.message, 'error');
      }
    }
    
    function createStatusEl(container) {
      const el = document.createElement('p');
      el.id = 'qq-login-status';
      el.style.cssText = 'margin-top:12px;font-size:0.85rem;';
      container.appendChild(el);
      return el;
    }`;

if (content.includes('async function pollQQLogin')) {
  content = content.replace(oldPollFn, newPollFn);
  console.log('Replaced pollQQLogin function');
} else {
  console.log('pollQQLogin function not found, trying alternate search');
  // 尝试另一种替换
  if (content.includes("api.post('/api/qq/qr/check'")) {
    // 修改按钮点击事件使用新函数
    const btnOld = `const data = await api.post('/api/qq/qr/generate');
        if (data.success && data.dataUri) {
          container.innerHTML = \`
            <div class="qr-container">
              <img src="\${data.dataUri}" alt="QQ鎵椂娇戒寒寮冪櫥褰?" style="max-width: 200px;">
            </div>
            <p style="margin-top: 12px; font-size: 0.85rem; color: var(--text-secondary);">璇蜂娇鐢≦Q鎵椂娇戒寒寮冪櫥褰?</p>
            <p style="font-size: 0.75rem; color: var(--text-muted);">浜岀淮鐮佹湁鏁堟湡 2 鍒嗛挓</p>
          \`;
          pollQQLogin(data.sig, data.cookies);
        }`;
    const btnNew = `// 调用真实 QQ 扫码 API
          startRealQQLogin();`;
    content = content.replace(btnOld, btnNew);
    console.log('Replaced button click handler');
  }
}

// 替换按钮点击事件
const genBtnOld = `document.getElementById('gen-qq-qr').addEventListener('click', async () => {
      const btn = document.getElementById('gen-qq-qr');
      const container = document.getElementById('qq-qr-container');`;

const genBtnNew = `document.getElementById('gen-qq-qr').addEventListener('click', async () => {
      const btn = document.getElementById('gen-qq-qr');
      const container = document.getElementById('qq-qr-container');
      
      // 停止之前的轮询
      if (qqPollTimer) {
        clearInterval(qqPollTimer);
        qqPollTimer = null;
      }
      
      btn.disabled = true;
      btn.textContent = '生成中...';
      container.innerHTML = '';
      
      try {
        // 使用真实 QQ 扫码登录
        await startRealQQLogin();
      } catch (err) {
        showToast('生成二维码失败: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = '重新生成QQ二维码';
      }
    });`;

if (content.includes("document.getElementById('gen-qq-qr').addEventListener('click'")) {
  // 只替换函数签名部分
  const regex = /document\.getElementById\('gen-qq-qr'\)\.addEventListener\('click', async \(\) => \{\s*const btn = document\.getElementById\('gen-qq-qr'\);\s*const container = document\.getElementById\('qq-qr-container'\);[\s\S]*?\n\s*\}\);/;
  const match = content.match(regex);
  if (match) {
    content = content.replace(match[0], genBtnNew);
    console.log('Replaced button event listener');
  } else {
    console.log('Could not find exact button listener match');
  }
} else {
  console.log('Button listener not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Updated index.html!');

// 验证
const verify = fs.readFileSync(filePath, 'utf8');
if (verify.includes('startRealQQLogin')) {
  console.log('Verification: PASSED');
} else {
  console.log('Verification: May need manual check');
}
