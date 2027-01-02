<div align="center">

# dsh-graft-pack

**1 コマンドで Cursor / Claude Code / Codex / Trae のルール・スキル・権限を DeepSeek Harness（DSH 0.4.1+）へ安全に移行——平文シークレット自動除去＆ワンコール復元。**

現在バージョン `v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> 互換性：DSH `>=0.4.0-alpha.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 既定モード対応） · Node `^24.22.3 || >=26.13.1` · `MIT` · 既定読み取り専用・平文シークレット非書き込み
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack Thin Core + オンデマンド Addon アーキテクチャ" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## なぜ `dsh-graft-pack` が必要か？

新しいエージェント基盤へ移行する最大の障壁はコマンド習得ではなく、**蓄積された既存設定**（ルール、カスタム Skills、Subagents、Hooks、権限設定、MCP 設定）です。手作業での移行はファイル漏れ、平文キーの混入、`cordis.patch.yml` の上書き事故を招きがちです。

| 課題 | 手作業 / プラグイン個別導入 | `dsh-graft-pack` を使う場合 |
| :--- | :--- | :--- |
| **複数プラグインの選定と設定** | 10 個以上のプラグインを個別に検索・導入・手書き | **1 回のインストール**で Core 4 を同梱し、4 種の Addon を **1 回の再起動**で有効化 |
| **平文シークレット漏洩** | `.env` や `.mcp.json` コピー時に `sk-...` 等がそのまま残る | 書き込み前に自動で `${KEYSEAM_REF:...}` へ置換し、平文を一切保存しない |
| **設定破壊への不安** | 上書きした `cordis.patch.yml` やルールを戻しにくい | デフォルト `readOnly: true` で事前プレビュー、SHA-256 スナップショットで**1 コール復元** |
| **重い依存関係の負担** | ブラウザ / LSP / IM 依存を一括導入してしまう | **Thin Core** で重い依存ゼロ、必要な Addon のみオンデマンド追加 |

**8 つの主要ソースハーネスを自動検出**（元のディレクトリは完全読み取り専用で一切変更しません）：
`Claude Code`（`.claude`、`CLAUDE.md`、`.mcp.json`） · `Cursor`（`.cursor`、`.cursorrules`） · `Codex`（`.codex`、`AGENTS.md`） · `Trae`（`.trae`） · `OpenCode`（`.opencode`、`opencode.json`） · `WorkBuddy`（`.workbuddy`） · `OpenClaw`（`.openclaw`） · `Hermes`（`.hermes`）

## 3 ステップですぐ開始

### 1. インストール（デフォルト読み取り専用）

```bash
dsh plugin add dsh-graft-pack
```

初回マウント時は `readOnly: true` が有効で、`graft_pack_probe` と `graft_pack_plan` のみ登録されます。ディスクへの書き込みは一切発生しません。

### 2. 最初のプロンプトを試す（読み取りスキャン＋差分プレビュー）

DSH にそのまま入力してください：

> `graft_pack_probe` でローカルと現在のプロジェクトにある Cursor / Claude Code / Codex / Trae の設定をスキャンし、`graft_pack_plan` で移行対象ファイル一覧、除去される平文シークレット数、推奨 Addon プリセットをプレビューしてください。

プレビュー出力例（書き込みなし）：

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. 承認・適用とワンコール復元

プレビューを確認後、設定で `readOnly: false` に変更し **`graft_pack_apply`** を実行します（必要に応じて `addons: ["protocol", "workflow"]` を指定）：

1. DSH の統一承認プロンプトが表示されます（`tools/pre-execute` + `ctx.approval`、二重確認なし）。
2. 既存ファイルと `cordis.patch.yml` を `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` にバックアップし、SHA-256 `snapshot-manifest.json` をアトミックに保存します。
3. 平文シークレットを除去してトランザクション書き込みを実行し、途中失敗時は自動で全ロールバックします。
4. DSH を 1 回再起動すると新しくマージされた Addon が有効になります。

元に戻す場合は **`graft_pack_rollback`**（`snapshotId` を指定、省略時は最新スナップショット）を呼ぶだけで、上書きファイルをバイト単位で復元し新規作成ファイルを削除します。

## 主な機能とツール一覧

### 同梱 Core 4（インストール直後から利用可能・重い依存ゼロ）

| プラグイン | 役割 |
| :--- | :--- |
| `dsh-desk-migrate` | 複数ハーネス資産の検出、競合差分、シークレット除去、バックアップ／復元 |
| `dsh-skill-graft` | 外部 Skill / `.mdc` の静的監査、分割読み込み、SHA-256 スクリプト承認 |
| `dsh-agent-graft` | 外部 Subagent プリセット解析と 3 層隔離 Hooks コンパイル |
| `dsh-permission-rules` | 宣言的 YAML 権限ルール、単調拒否、ローカルネットワークプロキシ |

