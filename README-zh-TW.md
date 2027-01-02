<div align="center">

# dsh-graft-pack

**1 條指令把 Cursor / Claude Code / Codex / Trae 的規則、技能與權限無損遷入 DeepSeek Harness（DSH 0.4.1+）——明文金鑰自動剝離，改錯一鍵還原。**

目前版本 `v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> 相容性：DSH `>=0.4.0-alpha.1 <0.5.0-0`（已對齊 `0.4.1-alpha.1` PTC 預設模式） · Node `^24.22.3 || >=26.13.1` · `MIT` · 預設唯讀零明文寫入
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack 瘦核心 + 按需擴充架構圖" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## 為什麼需要 `dsh-graft-pack`？

切換到新 Agent 框架最難的不是學指令，而是**日積月累的舊設定**：專案規則、自訂 Skills、Subagents、Hooks、權限策略與 MCP 生態。手工搬家容易漏檔、帶入明文金鑰，甚至覆寫既有 `cordis.patch.yml`。

| 痛點場景 | 手工搬家 / 逐一找外掛 | 使用 `dsh-graft-pack` |
| :--- | :--- | :--- |
| **多外掛探索與組裝** | 逐一搜尋、安裝、手寫 10+ 外掛設定 | **1 次安裝**自帶 Core 4，按需勾選 4 組 Addon，**1 次重啟**生效 |
| **明文金鑰外洩風險** | 複製 `.env` / `.mcp.json` 時把 `sk-...`、`ghp_...` 帶進新目錄 | 落盤前自動替換為 `${KEYSEAM_REF:...}` 佔位符，零明文寫入 |
| **誤改與覆蓋恐懼** | 改壞 `cordis.patch.yml` 或規則檔後難以復原 | 預設 `readOnly: true` 先預覽 diff；寫入前自動建立 SHA-256 快照，**1 次呼叫無損還原** |
| **重量級相依負擔** | 裝全套外掛拉入瀏覽器 / LSP / IM 執行環境 | **瘦核心（Thin Core）**零重度相依，瀏覽器 / LSP / IM / 觀測全部按需啟用 |

**自動偵測 8 大主流來源工具**（來源目錄全程唯讀，絕不改動原工具檔案）：
`Claude Code`（`.claude`、`CLAUDE.md`、`.mcp.json`） · `Cursor`（`.cursor`、`.cursorrules`） · `Codex`（`.codex`、`AGENTS.md`） · `Trae`（`.trae`） · `OpenCode`（`.opencode`、`opencode.json`） · `WorkBuddy`（`.workbuddy`） · `OpenClaw`（`.openclaw`） · `Hermes`（`.hermes`）

## 三步上手

### 1. 安裝（預設唯讀，零風險）

```bash
dsh plugin add dsh-graft-pack
```

首次掛載預設 `readOnly: true`，僅註冊 `graft_pack_probe` 與 `graft_pack_plan` 兩個唯讀工具，不會修改磁碟上的任何檔案。

### 2. 裝完後第一句試試（唯讀掃描 + 預覽 Diff）

直接把下面這句話傳給 DSH：

> 用 `graft_pack_probe` 掃描我本機和目前專案裡既有的 Cursor / Claude Code / Codex / Trae 設定，再跑一次 `graft_pack_plan` 預覽要遷移的檔案清單、會剝離幾條明文金鑰，以及建議啟用哪些 Addon 預設組合。

典型唯讀預覽輸出（不寫入磁碟）：

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. 確認套用與一鍵還原

確認預覽無誤後，在設定中將 `readOnly` 改為 `false`，呼叫 **`graft_pack_apply`**（可附帶 `addons: ["protocol", "workflow"]`）：

1. DSH 彈出統一審批確認（`tools/pre-execute` + `ctx.approval`，不會重複彈窗）。
2. 自動將目標目錄既有檔案與 `cordis.patch.yml` 備份至 `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` 並原子寫入 SHA-256 清單 `snapshot-manifest.json`。
3. 剝離明文金鑰並交易式落盤；若中途失敗自動全量還原。
4. 重啟 DSH 一次即可啟用新合併的 Addon 外掛。

想復原？呼叫 **`graft_pack_rollback`**（傳入 `snapshotId`，或留空自動還原最新快照）即可逐位元組還原舊檔並清理本次新增檔案。

## 核心能力與工具清單

### 內建 Core 4（安裝即附，零重度相依）

| 外掛 | 職責 |
| :--- | :--- |
| `dsh-desk-migrate` | 多來源資產探索、衝突預覽、明文金鑰剝離與快照備份/還原 |
| `dsh-skill-graft` | 外部 Skill / `.mdc` 安全稽核、分片防截斷與 SHA-256 腳本審批 |
| `dsh-agent-graft` | 外部 Subagent 預設解析與三級隔離 Hooks 編譯 |
| `dsh-permission-rules` | 宣告式 YAML 權限規則鏈、單調拒絕與本機網路代理 |

### 按需啟用 4 組 Addon 預設（合併進 `cordis.patch.yml`，1 次重啟生效）

| 預設 ID | 包含外掛 | 適用場景 |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | 使用 Zed ACP、A2A v1.0.1、MCP Apps（`ui://`）或多 MCP 管理 |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | 需要排程/Webhook 觸發器、受控瀏覽器自動化或 IM 遠端審批 |
| `observe` | `dsh-memento`, `dsh-observe` | 需要跨工作階段長期記憶與 OTLP / Langfuse / Harbor / SkillsBench 匯出 |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | 需要真實語言伺服器診斷/重構與 OpenAPI / GraphQL 介面除錯 |

