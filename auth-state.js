/**
 * 共享认证状态
 * 
 * server.js 和 real-mode.js 都引用同一个 currentLogin 对象，
 * 解决循环依赖问题。
 */

let currentLogin = null;

function setLogin(loginInfo) {
    currentLogin = loginInfo;
}

function getLogin() {
    return currentLogin;
}

function clearLogin() {
    currentLogin = null;
}

function isLoggedIn() {
    return !!currentLogin;
}

module.exports = {
    setLogin,
    getLogin,
    clearLogin,
    isLoggedIn,
};
