<div align="center">

# dsh-graft-pack

**1 条命令把 Cursor / Claude Code / Codex / Trae 的规则、技能与权限无损迁入 DeepSeek Harness（DSH 0.4.1+）——明文密钥自动剥离，改错一键回滚。**

当前版本 `v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> 兼容性：DSH `>=0.4.0-alpha.1 <0.5.0-0`（已对齐 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · `MIT` · 默认只读零明文落盘
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack 瘦核心 + 按需扩展架构图" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## 为什么需要 `dsh-graft-pack`？

切换到新 Agent 框架最难的不是学命令，而是**日积月累的旧配置**：项目规则、自定义 Skills、Subagents、Hooks、权限策略与 MCP 生态。手工搬家容易漏文件、带入明文密钥，甚至覆写已有 `cordis.patch.yml`。

| 痛点场景 | 手工搬家 / 逐个找插件 | 使用 `dsh-graft-pack` |
| :--- | :--- | :--- |
| **多插件发现与组装** | 逐个搜索、安装、手写 10+ 插件配置 | **1 次安装**自带 Core 4，按需勾选 4 组 Addon，**1 次重启**生效 |
| **明文密钥泄露风险** | 拷贝 `.env` / `.mcp.json` 时把 `sk-...`、`ghp_...` 带进新目录 | 落盘前自动替换为 `${KEYSEAM_REF:...}` 占位符，零明文写入 |
| **误改与覆盖恐惧** | 改坏 `cordis.patch.yml` 或规则文件后难以撤回 | 默认 `readOnly: true` 先预览 diff；写入前自动打 SHA-256 快照，**1 条工具调用无损回滚** |
| **重量级依赖负担** | 装全套插件拉入浏览器 / LSP / IM 运行时 | **瘦核心（Thin Core）**零重依赖，浏览器 / LSP / IM / 观测全部按需启用 |

**自动识别 8 大主流源工具**（源目录全程只读，绝不改动原工具文件）：
`Claude Code`（`.claude`、`CLAUDE.md`、`.mcp.json`） · `Cursor`（`.cursor`、`.cursorrules`） · `Codex`（`.codex`、`AGENTS.md`） · `Trae`（`.trae`） · `OpenCode`（`.opencode`、`opencode.json`） · `WorkBuddy`（`.workbuddy`） · `OpenClaw`（`.openclaw`） · `Hermes`（`.hermes`）

## 三步上手

### 1. 安装（默认只读，零风险）

```bash
dsh plugin add dsh-graft-pack
```

首次挂载默认 `readOnly: true`，仅暴露 `graft_pack_probe` 和 `graft_pack_plan` 两个只读工具，不会修改磁盘上的任何文件。

### 2. 装完后第一句试试（只读扫描 + 预览 Diff）

直接把下面这句话发给 DSH：

> 用 `graft_pack_probe` 扫描我本机和当前项目里已有的 Cursor / Claude Code / Codex / Trae 配置，再跑一次 `graft_pack_plan` 预览要迁移的文件清单、会剥离多少条明文密钥，以及推荐启用哪些 Addon 预设。

典型只读预览输出（不落盘）：

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. 确认应用与一键回滚

确认预览无误后，在配置中将 `readOnly` 改为 `false`，调用 **`graft_pack_apply`**（可附带 `addons: ["protocol", "workflow"]`）：

1. DSH 弹出统一审批确认（`tools/pre-execute` + `ctx.approval`，不会重复弹窗）。
2. 自动将目标目录已有文件与 `cordis.patch.yml` 备份到 `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` 并原子写入 SHA-256 清单 `snapshot-manifest.json`。
3. 剥离明文密钥并事务性落盘；若中途失败自动全量回滚。
4. 重启 DSH 一次即可激活新合并的 Addon 插件。

后悔了？调用 **`graft_pack_rollback`**（传入 `snapshotId`，或留空自动回滚最新快照）即可逐字节还原旧文件并清理本次新增文件。

## 核心能力与工具清单

### 内置 Core 4（安装即带，零重依赖）

| 插件 | 职责 |
| :--- | :--- |
| `dsh-desk-migrate` | 多源资产发现、冲突预览、明文密钥剥离与快照备份/回滚 |
| `dsh-skill-graft` | 外部 Skill / `.mdc` 安全审计、分片防截断与 SHA-256 脚本审批 |
| `dsh-agent-graft` | 外部 Subagent 预设解析与三级隔离 Hooks 编译 |
| `dsh-permission-rules` | 声明式 YAML 权限规则链、单调拒绝与本地网络代理 |

### 按需启用 4 组 Addon 预设（合并进 `cordis.patch.yml`，1 次重启生效）

| 预设 ID | 包含插件 | 适用场景 |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | 使用 Zed ACP、A2A v1.0.1、MCP Apps（`ui://`）或多 MCP 管理 |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | 需要定时/Webhook 触发器、受控浏览器自动化或 IM 远程审批 |
| `observe` | `dsh-memento`, `dsh-observe` | 需要跨会话长期记忆与 OTLP / Langfuse / Harbor / SkillsBench 导出 |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | 需要真实语言服务器诊断/重构与 OpenAPI / GraphQL 接口调试 |

