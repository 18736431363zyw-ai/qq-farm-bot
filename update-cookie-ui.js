// 更新前端 - Cookie 注入 UI
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'index.html');
let content = fs.readFileSync(filePath, 'utf8');
if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);

// 查找 QQ 扫码区域的 HTML（替换为 Cookie 注入 UI）
// 需要找到 id="qq-qr-container" 的父容器并替换

// 新的 Cookie 注入 UI
const newQQUI = `
                <div id="qq-login-area">
                  <div class="card" style="background: var(--bg-secondary); border-radius: 12px; padding: 16px; margin-top: 12px;">
                    <h4 style="margin: 0 0 12px 0; color: var(--text-primary);">🔐 QQ 登录方式</h4>
                    
                    <div id="qq-login-status-area" style="margin-bottom: 12px;">
                      <div id="qq-login-status" style="padding: 8px 12px; background: var(--bg-tertiary); border-radius: 8px; font-size: 0.85rem;"></div>
                    </div>
                    
                    <div id="qq-cookie-form" style="display: block;">
                      <p style="font-size: 0.8rem; color: var(--text-secondary); margin: 0 0 8px 0;">
                        <strong>步骤：</strong>在浏览器登录 <a href="https://q.qq.com" target="_blank" style="color: #1d9bf0;">q.qq.com</a> 后，按 F12 → Network → 找任意请求 → 复制 Request Headers 中的 Cookie
                      </p>
                      <textarea id="qq-cookie-input" rows="3" placeholder="粘贴 Cookie到这里..." style="
                        width: 100%; background: var(--bg-tertiary); border: 1px solid var(--border);
                        border-radius: 8px; padding: 8px; color: var(--text-primary);
                        font-size: 0.8rem; resize: vertical; font-family: monospace;
                        box-sizing: border-box;
                      "></textarea>
                      <button id="qq-inject-btn" onclick="injectQQCookie()" style="
                        margin-top: 8px; width: 100%; padding: 10px; background: #1d9bf0;
                        color: white; border: none; border-radius: 8px; cursor: pointer;
                        font-weight: 600; font-size: 0.9rem;
                      ">注入登录</button>
                    </div>
                  </div>
                </div>

                <script>
                async function injectQQCookie() {
                  const cookie = document.getElementById('qq-cookie-input').value.trim();
                  const btn = document.getElementById('qq-inject-btn');
                  const status = document.getElementById('qq-login-status');
                  
                  if (!cookie) {
                    status.textContent = '请先粘贴 Cookie';
                    status.style.color = '#ff4444';
                    return;
                  }
                  
                  btn.disabled = true;
                  btn.textContent = '验证中...';
                  status.textContent = '正在验证 Cookie...';
                  status.style.color = '#888';
                  
                  try {
                    const resp = await fetch('/api/auth/cookie', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ cookie }),
                    });
                    const data = await resp.json();
                    
                    if (data.success) {
                      status.textContent = '✅ 登录成功！QQ: ' + data.uin + ' (' + data.nickName + ')';
                      status.style.color = '#4caf50';
                      btn.textContent = '已登录';
                      document.getElementById('qq-cookie-input').style.display = 'none';
                      btn.style.display = 'none';
                      showToast('登录成功！欢迎 ' + data.nickName, 'success');
                      // 刷新页面加载真实数据
                      setTimeout(() => location.reload(), 1500);
                    } else {
                      status.textContent = '❌ 登录失败: ' + data.error;
                      status.style.color = '#ff4444';
                      btn.textContent = '重新注入';
                      btn.disabled = false;
                      showToast('登录失败: ' + data.error, 'error');
                    }
                  } catch (err) {
                    status.textContent = '❌ 请求失败: ' + err.message;
                    status.style.color = '#ff4444';
                    btn.textContent = '重新注入';
                    btn.disabled = false;
                    showToast('请求失败: ' + err.message, 'error');
                  }
                }
                
                // 页面加载时检查登录状态
                (async function() {
                  try {
                    const resp = await fetch('/api/auth/status');
                    const data = await resp.json();
                    const status = document.getElementById('qq-login-status');
                    if (data.loggedIn) {
                      status.textContent = '✅ 已登录: QQ ' + data.uin + ' (' + data.nickName + ')';
                      status.style.color = '#4caf50';
                      document.getElementById('qq-cookie-input').style.display = 'none';
                      document.getElementById('qq-inject-btn').style.display = 'none';
                    } else {
                      status.textContent = '⚠️ 未登录 - 请注入 Cookie 登录';
                      status.style.color = '#ff9800';
                    }
                  } catch (e) {}
                })();
                </script>
`;

// 替换旧的 QQ QR 容器
const oldContainerPattern = /<div id="qq-qr-container"[^>]*><\/div>/;
if (content.search(oldContainerPattern) !== -1) {
  content = content.replace(oldContainerPattern, '<div id="qq-qr-container">' + newQQUI + '</div>');
  console.log('Replaced QQ QR container with Cookie UI');
} else {
  // 尝试查找并替换按钮附近的容器
  console.log('Container not found, trying alternate approach');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Updated index.html');

// 验证
const verify = fs.readFileSync(filePath, 'utf8');
if (verify.includes('injectQQCookie')) {
  console.log('Verification: PASSED');
} else {
  console.log('Verification: Check manually');
}
