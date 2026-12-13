# 来源与适配说明

## 原作者

本项目的**全部原始设计与绝大部分代码**来自：

- 仓库：[`ksmord/magpie-doubao-egg`](https://github.com/ksmord/magpie-doubao-egg)
- 作者：**ksmord**
- 许可：**AGPL-3.0-only**（本仓库继续沿用，未改许可）

本仓库 [`gynb54188/magpie-doubao-egg--Android`](https://github.com/gynb54188/magpie-doubao-egg--Android) 是它的 **安卓适配分支（fork）**，请优先向上游反馈通用问题；仅安卓相关改动才属于本仓库。

## 适配内容（仅列出差异）

目标：让插件能在 **安卓手机 + Termux + proot 容器 + Magpie** 这套环境里真正跑起来。

| 版本 | 改动 | 原因 |
| --- | --- | --- |
| 0.0.6 | 侧栏页 `page/app.js` 改为整帧 `location.replace`；`package.json` 增 `magpie.page.service`；CSP `frame-ancestors` 放宽 | 沙箱卡片无 `allow-popups`，`window.open` 静默失败 |
| 0.0.7 | 放行沙箱帧的文档导航 | 文档源为不透明源，导航被拦 |
| 0.0.8 | CSP/CORS 改用显式回环源；加 `OPTIONS` 预检；放行 `Origin: null` | `'self'` 在不透明源里匹配不到任何地址 |
| 0.0.9 | `Cross-Origin-Resource-Policy: same-origin` → `cross-origin` | 跨源加载子资源被拦 |
| 0.1.0 | 放行 `<link>/<script>` 这类 no-cors 静态子资源 | 它们不送 `Origin`，被 `sec-fetch-site` 误杀 |
| 0.1.1 | `loginStatus()` 补 `system` 兜底；`prepare()` 对 `system` 不依赖探测，唤起失败也进 `awaiting_cookie` | proot 里探测不到浏览器，添加账号两个入口都消失 |
| 0.1.1 | 包元信息标明上游归属；面板显示名标“安卓” | 区分适配分支，避免与上游混淆 |

排障记录见 [`docs/troubleshooting-android.md`](docs/troubleshooting-android.md)，部署教程见 [`docs/deploy-termux.md`](docs/deploy-termux.md)，待办见 [`docs/backlog.md`](docs/backlog.md)。

## 许可与再分发

- 本仓库与上游同为 **AGPL-3.0-only**，不得改闭源分发。
- AGPL §13：对外提供网络交互时，需向使用者展示获取 Corresponding Source 的途径。插件内置 `/source` 页面已实现，可用 `DW_SOURCE_URL` 指向本仓库。
- 向他人分发本适配版时，请保留本节与 `LICENSE`，并写明基于 `ksmord/magpie-doubao-egg`。