### 注册工具（严格对齐 DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`）

| 工具名 | 默认状态（`readOnly: true`） | 用途 |
| :--- | :--- | :--- |
| `graft_pack_probe` | 只读开放（并发安全） | 扫描 8 大源工具配置、返回 `truncated` 截断标记并推荐 Addon 预设 |
| `graft_pack_plan` | 只读开放（并发安全） | 生成零落盘迁移计划、待剥离密钥计数、`uninstalledPlugins` 与 `cordis.patch.yml` 预览 |
| `graft_pack_apply` | 隐藏（需 `readOnly: false` + 审批） | 原子快照备份、剥离密钥并事务性应用迁移与 Addon 合并 |
| `graft_pack_rollback` | 隐藏（需 `readOnly: false` + 审批） | 按校验后的 `snapshotId` 逐字节还原覆盖文件并删除新增文件 |

> **诚实边界（Non-goals）**：DSH 是 Agent 运行时而非 IDE 编辑器分叉。编辑器内联 Tab 补全（如 Cursor Tab）仍留在你的编辑器中；需要桥接编辑器工作流请启用 `dev` 或 `protocol` 预设。

## 配置

在 `cordis.patch.yml` 中按需覆盖配置项：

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

| 键 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 总开关；设为 `false` 时不注册任何工具 |
| `readOnly` | `boolean` | `true` | 为 `true` 时仅注册 `graft_pack_probe` 与 `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | 未显式传入 `sources` 时自动扫描全部 8 个源工具路径 |
| `defaultAddons` | `AddonPresetId[]` | `[]` | 默认合并的 Addon 预设（`protocol` / `workflow` / `observe` / `dev`） |
| `skipUninstalledPlugins` | `boolean` | `false` | 为 `true` 时跳过当前环境无法解析的 Addon 行（结果见 `uninstalledPlugins`） |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | 为 `true` 时交由宿主 `tools/pre-execute` 统一弹窗，避免与 `ctx.approval` 重复审批 |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | 自动解析 | 可选路径覆盖（适合隔离 profile 或自动化测试） |

## 安全边界

1. **默认只读（Fail-Closed）**：出厂默认 `readOnly: true`，写工具在未显式开启前根本不会注册。
2. **零明文密钥落盘**：扫描范围覆盖 `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` 及无 NUL 字节的文本配置；落盘前自动剥离 `.env` / JSON / YAML / TOML 敏感键值、全协议 DSN/URL userinfo、PEM 私钥、JWT、Slack 令牌、`Bearer`/`Basic`、各厂商 API Key（`sk-...`、`ghp_...`、`AKIA...`）并替换为 `${KEYSEAM_REF:...}`。
3. **无损合并 `cordis.patch.yml`**：自动检测 `- insert:` 缩进，忽略行内 `#` 注释与嵌套 `config:` 键，按 `id` 和 `name` 双重去重并校验包可解析性。
4. **原子快照与路径防穿越**：写入目标文件前先原子落盘 `snapshot-manifest.json`；严格校验 `snapshotId` 合法性与目录边界；中途异常自动回滚并清理空快照目录。
5. **统一审批门禁**：同时兼容 DSH 0.4.1 `tools/pre-execute` 与 `ctx.approval`，通过时间窗与 `hostHandlesPreExecuteApproval` 防止重复确认。

## FAQ 与开发

**安装或扫描会修改我原来的 Cursor / Claude Code / Codex / Trae 配置吗？**
不会。源目录全程只读，新旧工具可并行过渡。

**如果不小心把不该迁的文件迁过来了怎么办？**
调用 `graft_pack_rollback` 即可按 SHA-256 快照清单将目标目录精确恢复到迁移前状态。

**本地开发与验收**：需要 Node.js `^24.22.3 || >=26.13.1` 与 pnpm。

```bash
pnpm install --ignore-scripts
pnpm run check
```

基于 [MIT](LICENSE) 许可证开源。
