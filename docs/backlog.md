# 待办清单（Backlog）

> 本仓库的 GitHub Issues 处于关闭状态，所以待办先落在这里，每一项用 `[x]/[ ]` 跟踪。
> 开启 Issues：仓库 **Settings → General → Features → Issues** 勾选后即可，之后可逐条搬过去。

---

## [x] B1 添加账号：proot 下探测不到浏览器（0.1.1）

- 影响：安卓用户完全无法加号
- 已做：`loginStatus()` 补 system 兜底；`prepare()` 对 system 不依赖 discover；唤起失败也进 `awaiting_cookie`
- 提交：`57f1367` `9f0c4b6` `212e612`
- 验收：discover 为 `[]` 时面板能出现粘贴框

## [ ] B2 面板提示缺 chromium 时应带安装命令

- 位置：`native/services.mjs` 的 `unavailable` 文案、`native/checkin-browser.mjs:95`
- 现状：只显示“未找到 chromium，无法进行浏览器签到。”
- 期望：附 `apt install -y chromium` 与 `chromium --headless=new --no-sandbox --dump-dom https://example.com` 自测命令；并提示必须在 **proot 容器内**装，不是 Termux
- 验收：面板报错文案包含上述命令

## [ ] B3 供应商页也能填 Cookie

- 位置：`src/plugin.mjs` 的 `auth.methods`
- 现状：`type:'api'` + `keyless:true` + `prompts:[]`，宿主不渲染任何输入框，用户只能在面板加号
- 期望：增加一个带 `prompts:[{type:'text',key:'cookie',message:'粘贴豆包 Cookie'}]` 的方法，走同一条 `services.importCookies` 校验入库
- 注意：同一个 cookie 两处入口，需要确认宿主是否会把 prompt 值传给 `authorize`/`loader`
- 验收：供应商页添加时能贴 Cookie 并成功入库

## [ ] B4 proot 浏览器探测降误判

- 位置：`browser-login.mjs` 的 `isAndroidHost()`
- 现状：只看 `/proc/1/cmdline` 是否包含 `/system/bin/init`，部分机型/ROM 下拿不到
- 期望：补看 `/proc/self/status` 的 `TracerPid`（非 0 强烈暗示在 proot 下）与 `/proc/version` 中的 `android` 字样
- 验收：在 proot 内 `availableBrowsers()` 直接返回 system 入口，不再返回 `[]`

## [ ] B5 缺 chromium 时签到不应计入“今日签到未完成”

- 现象：无 chromium 时签到进度环显示 `0/1` 并带红字，容易被当成“签到失败”
- 期望：环境级阻断单独区分为“环境未就绪”，不进失败计数
- 验收：未装 chromium 时面板显示为提示而不是失败

## [ ] B6 向上游提 PR

- 仓库：`ksmord/magpie-doubao-egg`
- 现状：fork 已有 6 个版本（0.0.6 → 0.1.1），PR 尚未创建
- 需要：确认上游接受安卓适配改动后一次性提
