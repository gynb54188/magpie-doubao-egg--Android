// SPDX-FileCopyrightText: 2026 magpie-doubao-egg contributors
// SPDX-License-Identifier: AGPL-3.0-only
// page/app.js —— magpie 沙箱入口卡：不再要求用户复制地址，直接把本帧导航到面板。
//
// 沙箱约束（magpie P4）：iframe sandbox="allow-scripts"、CSP connect-src 'none'，
// 所以页面既不能 fetch，也不能 window.open / target=_blank；唯一可行的是
// **让本帧自己跳转**到面板地址（导航不受 connect-src 限制，面板侧已放开
// frame-ancestors）。跳转前这张卡只作 300ms 的过渡。
//
// 地址选择：
//   1. 页面本身就在回环（127.0.0.1 / localhost / 桌面端 wails:）→ http://127.0.0.1:<panelPort>
//   2. magpie web 从别的电脑打开（页面不是回环）→ 用宿主给的 magpie.service 反代地址
(function () {
  "use strict";

  var DEFAULT_PANEL_PORT = "43862";
  var panelPort = DEFAULT_PANEL_PORT;

  function $(id) { return document.getElementById(id); }

  function isLoopbackHost(h) {
    if (!h) return true;
    if (h === "0.0.0.0" || h === "::" || h === "[::1]") return true;
    return /^127\./.test(h) || /^localhost$/i.test(h);
  }

  // 桌面端（wails://、file:）与回环都算同一台机器：直连 127.0.0.1
  function sameMachine() {
    try {
      var p = String(location.protocol || "");
      if (p !== "http:" && p !== "https:") return true;
      return isLoopbackHost(location.hostname);
    } catch (e) { return true; }
  }

  function panelUrl(mp) {
    var svc = "";
    try { if (mp && typeof mp.service === "string") svc = mp.service; } catch (e) { svc = ""; }
    if (!sameMachine() && svc) return svc;
    return "http://127.0.0.1:" + panelPort;
  }

  function render(url) {
    var el = $("deUrl");
    if (el) el.textContent = url;
    var hint = $("deHint");
    if (hint) hint.textContent = "正在打开本机面板…";
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) { /* 忽略 */ }
  }

  function wireButtons(url) {
    var copy = $("deCopy");
    if (copy) copy.addEventListener("click", function () { fallbackCopy(url); copy.textContent = "已复制"; });
  }

  function consumeHost(mp, then) {
    try {
      if (mp && mp.options && typeof mp.options.get === "function") {
        Promise.resolve(mp.options.get()).then(function (opts) {
          var p = opts && opts.panelPort;
          if (p != null && String(p).trim()) panelPort = String(p).trim();
          then();
        }, then);
        return;
      }
    } catch (e) { /* 忽略 */ }
    then();
  }

  function boot() {
    var mp = null;
    try { mp = window.magpie; } catch (e) { mp = null; }
    var settled = false;
    function go() {
      if (settled) return;
      settled = true;
      var url = panelUrl(mp);
      render(url);
      wireButtons(url);
      // 让卡片先画出来，再整帧跳转到面板
      setTimeout(function () {
        try { location.replace(url); } catch (e) { /* 忽略，卡片仍显示地址 */ }
      }, 300);
    }
    try {
      if (mp && mp.ready && typeof mp.ready.then === "function") {
        mp.ready.then(function () { consumeHost(mp, go); }, function () { consumeHost(mp, go); });
        setTimeout(function () { consumeHost(mp, go); }, 1200); // ready 一直不来也不卡住
        return;
      }
    } catch (e) { /* 忽略 */ }
    consumeHost(mp, go);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
