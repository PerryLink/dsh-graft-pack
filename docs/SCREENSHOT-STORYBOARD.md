# dsh-graft-pack 3-Shot 实拍分镜与无头采集方案

> 本文档为内部视觉采集脚本（已在 `package.json#files` 中通过 `!docs/SCREENSHOT-STORYBOARD.md` 排除发包）。在 3 张真实 `1440×900` 截图完成采集、脱敏与验收前，**严禁**向 11 语 `README*.md` 写入不存在的图片路径。

## 隔离实拍环境规范（Windows）

- **独立隔离目录**：`C:\dshcap\dsh-graft-pack\`（严禁使用 `D:\DSHproject` 或真实用户主目录 `~/.cursor`、`~/.claude`，必须使用独立构造的脱敏沙箱源目录，防止真实密钥、私密规则或本机用户名入镜）。
- **视口与主题**：统一 `1440×900`（`deviceScaleFactor: 1`），DSH Web UI 桌面端亮色主题，禁用无关浏览器扩展。
- **数据脱敏**：
  - 沙箱源目录中仅放置虚构示例规则、示例 Skill 与明显标记为假值的测试占位密钥（如 `DEMO_API_KEY=sk-demo-redaction-test-0000`），验证其被替换为 `${KEYSEAM_REF:...}`。
  - 所有路径统一指向 `C:\dshcap\dsh-graft-pack\sandbox-project`。
- **落盘路径与 `package.json#files` 同步**：
  - 实拍验收通过后保存至 `docs/assets/`：
    1. `docs/assets/dsh-graft-pack-shot01-plan.png`
    2. `docs/assets/dsh-graft-pack-shot02-apply.png`
    3. `docs/assets/dsh-graft-pack-shot03-market.png`
  - 落盘后在 `package.json#files` 中补充 `"docs/assets/*.png"`，再按规范在 11 语 `README*.md` 第 11 行 `</div>` 后嵌入全宽 `shot01` + 双栏 `shot02`/`shot03`（不新增 `## ` 标题）。

## 3-Shot 分镜矩阵

| 镜号 | 目标文件名 | 核心展示内容 | 验收要点 |
| :--- | :--- | :--- | :--- |
| **Shot 01（主图·全宽）** | `dsh-graft-pack-shot01-plan.png` | DSH 会话中依次展示 `graft_pack_probe` 识别沙箱 Cursor/Claude Code 配置与 `graft_pack_plan` 零落盘预览（含待剥离密钥计数、推荐 Addon 预设与 `cordis.patch.yml` 增量预览） | 真实工具卡片输出清晰可读；明确体现默认 `readOnly: true` 与 `${KEYSEAM_REF:...}` 脱敏计数 |
| **Shot 02（左副图）** | `dsh-graft-pack-shot02-apply.png` | `graft_pack_apply` 审批确认或执行回执（含 SHA-256 `snapshot-manifest.json` 快照 ID 与 `graft_pack_rollback` 可回滚提示） | 展示原子快照与审批边界；无真实路径或密钥泄露 |
| **Shot 03（右副图）** | `dsh-graft-pack-shot03-market.png` | DSH Discover 插件详情页渲染 `dsh-graft-pack`（展示 `icon.svg`、`DSH 嫁接迁移包` 标题、信任与资源边界表及一键 Install 入口） | 验证 `docs/MARKET-zh.md` 纯 Markdown 渲染无 HTML 残留、无坏图 |

## 无头 Playwright 采集步骤概要

1. 在 `C:\dshcap\dsh-graft-pack\` 初始化干净的 DSH `0.4.1-alpha.1` profile 与模拟源项目目录 `sandbox-project`，仅安装 `dsh-graft-pack` 并保持默认 `readOnly: true`。
2. 启动独立端口的 DSH Web 服务，使用无头 Chromium（`viewport: { width: 1440, height: 900 }`）访问对应页面。
3. 依次截取 Discover 详情页（Shot 03）、只读扫描与计划会话页（Shot 01），以及开启沙箱写模式后的审批/快照回执（Shot 02），人工核查像素尺寸、清晰度与脱敏后再合入 `docs/assets/` 并更新 11 语 README。
