<!-- SPDX-FileCopyrightText: 2026 magpie-doubao-egg contributors -->
<!-- SPDX-License-Identifier: AGPL-3.0-only -->
[简体中文](README.md) | **English**

# magpie-doubao-egg (Android)

<img src="./assets/icon.svg" width="96" align="right" alt="magpie-doubao-egg" />

Packages the native gateway of **Doubao Work** as a **Magpie provider plugin**: the gateway starts inside the host process, with multi-account management, daily check-in, and an OpenAI-compatible `/v1` endpoint (SSE passthrough included).

**Self-contained: no sidecar, no external service, no npm runtime dependency.** Install it into Magpie and it just works.

> Original author **ksmord**, upstream repo [`ksmord/magpie-doubao-egg`](https://github.com/ksmord/magpie-doubao-egg). This repository is the Android port (Termux + proot + Magpie) and keeps the AGPL-3.0-only license. For non-Android use, prefer upstream. See [**UPSTREAM.md**](UPSTREAM.md) for the diff list.
>
> Independent third-party project. Not an official Doubao product and not affiliated with Doubao or its operator.

## Install

```sh
magpie plugin add github:gynb54188/magpie-doubao-egg--Android
```

Then add the **Doubao Work Egg (Android)** provider in Magpie. The provider page only mounts the provider: it has **no account entry point** and **no key field** (`auth.methods` is `keyless`; the host reads accounts from the panel).

Accounts are always added in the plugin panel **`http://127.0.0.1:43862`** under “Accounts” (browser login or pasted cookie). Only when you call `http://127.0.0.1:43861/v1` directly, bypassing Magpie, do you need an `sk-de-` key issued on the panel's “Keys” tab.

## Android (Termux + proot) deployment

Full commands are not on this page — see:

| Doc | Contents |
| --- | --- |
| [**docs/deploy-termux.md**](docs/deploy-termux.md) | From zero: create proot container → install Bun → install Chromium → install plugin → add account → check-in |
| [**docs/troubleshooting-android.md**](docs/troubleshooting-android.md) | 10 field-tested failures: blank panel, missing login entries, `dpkg was interrupted`, missing chromium, etc. |
| [**docs/backlog.md**](docs/backlog.md) | Known issues and TODO |
| [**UPSTREAM.md**](UPSTREAM.md) | Original author, license, diff list |

The docs are written in Chinese; commands are copy-pasteable as-is.

Four hard rules:

1. **The plugin runs inside the proot container, not in Termux.** `apt`, Bun and Chromium all go inside the container; anything installed in Termux is invisible to the plugin.
2. **Bun only works inside the container** (glibc-only builds; Termux is bionic). Path: `/root/.bun/bin/bun`, not on `PATH`.
3. **Check-in requires chromium inside the container** (`apt install -y chromium`). Doubao signs the request with `a_bogus` inside the page, so plain HTTP cannot reproduce it.
4. **Restart Magpie completely after any change** (the host is long-lived, does not hot-reload, and keeps an install-cache).

### Check-in prerequisite: chromium in the container

Daily check-in really opens the Doubao campaign page and clicks the check-in card, so it needs an executable headless chromium:

```sh
# inside the proot container (root@localhost:~#), NOT in Termux
apt install -y chromium
which chromium   # must print /usr/bin/chromium

# smoke test: HTML output means it really works
chromium --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --dump-dom https://example.com | head -3
```

The plugin probes `$PREFIX/bin/chromium-browser`, `/usr/bin/chromium` and similar paths; you can also set `DW_CHROME_BIN=/path/to/chromium`. Each run spawns a temporary headless browser and closes it afterwards. Without chromium the check-in returns `unavailable`; model proxying and quota queries keep working.

> Pitfall: `pkg install chromium` in Termux itself is useless here — the plugin cannot see `/data/data/com.termux/...` from inside proot.

### Check-in status semantics

| status | Meaning | Credited |
|---|---|---|
| `claimed` | Receipt captured after click, `checked_in=true` | yes |
| `done` | No button on the card / already confirmed | yes |
| `pending` | No receipt captured, or card still clickable on recheck | pending, one automatic recheck left |
| `abnormal` | Still unconfirmed after one recheck; auto task stopped | pending, manual retry only |
| `inactive` | No check-in card / no campaign | no |
| `ineligible` | Task exists but conditions unmet | no |
| `failed` | Receipt explicitly failed | no |
| `auth` | Cookie missing `sessionid` / expired | no |
| `unavailable` | chromium not found | no |
| `error` | Runtime error (e.g. chromium failed to start) | no |

## Capabilities

| Capability | Notes |
|---|---|
| Embedded gateway | `native/gateway.mjs` calls `createServer` inside the host process; default `modelPort=43861` / `panelPort=43862`, auto +1 on port conflict |
| Multi-account | Several Doubao Work accounts side by side, per-account cooldown and failover |
| Daily check-in | Scheduled on `Asia/Shanghai`, really clicks the campaign card (headless chromium on Android) |
| OpenAI compatible | `GET /v1/models`, `POST /v1/chat/completions`, SSE passthrough |
| Admin panel | `public/` panel served by the embedded `panelServer` on its own port (43862); `page/` is the Magpie sandbox card that only shows the panel address |
| Cloud deployment | Panel binds `127.0.0.1` only; remote access needs a TLS-terminating reverse proxy injecting `Host` / `Origin` / `X-Doubao-Egg-Token`, see [`docs/cloud-deploy.md`](docs/cloud-deploy.md) |
| Zero dependency | Pure Node ≥22 stdlib, no npm runtime dependency (**check-in additionally needs chromium, see above**) |

## Headless deployment (no GUI required)

1. Install: `magpie plugin add github:gynb54188/magpie-doubao-egg--Android`, add the **Doubao Work Egg (Android)** provider in Magpie.
2. Open the panel: **`http://127.0.0.1:43862`** — all accounts are managed there.
3. Add accounts: log in on the “Accounts” tab, or export `doubao-accounts-*.json` elsewhere and `POST /api/backup/preview` → `POST /api/backup/import`.
4. Direct gateway (optional): only when bypassing Magpie and calling `http://127.0.0.1:43861/v1`, issue an `sk-de-` key on the “Keys” tab.
5. Model proxying only: done, Node ≥22 is enough.
6. Auto check-in: `apt install -y chromium` **inside the proot container** (or point `DW_CHROME_BIN` at a binary) and keep the gateway running (25s tick, default `09:30` Asia/Shanghai). Full Android steps: [`docs/deploy-termux.md`](docs/deploy-termux.md).

Full operator manual: [`agent.md`](agent.md).

## Plugin hooks

| Hook | Implementation |
|---|---|
| `config(cfg)` | Mutates `cfg.provider.doubaoegg`, injects provider + models |
| `provider.models()` | Returns the model list (live-overridden from `/v1/models` after start) |
| `auth.methods` | Array of `[{type:'api', label, placeholder, prompts:[{type,key,message}]}]` |
| `auth.loader()` | Starts the embedded gateway, returns `{baseURL, apiKey, fetch}` |
| `auth.unload()` | Stops the gateway; `process.once('exit'/'SIGTERM'/'SIGINT')` as a leak guard |
| `magpie.page` | `page/index.html`: sandbox entry card (no network, `_magpie/bridge.js` handshake) showing the panel address |

## Development

```sh
node --check index.mjs
node --test --test-isolation=none test/*.test.mjs
node test/smoke-plugin.test.mjs   # end-to-end: real gateway, real HTTP
```

## License

Released under **AGPL-3.0-only**, same as upstream.

- Text: `LICENSE`, copy at `LICENSES/AGPL-3.0-only.txt`, sha256 `0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0`.
- **§13 remote interaction**: if you expose a modified version as a network service, you must prominently offer every remote user a way to obtain its Corresponding Source. The panel ships such an entry, driven by `DW_SOURCE_URL`, falling back to `package.json.repository`.

## Credits

Original author **ksmord**, upstream [`ksmord/magpie-doubao-egg`](https://github.com/ksmord/magpie-doubao-egg). See [**UPSTREAM.md**](UPSTREAM.md) for this fork's diff and redistribution requirements.
