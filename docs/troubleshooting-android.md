# 安卓（Termux + proot）部署问题账本

本文记录在「安卓手机 Termux + proot 容器（Debian）+ Magpie」上部署本插件时实际撞到的每一个坑：现象、根因、处置、如何确认已经好了。目标是下次重装或换机时不用再踩一遍。

前提假设：Magpie 跑在 Termux，插件由 Bun 宿主执行，而 Bun 不能在 Termux 本体跑（bionic，Bun 只发布 glibc 构建），因此**插件实际运行在 proot 容器内**。这一条是所有下述行为差异的根源。

---

## 0. 先分清你在哪一层

| 提示符 | 你在哪 | 能做什么 |
| --- | --- | --- |
| `~ $` | Termux 本体 | `proot-distro login mydebian`、`pkg install` |
| `root@localhost:~#` | proot 容器内 | `apt install`、跑 Bun、跑 Chromium |

- `/tmp` 在 Termux 本体不可写，脚本落盘请用 `~/`。
- 容器内**看不到** `/data/data/com.termux/...` 下的可执行文件；在 Termux 装的 chromium 对插件无效。
- 已经在 `root@localhost` 里再执行 `proot-distro login mydebian` 会被拒绝：`attempted to run proot-distro in a proot session`。这不是故障。

---

## 1. 侧栏插件页打不开 / `ERR_CONNECTION_REFUSED`

**现象**：点插件侧栏页，浏览器报 `net::ERR_CONNECTION_REFUSED`（`http://127.0.0.1:43862/`）。

**根因**：插件页 `page/index.html` 是沙箱卡片（`sandbox="allow-scripts"`、`connect-src 'none'`），本身不含面板；面板是插件进程内起的本地服务 `127.0.0.1:43862`。卡片用 `window.open` 跳转，沙箱没 `allow-popups`，所以静默无反应；服务没起时就是拒绝连接。

**处置**：0.0.6 起卡片改为整帧 `location.replace` 到面板地址，并从 `magpie.service` 读实际端口。另外确认插件确实起来了（见 §7）。

---

## 2. `{"error":"只接受受信任的面板入口。"}`

**根因**：面板 `ingress.accepts()` 要求 `Host === 127.0.0.1:<port>`，且 `/api/*` 要带 `X-Doubao-Panel: 1`；POST 还要求 `Origin` 等于面板源或 `null`。

**排查**：用 `curl` 直接敲门，不带头就是 403，这是设计而非 bug。

---

## 3. 面板裸 HTML：没样式、没脚本、黑底大图

**根因**（分三层，逐层修复）：

1. 沙箱帧的文档源是**不透明源**（`Origin: null`），CSP 里的 `'self'` 匹配不到任何地址 → 0.0.8 改成显式回环源。
2. `<link>`/`<script>` 是 no-cors 子资源，浏览器**不送 Origin**，`sec-fetch-site: cross-site` 被拦 → 0.1.0 对静态文件放开该检查（接口仍验头）。
3. `Cross-Origin-Resource-Policy: same-origin` 跨源被拦 → 0.0.9 改 `cross-origin`。

**验证**：`GET /`、`/style.css`、`/ui.js` 均 200（不带 Origin 也 200）；`/api/*` 不带 `X-Doubao-Panel` 仍 403。

---

## 4. 「添加账号」里两个入口都不显示（0.1.1 修复）

**现象**：浏览器下拉「未检测到可用浏览器」，「打开浏览器登录」灰色不可点，「粘贴 Cookie」框不出现。

**根因**：

- `availableBrowsers()` 在 proot 里误判成「linux 无图形桌面」→ 返回 `[]`；
- `BrowserLogin.prepare()` 此时直接抛 409，会话结束；
- 前端 `#login-cookie-box` 仅在 `state==='awaiting_cookie'` 时显示，状态进不去 → 粘贴框永远隐藏。

**修复**：`native/panel.mjs` 在探测为空时补一个 `system` 入口；`browser-login.mjs` 对 `system` 不再依赖探测，且**唤起失败也进入 `awaiting_cookie`**。

**取 Cookie 的最快路径**（手机上没有 DevTools）：在电脑上登录 doubao.com → F12 → Application → Cookies → 复制 `sessionid` 与 `sessionid_ss`，拼成一行粘贴：

```
sessionid=...; sessionid_ss=...
```

---

## 5. 供应商页那行「登录未完成 / the sign-in failed」

**不是故障，也不该在那里登录。** `src/plugin.mjs` 的 `auth.methods` 是 `type:'api'` + `keyless:true` + `prompts:[]`，宿主不会渲染任何输入框。这段红字只是 `auth.loader` / `auth.usage` 探测时账号表为空的表现，加好账号后点「重试」即变绿。

