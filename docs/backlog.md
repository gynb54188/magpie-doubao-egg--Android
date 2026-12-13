# 待办与已知问题

Issues 已开启，条目同步到了 GitHub：编号一一对应。

| 编号 | 标题 | 状态 |
| --- | --- | --- |
| [#1](https://github.com/gynb54188/magpie-doubao-egg--Android/issues/1) | proot 下探测不到浏览器，添加账号两个入口都不显示 | 已修（0.1.1） |
| [#2](https://github.com/gynb54188/magpie-doubao-egg--Android/issues/2) | 缺 chromium 的报错缺安装与自测指引 | 待做 |
| [#3](https://github.com/gynb54188/magpie-doubao-egg--Android/issues/3) | `isAndroidHost()` 只看单一指纹，proot 误判 | 待做 |
| [#4](https://github.com/gynb54188/magpie-doubao-egg--Android/issues/4) | `unavailable` 不应计入签到未完成与失败计数 | 待做 |

---

## 下一版（0.1.2）计划

| ID | 内容 | 位置 | 风险 |
| --- | --- | --- | --- |
| B2 = #2 | `unavailable` 文案附 `apt install -y chromium` 与 `--dump-dom` 自测，并强调在容器内装 | `native/services.mjs`、`native/checkin-browser.mjs` | 低 |
| B3 = #3 | `isAndroidHost()` 补 `TracerPid`、`/proc/version` 等判据 | `browser-login.mjs` | 中（需防普通 Linux 误放行） |
| B4 = #4 | `unavailable` 不计入失败统计与进度环分母；调度器不累计失败 | `native/services.mjs` | 中（需先读调度器计数实现） |
| B5 | 供应商页也能填 Cookie（`auth.methods` 加 `prompts`） | `src/plugin.mjs` | 高（需实测宿主是否传 prompt 值） |
| B6 | 向上游 `ksmord/magpie-doubao-egg` 提 PR | — | 待定 |

---

## 已完成（文档与元信息）

- [x] `docs/deploy-termux.md`：安卓从零部署教程
- [x] `docs/troubleshooting-android.md`：10 类实测故障账本
- [x] `UPSTREAM.md`：原作者、许可、适配差异表
- [x] `README.md` / `README.en.md`：中英双语，中文为默认首屏
- [x] `package.json`：显示名、上游归属、仓库地址指向新名
- [x] 全文去“二改”字样，统一为“安卓适配”
- [x] 开启 Issues，建立 4 条对应 issue
