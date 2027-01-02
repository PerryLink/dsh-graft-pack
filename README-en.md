<div align="center">

# dsh-graft-pack

**Migrate your Cursor, Claude Code, Codex, and Trae rules, skills, and permissions into DeepSeek Harness (DSH 0.4.1+) in one command — with automatic secret stripping and one-call rollback.**

Current version `v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> Compatibility: DSH `>=0.4.0-alpha.1 <0.5.0-0` (aligned with `0.4.1-alpha.1` default PTC mode) · Node `^24.22.3 || >=26.13.1` · `MIT` · Read-only default, zero plaintext secret writes
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack Thin Core + On-Demand Addon Architecture" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## Why `dsh-graft-pack`?

Switching to a new agent harness is rarely hard because of new commands — it is hard because of **accumulated setup gravity**: project rules, custom skills, subagents, hooks, permission rules, and MCP configs. Manual copying risks missing files, leaking plaintext keys, or overwriting `cordis.patch.yml`.

| Pain Point | Manual Migration / Installing One by One | With `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Plugin discovery & wiring** | Find, install, and hand-edit 10+ plugins | **1 install** bundles Core 4; pick from 4 Addon presets and activate in **1 restart** |
| **Plaintext secret leaks** | Copying `.env` / `.mcp.json` drags `sk-...` and `ghp_...` into the new dir | Strips secrets to `${KEYSEAM_REF:...}` placeholders before anything touches disk |
| **Fear of breaking configs** | Hard to undo overwritten `cordis.patch.yml` or rule files | Starts `readOnly: true` for dry-run diffs; writes SHA-256 snapshots for **1-call rollback** |
| **Heavy runtime bloat** | Pulling browser / LSP / IM deps upfront | **Thin Core** with zero heavy deps; browser / LSP / IM / observability stay opt-in |

**Auto-detects 8 source harnesses** (source directories are strictly read-only and never modified):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Quick Start (3 Steps)

### 1. Install (Read-Only by Default)

```bash
dsh plugin add dsh-graft-pack
```

On first mount, `readOnly: true` is active by default. Only `graft_pack_probe` and `graft_pack_plan` are registered; zero files can be written.

### 2. Try Your First Prompt (Read-Only Probe + Diff Preview)

Send this directly to DSH:

> Run `graft_pack_probe` to scan my local and project Cursor / Claude Code / Codex / Trae configs, then run `graft_pack_plan` to preview the file mapping, how many plaintext secrets will be stripped, and which Addon presets are recommended.

Sample read-only preview output (zero disk writes):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Approve, Apply & One-Call Rollback

Once the preview looks good, set `readOnly: false` in config and call **`graft_pack_apply`** (optionally with `addons: ["protocol", "workflow"]`):

1. DSH prompts once via unified approval (`tools/pre-execute` + `ctx.approval`, without double-prompting).
2. Existing target files and `cordis.patch.yml` are backed up into `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` with an atomically written SHA-256 `snapshot-manifest.json`.
3. Plaintext secrets are stripped and files are written transactionally; any mid-flight failure rolls back automatically.
4. Restart DSH once to activate newly merged Addon plugins.

Need to undo? Call **`graft_pack_rollback`** (pass `snapshotId`, or omit to roll back the latest snapshot) to restore overwritten files byte-for-byte and remove newly created files.

## Core Capabilities & Tools

### Bundled Core 4 (Included on Install, Zero Heavy Deps)

| Plugin | Role |
| :--- | :--- |
| `dsh-desk-migrate` | Multi-harness asset discovery, conflict diffing, secret stripping, and backup/rollback |
| `dsh-skill-graft` | External Skill / `.mdc` security audit, anti-truncation chunking, and SHA-256 script approval |
| `dsh-agent-graft` | External Subagent preset parsing and 3-tier isolated Hooks compilation |
| `dsh-permission-rules` | Declarative YAML permission rule chains, monotonic deny, and local network proxy |

### 4 On-Demand Addon Presets (Merged into `cordis.patch.yml`, 1 Restart)

| Preset ID | Included Plugins | When to Enable |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`), or multi-MCP management |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Scheduled/Webhook triggers, guarded browser automation, or IM remote approvals |
| `observe` | `dsh-memento`, `dsh-observe` | Persistent cross-session memory and OTLP / Langfuse / Harbor / SkillsBench exports |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Real LSP diagnostics/refactoring and OpenAPI / GraphQL API testing |

### Registered Tools (Aligned with DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Tool | Default State (`readOnly: true`) | Purpose |
| :--- | :--- | :--- |
| `graft_pack_probe` | Enabled (concurrency-safe) | Scans all 8 source harnesses, returns `truncated` flag, and recommends Addon presets |
| `graft_pack_plan` | Enabled (concurrency-safe) | Generates dry-run migration plan, secret count, `uninstalledPlugins`, and `cordis.patch.yml` preview |
| `graft_pack_apply` | Hidden (`readOnly: false` + approval) | Atomic snapshot backup, secret stripping, transactional file writes, and Addon merge |
| `graft_pack_rollback` | Hidden (`readOnly: false` + approval) | Validates `snapshotId`, restores overwritten files byte-for-byte, and removes newly added files |

> **Honest Scope (Non-goals)**: DSH is an agent runtime, not an IDE fork. Inline editor tab-autocomplete (such as Cursor Tab) stays in your editor; enable the `dev` or `protocol` preset to bridge editor workflows.

## Configuration

Override options in `cordis.patch.yml` as needed:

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

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Master switch; when `false`, no tools are registered |
| `readOnly` | `boolean` | `true` | When `true`, only registers `graft_pack_probe` and `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Auto-scans all 8 supported harness paths when `sources` is omitted |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Default Addon presets (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | When `true`, skips Addon rows that cannot be resolved locally (reported in `uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | When `true`, defers prompting to host `tools/pre-execute` so `ctx.approval` does not double-prompt |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Auto-resolved | Optional path overrides (useful for isolated profiles or automated tests) |

## Security Boundaries

1. **Fail-Closed by Default**: Ships with `readOnly: true`; write tools are not registered until explicitly enabled.
2. **Zero-Plaintext Secret Stripping**: Scans `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` and NUL-free text configs; strips `.env` / JSON / YAML / TOML secret KVs, all-scheme DSN/URL userinfo, PEM private keys, JWTs, Slack tokens, `Bearer`/`Basic` auth, and provider API keys (`sk-...`, `ghp_...`, `AKIA...`) into `${KEYSEAM_REF:...}` before writing.
3. **Lossless `cordis.patch.yml` Merging**: Auto-detects `- insert:` indentation, ignores inline `#` comments and nested `config:` keys, deduplicates by both `id` and `name`, and checks package resolvability.
4. **Atomic Snapshots & Path Containment**: Writes `snapshot-manifest.json` atomically before committing target files; strictly validates `snapshotId` and directory boundaries; cleans up empty snapshots on rollback.
5. **Unified Approval Gate**: Supports both DSH 0.4.1 `tools/pre-execute` and `ctx.approval`, using a time window and `hostHandlesPreExecuteApproval` to prevent duplicate prompts.

## FAQ & Development

**Will installing or scanning modify my existing Cursor / Claude Code / Codex / Trae configs?**
No. Source directories are strictly read-only, so you can transition side-by-side.

**What if I migrate files I didn't intend to?**
Call `graft_pack_rollback` to restore the target directory to its exact pre-migration state via the SHA-256 snapshot manifest.

**Development & Verification**: Requires Node.js `^24.22.3 || >=26.13.1` and pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Licensed under [MIT](LICENSE).
