# DSH 嫁接迁移包（dsh-graft-pack）

1 条命令把 Cursor / Claude Code / Codex / Trae / OpenCode / WorkBuddy / OpenClaw / Hermes 的规则、技能、子代理与权限无损迁入 DeepSeek Harness——默认只读、明文密钥自动剥离、改错一键回滚。

## 信任与资源边界

| 维度 | 当前规格 |
| :--- | :--- |
| 模型工具占用 | 默认 `readOnly: true` 仅开放 **2 个并发安全只读工具**（`graft_pack_probe`、`graft_pack_plan`）；写工具默认隐藏 |
| 源目录零修改 | 对 8 大源工具目录全程只读，绝不改动原工具任何文件，新旧工具可并行过渡 |
| 零明文密钥落盘 | 写入前自动扫描并剥离 `.env` / JSON / YAML / TOML / DSN / PEM 私钥 / JWT / API Key，统一替换为 `${KEYSEAM_REF:...}` |
| 原子快照与回滚 | 写入前先原子落盘 SHA-256 `snapshot-manifest.json`；中途失败自动回滚，随时可用 `graft_pack_rollback` 逐字节还原 |
| 瘦核心设计 | 安装自带 Core 4 轻量迁移与权限底座；浏览器 / LSP / IM / 观测等按需勾选 Addon 预设，1 次重启激活 |

![dsh-graft-pack 瘦核心与按需扩展架构](docs/assets/dsh-graft-pack-flow-light.svg)

## 为什么不用手工搬家或逐个装插件

- **一次识别 8 大主流源工具**：自动发现 `Claude Code`、`Cursor`、`Codex`、`Trae`、`OpenCode`、`WorkBuddy`、`OpenClaw`、`Hermes` 的规则、Skills、Subagents、Hooks 与 `.mcp.json`。
- **先预览 Diff 再落盘**：在 `readOnly: true` 下即可跑完探测与迁移计划，清晰看到将迁移哪些文件、会剥离几条明文密钥、`cordis.patch.yml` 新增哪些行且不覆盖已有配置。
- **内置 Core 4 + 4 组 Addon 预设**：自带 `dsh-desk-migrate`、`dsh-skill-graft`、`dsh-agent-graft`、`dsh-permission-rules`；按需通过 `addons` 参数合并 `protocol`、`workflow`、`observe`、`dev` 预设。

## 快速安装

### 方式一：DSH 官方市场（推荐）

在 DeepSeek Harness 打开 **Discover（插件市场）**，搜索 `dsh-graft-pack` 或 `DSH 嫁接迁移包`，点击 **Install** 并按提示重启 profile 生效。

### 方式二：CLI 命令安装

```bash
dsh plugin add dsh-graft-pack
```

## 装完后先跑只读预览

直接对 Agent 发送：用 `graft_pack_probe` 扫描本机和当前项目里的 Cursor / Claude Code / Codex / Trae 配置，再跑一次 `graft_pack_plan` 预览要迁移的文件清单与待剥离密钥数量。

典型只读预览输出（零落盘）：

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

确认无误后将配置中的 `readOnly` 设为 `false`，调用 `graft_pack_apply` 并在审批确认后落盘；需要撤回时直接调用 `graft_pack_rollback`。

## 常用配置项

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `enabled` | `true` | 总开关；设为 `false` 时不注册任何工具 |
| `readOnly` | `true` | 为 `true` 时仅注册 `graft_pack_probe` 与 `graft_pack_plan` |
| `autoDetectSources` | `true` | 未显式传 `sources` 时自动扫描全部 8 个源工具路径 |
| `defaultAddons` | `[]` | 默认合并的 Addon 预设（`protocol` / `workflow` / `observe` / `dev`） |
| `skipUninstalledPlugins` | `false` | 跳过当前环境未安装的 Addon 行并列出 `uninstalledPlugins` |
| `hostHandlesPreExecuteApproval` | `false` | 交由宿主 `tools/pre-execute` 统一审批，避免重复弹窗 |

## 安全与隐私边界

- **默认只读与源目录零修改**：安装后默认 `readOnly: true`，仅暴露 `graft_pack_probe` 与 `graft_pack_plan` 两个并发安全只读工具；对 8 大源工具目录全程只读，绝不改动原工具文件。
- **零明文密钥落盘**：写入前自动扫描 `.env` / JSON / YAML / TOML / DSN / PEM 私钥 / JWT / API Key，全部替换为 `${KEYSEAM_REF:...}` 占位符，避免真实密钥写入目标配置。
- **原子快照、统一审批与一键回滚**：开启 `readOnly: false` 后调用 `graft_pack_apply` 仍须通过 `tools/pre-execute` / `ctx.approval` 审批；落盘前先原子写入 SHA-256 `snapshot-manifest.json`，异常自动回滚，亦可随时通过 `graft_pack_rollback` 逐字节还原。