### オンデマンド Addon プリセット（`cordis.patch.yml` へマージ・1 回再起動）

| プリセット ID | 含まれるプラグイン | 利用シーン |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP、A2A v1.0.1、MCP Apps（`ui://`）、複数 MCP 管理 |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | 定期／Webhook トリガー、制御付きブラウザ自動化、IM リモート承認 |
| `observe` | `dsh-memento`, `dsh-observe` | セッション横断メモリと OTLP / Langfuse / Harbor / SkillsBench 出力 |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | 実 LSP 診断／リファクタリング、OpenAPI / GraphQL デバッグ |

### 登録ツール（DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe` 準拠）

| ツール名 | デフォルト状態（`readOnly: true`） | 用途 |
| :--- | :--- | :--- |
| `graft_pack_probe` | 有効（並行安全） | 8 ソース設定をスキャンし `truncated` フラグと推奨 Addon を返却 |
| `graft_pack_plan` | 有効（並行安全） | 書き込みなしの移行計画、シークレット数、`uninstalledPlugins`、`cordis.patch.yml` 差分を生成 |
| `graft_pack_apply` | 非表示（`readOnly: false` + 承認） | アトミックスナップショット作成、シークレット除去、トランザクション適用 |
| `graft_pack_rollback` | 非表示（`readOnly: false` + 承認） | 検証済み `snapshotId` で上書きファイルを復元し新規ファイルを削除 |

> **対象外（Non-goals）**：DSH はエージェントランタイムであり IDE フォークではありません。インライン Tab 補完（Cursor Tab 等）はエディタ側に残し、連携には `dev` または `protocol` プリセットを使用してください。

## 設定

`cordis.patch.yml` で必要に応じて設定を上書きできます：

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

| キー | 型 | デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 全体スイッチ（`false` の場合ツールを一切登録しません） |
| `readOnly` | `boolean` | `true` | `true` の間は `graft_pack_probe` と `graft_pack_plan` のみ登録 |
| `autoDetectSources` | `boolean` | `true` | `sources` 省略時に 8 つのソースパスを自動スキャン |
| `defaultAddons` | `AddonPresetId[]` | `[]` | デフォルトの Addon プリセット（`protocol` / `workflow` / `observe` / `dev`） |
| `skipUninstalledPlugins` | `boolean` | `false` | `true` の場合、ローカルで解決できない Addon 行をスキップ（`uninstalledPlugins` に記録） |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | `true` の場合、承認ダイアログをホストの `tools/pre-execute` へ委譲し二重承認を防止 |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | 自動解決 | 任意のパス上書き（隔離プロファイルやテスト向け） |

## セキュリティ境界

1. **デフォルト読み取り専用（Fail-Closed）**：初期状態は `readOnly: true` のため、明示的に有効化するまで書き込みツールは登録されません。
2. **平文シークレット保存ゼロ**：`.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` や NUL なしテキスト設定を検査し、`.env` / JSON / YAML / TOML 秘密値、全スキーム DSN/URL 認証情報、PEM 秘密鍵、JWT、Slack トークン、`Bearer`/`Basic`、各種 API キー（`sk-...`、`ghp_...`、`AKIA...`）を書き込み前に `${KEYSEAM_REF:...}` へ置換します。
3. **非破壊 `cordis.patch.yml` マージ**：`- insert:` のインデントを自動検出し、行内 `#` コメントや入れ子の `config:` を誤認せず、`id` と `name` の両方で重複排除します。
4. **アトミックスナップショットとパス検証**：対象ファイル書き込み前に `snapshot-manifest.json` をアトミック保存し、`snapshotId` とディレクトリ境界を厳格検証します。
5. **統一承認ゲート**：DSH 0.4.1 `tools/pre-execute` と `ctx.approval` の双方に対応し、時間窓と `hostHandlesPreExecuteApproval` で重複確認を防ぎます。

## FAQ と開発

**インストールやスキャンで元の Cursor / Claude Code / Codex / Trae 設定が書き換わりますか？**
いいえ。ソースディレクトリは完全読み取り専用なので、旧環境と並行利用できます。

**意図しないファイルを移行してしまった場合は？**
`graft_pack_rollback` を実行すれば、SHA-256 マニフェストに基づき移行前の状態へ正確に復元できます。

**ローカル開発と検証**：Node.js `^24.22.3 || >=26.13.1` および pnpm が必要です。

```bash
pnpm install --ignore-scripts
pnpm run check
```

[MIT](LICENSE) ライセンスのもとで公開されています。
