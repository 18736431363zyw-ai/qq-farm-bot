// real-mode.js - 真实协议模式路由（简化版）
// 完整版需要 QQ OAuth 凭证

module.exports = function(app, config) {
  console.log('[RealMode] 真实协议模式加载（简化版）');
  
  // 状态路由
  app.get('/api/real/status', (req, res) => {
    res.json({ 
      mode: 'simulation',
      mounted: true,
      message: '真实模式需要 QQ OAuth 凭证才能使用',
    });
  });
  
  app.get('/real/mode/status', (req, res) => {
    res.json({ mode: 'simulation', mounted: true });
  });
  
  app.post('/api/real/switch', (req, res) => {
    res.json({ success: false, error: '需要 QQ OAuth 凭证才能切换到真实模式' });
  });
  
  console.log('[RealMode] 真实协议模式已挂载（模拟模式）');
};
