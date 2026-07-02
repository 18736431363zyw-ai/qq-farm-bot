// 配置文件
module.exports = {
  lanIP: '192.168.8.136',
  port: process.env.PORT || 3000,
  
  // QQ农场协议配置
  farm: {
    appId: '537111563',  // QQ农场应用ID
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 QQLiveBrowser/9.8.10872',
    domain: 'farm.qq.com',
    // QR登录API
    qrUrl: 'https://ssl.ptlogin2.qq.com/ptqrshow',
    loginUrl: 'https://ssl.ptlogin2.qq.com/ptqrlogin',
    // 农场API
    farmApi: 'https://farm.qq.com'
  },

  // 自动操作配置
  auto: {
    // 是否自动收获
    autoHarvest: false,
    // 是否自动浇水
    autoWater: false,
    // 是否自动偷菜
    autoSteal: false,
    // 偷菜间隔（毫秒）
    stealInterval: 30000,
    // 操作延迟（毫秒）
    actionDelay: 1000
  }
};