---

## 6. Bun 拿不到：短链、慢代理、坏 zip

- `shturl.cc/...` 这类短链可能解析不了。
- `ghm.078465.xyz` 代理曾只有 66KB/s，中途 Ctrl+C 生成 5.1MB 坏 zip。
- 可用：`gh-proxy.com` 拉 Bun 的 glibc aarch64 包，48.7MB 约 2 分 18 秒。

装好后 Bun 在 `~/.bun/bin/bun`，**不在 PATH**，要写绝对路径：

```
/root/.bun/bin/bun launcher.mjs start
```

---

## 7. 改了代码但面板没变化

Magpie 宿主常驻、**不热加载插件文件**；且它把每次安装缓存在 `~/.config/magpie/runtimes/bun/install-cache/@GH@<owner>-<repo>-<sha>@@@1/`。

处置顺序：插件页重装（确认版本号变了）→ **完全结束 Magpie 进程**再开 → 重新打开侧栏。只改文件不重装、只切桌面不重启，都不会生效。

---

## 8. `apt` 全线报 `dpkg was interrupted`

**现象**：

```
Error: dpkg was interrupted, you must manually run 'dpkg --configure -a'
```

**根因**：上一次安装被 Ctrl+C 或 OOM 打断，dpkg 数据库停在半完成状态（Typical：perl-modules、libpython3 卡在 `Setting up`）。

**处置**（容器内）：

```
dpkg --configure -a
apt install -y --fix-broken
apt update
```

完成后再装任何包，否则永远拒绝对话。

---

## 9. 签到报「未找到 chromium」（`unavailable`）

**根因**：豆包活动页的签到请求必须带 `a_bogus` 签名（页面自身 API 层生成），裸 HTTP 复现不了。插件只能起无头 Chromium 点 `[data-reward-code="daily_signin"]` 卡片（`native/checkin-browser.mjs`）。没有可执行文件就返回 `unavailable`，面板显示「缺 chromium」。模型转发、额度、账号不受影响。

**安装（容器内，不是 Termux）**：

```
apt install -y chromium
which chromium          # 必须是 /usr/bin/chromium
```

**自测（关键一步，决定这条路通不通）**：

```
chromium --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --dump-dom https://example.com | head -3
```

能吐出 HTML 即可用。过程中大片 `dbus/bus.cc: Failed to connect to the bus`、`udev_watcher` 报错是**正常噪音**（容器内没有 systemd/udev，Chromium 会自己降级）。

**若自测失败**：

| 报错 | 含义 | 处置 |
| --- | --- | --- |
| `error while loading shared libraries: libXXX.so` | 依赖未装全 | 补装对应库 |
| `Segmentation fault` / `Trace/breakpoint trap` | proot 与 Chromium 冲突 | 放弃容器内签到，改为“从 Termux 侧借用 chromium + `DW_CHROME_BIN`”（前提是 proot 能绑定该路径） |
| 卡住十几秒后自退 | 内存不足 | `free -h` 确认 |

插件启动参数已带 `--no-sandbox --disable-gpu --disable-dev-shm-usage`，无需额外配置。若路径探测不到（`which chromium` 有值但面板仍报缺），用环境变量硬指：

```
export DW_CHROME_BIN=/usr/bin/chromium
```

然后重启 Magpie。建议用仓库自带探测确认：

```
/root/.bun/bin/bun -e "import('/root/.config/magpie/plugins/node_modules/magpie-doubao-egg/native/checkin-browser.mjs').then(m=>console.log(m.findChromium()))"
```

---

## 10. 待改进（尚未实现）

- 面板「未找到 chromium」的文案直接给出 `apt install -y chromium` 与上述自测命令，而不是只说缺文件。
- `auth.methods` 增加一个带 `prompts` 的 Cookie 输入方式（供应商页也能填），减少“两个入口都在面板”的心智负担。
- `availableBrowsers()` 在 proot 里的探测改为优先看 `/proc/1/cmdline` + `/proc/self/status` 的 `TracerPid`，减少误判为“无图形桌面”。

---

## 相关提交

| 版本 | 提交 | 内容 |
| --- | --- | --- |
| 0.0.6 | `b19e5aa`/`dc154ba` | 侧栏页整帧跳转面板 |
| 0.0.7 | `f344992` | 放行沙箱帧文档导航 |
| 0.0.8 | `391ed3e` | CSP/CORS 改显式回环源、加预检 |
| 0.0.9 | `41ae260` | CORP → `cross-origin` |
| 0.1.0 | `7871eef` | 放行 no-cors 静态子资源（面板首次完整渲染） |
| 0.1.1 | `57f1367`/`9f0c4b6` | 添加账号：system 兜底 + 粘贴 Cookie 必现 |
