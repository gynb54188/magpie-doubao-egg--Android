# 安卓（Termux + proot）部署教程

从零开始，到面板里加好第一个账号、签到能跑。全部命令都是本次在真机（安卓 16 / aarch64）上实际跑过的。

> 关键词先记住：**Magpie 在 Termux，插件跑在 proot 容器里。** 所有 `apt`、Bun、Chromium 都必须装在容器内，Termux 里装的对插件无效。

---

## 0. 前置

- 安卓手机，已装 **Termux**（建议 F-Droid 版，Play 商店版已停更）和 **Magpie**
- 磁盘至少留 2 GB（Debian 容器 + Chromium 不小）
- 不需要电脑；但取豆包 Cookie 时用电脑更方便（见 §6）

---

## 1. 建 proot 容器（Termux 本体，提示符是 `~ $`）

```
pkg update && pkg upgrade -y
pkg install -y proot-distro
proot-distro install debian
proot-distro login debian
```

进入成功后提示符变成 `root@localhost:~#`。容器名默认就叫 `debian`，本文其余部分以 `debian` 为例（旧机器上可能叫 `mydebian`，换成你自己的名字即可）。

> 已经在容器里就不要再执行 `proot-distro login`：会报 `attempted to run proot-distro in a proot session`，这不是故障。

---

## 2. 容器内基础环境（`root@localhost:~#`）

```
apt update && apt install -y curl unzip ca-certificates
```

如果报 `dpkg was interrupted`，先修：

```
dpkg --configure -a
apt install -y --fix-broken
```

国内网络可换清华源（可选）：

```
sed -i 's|deb.debian.org|mirrors.tuna.tsinghua.edu.cn|g' /etc/apt/sources.list.d/debian.sources 2>/dev/null || \
sed -i 's|deb.debian.org|mirrors.tuna.tsinghua.edu.cn|g' /etc/apt/sources.list
apt update
```

---

## 3. 装 Bun（插件由 Bun 宿主执行，Termux 装不了，必须在容器里）

Bun 只发 glibc 构建，在 Termux（bionic）跑不起来，所以装进容器：

```
curl -L -o /tmp/bun.zip https://gh-proxy.com/https://github.com/oven-sh/bun/releases/latest/download/bun-linux-aarch64.zip
unzip -o /tmp/bun.zip -d /tmp/bun
mkdir -p /root/.bun/bin
cp /tmp/bun/bun-linux-aarch64/bun /root/.bun/bin/bun
chmod +x /root/.bun/bin/bun
/root/.bun/bin/bun --version
```

实测：48.7 MB 的文件走 `gh-proxy.com` 约 2 分 18 秒；`ghm.078465.xyz` 等代理可能只有 60 KB/s，中途 Ctrl+C 会得到坏 zip（`unzip` 报 CRC 错就重下）。

> Bun **不在 PATH**，所有调用写绝对路径 `/root/.bun/bin/bun`。

---

## 4. 装 Chromium（签到唯一硬依赖）

豆包活动页的签到请求必须带 `a_bogus` 签名，纯 HTTP 复现不了，插件只能起无头 Chromium 去点卡片。

```
apt install -y chromium
which chromium
```

必须输出 `/usr/bin/chromium`。然后**务必自测**：

```
chromium --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --dump-dom https://example.com | head -3
```

能吐出 `<html>` 即可用。过程中大片的 `dbus/bus.cc: Failed to connect to the bus`、`udev_watcher` 报错是容器没 systemd 导致的**正常噪音**，不影响渲染。

不装 Chromium 也能用：模型转发、额度、多账号都正常，只有签到会显示「缺 chromium」。

---

## 5. 装插件

Termux 本体（`~ $`）里：

```
magpie plugin add github:gynb54188/magpie-doubao-egg--Android
```

或在 Magpie 的「插件」页填仓库地址安装。装完版本应为 **0.1.1**；供应商列表会出现 **Doubao Work Egg (Android)**，侧栏出现 **豆包 Egg（安卓）**。

装完必须：

1. **完全结束 Magpie 进程**（后台任务划掉，不是切桌面）
2. 重新打开 Magpie

宿主常驻、不热加载插件文件；且它会把每次安装缓存在 `~/.config/magpie/runtimes/bun/install-cache/@GH@<owner>-<repo>-<sha>@@@1/`，只改文件不重装等于没改。

---

## 6. 加第一个账号

打开侧栏 **豆包 Egg（安卓）**（本质是 `http://127.0.0.1:43862`）→ 「账号」→ 「添加账号」。

浏览器下拉选 **系统默认浏览器** → 点「打开浏览器登录」。即使自动唤起失败也不要紧，下面会出现 **Cookie 输入框**。

取 Cookie 两种方式：

**A. 电脑（最快，约 1 分钟）**

1. 电脑 Chrome 登录 `https://www.doubao.com`
2. `F12` → Application → Cookies → `https://www.doubao.com`
3. 复制 `sessionid` 与 `sessionid_ss` 两行
4. 拼成一行：`sessionid=xxx; sessionid_ss=yyy`

**B. 手机（没电脑时）**

用能看到 Cookie 的浏览器（如 Kiwi）登录豆包，同样取这两个值。

粘进去点「粘贴并接入」。成功后账号出现在列表，回「模型/供应商」页点「重试」，红字变绿。

---

## 7. 签到

前提：§4 的 Chromium 已装且自测通过。

- 手动：账号卡片右侧点「签到」，等 5–15 秒
- 自动：打开卡片上的「自动签到」，调度器默认 `09:30`（Asia/Shanghai）

若 `which chromium` 有值但面板仍报缺，指定路径后重启 Magpie：

```
export DW_CHROME_BIN=/usr/bin/chromium
```

容器内自查插件能否找到它：

```
/root/.bun/bin/bun -e "import('/root/.config/magpie/plugins/node_modules/magpie-doubao-egg/native/checkin-browser.mjs').then(m=>console.log(m.findChromium()))"
```

---

## 8. 升级 / 回滚

```
magpie plugin add github:gynb54188/magpie-doubao-egg--Android   # 重装即升级
```

回滚指定版本：在 Magpie 插件页选「安装特定版本」，或把本仓库切到对应 tag 后重装。账号数据存在 `dataDir`（默认 `~/.config/magpie/doubaoegg`），**升级不会清账号**。

---

## 9. 一页速查

| 目标 | 命令 |
| --- | --- |
| 进容器 | `proot-distro login debian` |
| 看 Bun | `/root/.bun/bin/bun --version` |
| 看 Chromium | `which chromium` |
| Chromium 自测 | `chromium --headless=new --no-sandbox --dump-dom https://example.com \| head -3` |
| 面板地址 | `http://127.0.0.1:43862` |
| 模型接口 | `http://127.0.0.1:43861/v1`（需 `sk-de-` Key） |

---

## 10. 出问题了

按现象查 [`troubleshooting-android.md`](troubleshooting-android.md)：

| 现象 | 看哪节 |
| --- | --- |
| `ERR_CONNECTION_REFUSED` / 侧栏空白 | §1 |
| `只接受受信任的面板入口` | §2 |
| 面板裸 HTML、没样式 | §3 |
| 添加账号两个入口都不显示 | §4 |
| 供应商页「登录未完成」 | §5 |
| Bun 下不下来 / 坏 zip | §6 |
| 改了代码不生效 | §7 |
| `dpkg was interrupted` | §8 |
| 签到「未找到 chromium」 | §9 |

已如问题与待办：[`backlog.md`](backlog.md)；来源与适配说明：[`../UPSTREAM.md`](../UPSTREAM.md)。