### 註冊工具（嚴格對齊 DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`）

| 工具名 | 預設狀態（`readOnly: true`） | 用途 |
| :--- | :--- | :--- |
| `graft_pack_probe` | 唯讀開放（併發安全） | 掃描 8 大來源工具設定、回傳 `truncated` 截斷標記並推薦 Addon 預設 |
| `graft_pack_plan` | 唯讀開放（併發安全） | 產生零落盤遷移計畫、待剝離金鑰數、`uninstalledPlugins` 與 `cordis.patch.yml` 預覽 |
| `graft_pack_apply` | 隱藏（需 `readOnly: false` + 審批） | 原子快照備份、剝離金鑰並交易式套用遷移與 Addon 合併 |
| `graft_pack_rollback` | 隱藏（需 `readOnly: false` + 審批） | 依校驗後的 `snapshotId` 逐位元組還原覆蓋檔案並刪除新增檔案 |

> **誠實邊界（Non-goals）**：DSH 是 Agent 執行環境而非 IDE 編輯器分支。編輯器內聯 Tab 補全（如 Cursor Tab）仍留在你的編輯器中；如需橋接編輯器工作流請啟用 `dev` 或 `protocol` 預設。

## 設定

在 `cordis.patch.yml` 中按需覆蓋設定項：

```yaml
- insert:
    - id: perrylink-graft-pack
      name: dsh-graft-pack
      config:
        enabled: true
        readOnly: true
        autoDetectSources: true
        defaultAddons: []
```

| 鍵 | 型別 | 預設值 | 說明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 總開關；設為 `false` 時不註冊任何工具 |
| `readOnly` | `boolean` | `true` | 為 `true` 時僅註冊 `graft_pack_probe` 與 `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | 未顯式傳入 `sources` 時自動掃描全部 8 個來源工具路徑 |
| `defaultAddons` | `AddonPresetId[]` | `[]` | 預設合併的 Addon 預設（`protocol` / `workflow` / `observe` / `dev`） |
| `skipUninstalledPlugins` | `boolean` | `false` | 為 `true` 時略過目前環境無法解析的 Addon 列（結果見 `uninstalledPlugins`） |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | 為 `true` 時交由宿主 `tools/pre-execute` 統一彈窗，避免與 `ctx.approval` 重複審批 |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | 自動解析 | 可選路徑覆蓋（適合隔離 profile 或自動化測試） |

## 安全邊界

1. **預設唯讀（Fail-Closed）**：出廠預設 `readOnly: true`，寫入工具在未顯式開啟前不會註冊。
2. **零明文金鑰落盤**：掃描範圍涵蓋 `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` 及無 NUL 位元組的文字設定；落盤前自動剝離 `.env` / JSON / YAML / TOML 敏感鍵值、全協定 DSN/URL userinfo、PEM 私鑰、JWT、Slack 權杖、`Bearer`/`Basic`、各廠商 API Key（`sk-...`、`ghp_...`、`AKIA...`）並替換為 `${KEYSEAM_REF:...}`。
3. **無損合併 `cordis.patch.yml`**：自動偵測 `- insert:` 縮排，忽略行內 `#` 註解與巢狀 `config:` 鍵，依 `id` 與 `name` 雙重去重並校驗套件可解析性。
4. **原子快照與路徑防穿越**：寫入目標檔案前先原子落盤 `snapshot-manifest.json`；嚴格校驗 `snapshotId` 合法性與目錄邊界；中途異常自動還原並清理空快照目錄。
5. **統一審批門禁**：同時相容 DSH 0.4.1 `tools/pre-execute` 與 `ctx.approval`，透過時間窗與 `hostHandlesPreExecuteApproval` 防止重複確認。

## FAQ 與開發

**安裝或掃描會修改我原本的 Cursor / Claude Code / Codex / Trae 設定嗎？**
不會。來源目錄全程唯讀，新舊工具可並行過渡。

**如果不小心把不該遷的檔案遷過來了怎麼辦？**
呼叫 `graft_pack_rollback` 即可依 SHA-256 快照清單將目標目錄精確恢復到遷移前狀態。

**本機開發與驗證**：需要 Node.js `^24.22.3 || >=26.13.1` 與 pnpm。

```bash
pnpm install --ignore-scripts
pnpm run check
```

基於 [MIT](LICENSE) 授權條款開源。
