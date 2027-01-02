# DSH Graft Pack (`dsh-graft-pack`)

Single-command migration and onboarding orchestrator for DeepSeek Harness: migrate rules, skills, subagents, hooks, and policies from Cursor, Claude Code, Codex, Trae, OpenCode, WorkBuddy, OpenClaw, and Hermes—read-only by default, zero-plaintext secret stripping, and one-call rollback.

## Trust & Resource Footprint

| Dimension | Specification |
| :--- | :--- |
| Model tool overhead | Default `readOnly: true` exposes only **2 concurrency-safe read-only tools** (`graft_pack_probe`, `graft_pack_plan`) |
| Source directories untouched | Strictly read-only across all 8 external tool configs so old and new workflows coexist safely |
| Zero plaintext secrets | Strips secrets across `.env`, JSON, YAML, TOML, DSNs, PEM keys, JWTs, and API keys into `${KEYSEAM_REF:...}` before writing |
| Atomic snapshots & rollback | Writes a SHA-256 `snapshot-manifest.json` before modifying targets; rolls back automatically on error or via `graft_pack_rollback` |
| Thin Core architecture | Bundles Core 4 lightweight plugins; opt into heavy Addon presets (`protocol`, `workflow`, `observe`, `dev`) with one restart |

![dsh-graft-pack thin core and opt-in addon architecture](docs/assets/dsh-graft-pack-flow-light.svg)

## Why Graft Pack Instead of Manual Migration

- **Auto-detects 8 source tools**: Discovers configs from `Claude Code`, `Cursor`, `Codex`, `Trae`, `OpenCode`, `WorkBuddy`, `OpenClaw`, and `Hermes` without touching source files.
- **Zero-write dry-run planning**: Run `graft_pack_probe` and `graft_pack_plan` while `readOnly: true` to review exact file lists, redacted secret counts, and lossless `cordis.patch.yml` diffs.
- **Core 4 + 4 opt-in Addon presets**: Ships `dsh-desk-migrate`, `dsh-skill-graft`, `dsh-agent-graft`, and `dsh-permission-rules`; merge `protocol`, `workflow`, `observe`, or `dev` presets on demand.

## Quick Install

### Option 1: DSH Official Market (Recommended)

Open **Discover** in DeepSeek Harness, search for `dsh-graft-pack` or `DSH Graft Pack`, click **Install**, and restart the profile when prompted.

### Option 2: CLI

```bash
dsh plugin add dsh-graft-pack
```

## Start with a Read-Only Preview

Ask your agent to scan existing configs with `graft_pack_probe` and preview the migration plan with `graft_pack_plan`:

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

Once verified, set `readOnly: false`, call `graft_pack_apply` through the approval prompt, and use `graft_pack_rollback` anytime to restore the exact SHA-256 snapshot.

## Core Configuration

| Key | Default | Description |
| :--- | :--- | :--- |
| `enabled` | `true` | Master switch; registers no tools when `false` |
| `readOnly` | `true` | Exposes only `graft_pack_probe` and `graft_pack_plan` |
| `autoDetectSources` | `true` | Automatically scans all 8 source tool paths when `sources` is omitted |
| `defaultAddons` | `[]` | Default Addon presets to merge (`protocol`, `workflow`, `observe`, `dev`) |
| `skipUninstalledPlugins` | `false` | Skip uninstalled Addon rows and report them under `uninstalledPlugins` |
| `hostHandlesPreExecuteApproval` | `false` | Defer approval to host `tools/pre-execute` to avoid duplicate prompts |

## Security & Privacy Boundaries

- **Read-only default and untouched source configs**: Ships with `readOnly: true` exposing only `graft_pack_probe` and `graft_pack_plan`; all 8 source tool directories remain strictly read-only.
- **Zero plaintext secret writes**: Strips secrets from `.env`, JSON, YAML, TOML, DSNs, PEM private keys, JWTs, and API keys into `${KEYSEAM_REF:...}` placeholders before writing to disk.
- **Atomic snapshots, unified approval, and rollback**: Writing via `graft_pack_apply` requires `readOnly: false` plus `tools/pre-execute` / `ctx.approval`; a SHA-256 `snapshot-manifest.json` is written atomically before changes, with automatic rollback on failure and one-call restore via `graft_pack_rollback`.
