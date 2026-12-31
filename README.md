# `dsh-graft-pack`

**Bring your entire AI coding setup to DeepSeek Harness (DSH 0.4.1+) in one install and one restart.**

Switching from **Claude Code**, **Cursor**, **Codex**, or **Trae** shouldn't mean rewriting your rules, skills, subagents, hooks, permissions, and MCP configs from scratch. `dsh-graft-pack` is the single-entrypoint onboarding meta-plugin for DSH: it bundles the Core 4 migration & grafting plugins, inspects your existing harness read-only first, strips every plaintext secret before anything touches disk, merges your `cordis.patch.yml` losslessly, and gives you one-command transactional rollback.

---

## Why `dsh-graft-pack`?

Most teams don't stay on an old agent harness because of one killer feature—they stay because of **accumulated setup gravity** (rules, custom skills, subagents, hooks, MCP servers, routines).

Instead of asking you to discover, install, and wire 13 separate plugins by hand—or forcing a bloated 13-in-1 monolith with heavy Chromium/LSP/IM dependencies—`dsh-graft-pack` uses a **Thin Core + On-Demand Addon** architecture:

- **1 install** gets you the complete migration & grafting core (`Core 4`), with zero heavy runtime dependencies.
- **Read-only by default** (`readOnly: true`): probe and preview the exact diff before a single file is written.
- **1 restart** activates optional Addon tiers (`protocol`, `workflow`, `observe`, `dev`) by merging them into your existing `cordis.patch.yml` without touching any plugin rows you already configured.

---

## Supported Source Harnesses

`graft_pack_probe` automatically detects user-level (`$HOME`) and project-level configurations from:

| Source Harness | Detected Paths |
| :--- | :--- |
| **Claude Code** | `~/.claude`, `./.claude`, `./CLAUDE.md`, `./.mcp.json` |
| **Cursor** | `~/.cursor`, `./.cursor`, `./.cursorrules` |
| **Codex** | `~/.codex`, `./.codex`, `./AGENTS.md` |
| **Trae** | `~/.trae`, `./.trae` |
| **OpenCode** | `~/.opencode`, `./.opencode`, `./opencode.json` |
| **WorkBuddy** | `~/.workbuddy`, `./.workbuddy` |
| **OpenClaw** | `~/.openclaw`, `./.openclaw` |
| **Hermes** | `~/.hermes`, `./.hermes` |

---

## Honest Scope: What Moves Over vs. What Doesn't

| Category | Handled by `dsh-graft-pack` | Notes |
| :--- | :--- | :--- |
| **Rules & Instructions** | Yes (`CLAUDE.md`, `.cursorrules`, `.cursor/rules`, `AGENTS.md`, `.trae`) | Migrated with secret stripping and backup snapshots |
| **Skills & Subagents** | Yes (`dsh-skill-graft`, `dsh-agent-graft`) | Bundled in Core 4 |
| **Permissions & Shell Hooks** | Yes (`dsh-permission-rules`) | Bundled in Core 4; high-risk shell hooks are isolated |
| **MCP / ACP / A2A Ecosystem** | Opt-in via `protocol` addon | Adds `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` |
| **Routines, Browser, IM** | Opt-in via `workflow` addon | Adds `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` |
| **Memory & Eval Telemetry** | Opt-in via `observe` addon | Adds `dsh-memento`, `dsh-observe` (Harbor / SkillsBench export) |
| **IDE Editor Chrome** | **No** | DSH is an agent harness, not an IDE fork. Inline editor tab-autocomplete (e.g., Cursor Tab) stays in your editor; use the `dev` (`dsh-lsp-actions`, `dsh-api-lab`) or `protocol` (`dsh-acp-a2a`) presets to bridge editor workflows. |

---

## Quick Start (Safe 3-Step Flow)

### 1. Install

```bash
dsh plugin add dsh-graft-pack
```

On first mount, `dsh-graft-pack` starts in **`readOnly: true`** mode. Only `graft_pack_probe` and `graft_pack_plan` are registered; no files can be modified.

### 2. Probe & Plan (Zero Disk Writes)

Ask DSH (or call the tools directly):

- **`graft_pack_probe`**: Scans your home and project directories, lists every detected harness and file, and recommends matching Addon presets (e.g., `protocol` if `.mcp.json` is found, `workflow` if hooks/routines are found).
- **`graft_pack_plan`**: Produces a complete dry-run diff showing:
  - Every source → target file mapping
  - Exact count of plaintext secrets that will be stripped
  - Preview of the merged `cordis.patch.yml` (preserving all pre-existing user plugin rows)

### 3. Approve, Apply & Restart Once

Enable write tools in your profile config (`readOnly: false`), then run **`graft_pack_apply`** (with optional `addons: ["protocol", "workflow"]`):

1. DSH prompts for explicit approval via `tools/pre-execute` (`{ kind: "ask" }`) and `ctx.approval`.
2. Every existing target file (including your current `cordis.patch.yml`) is backed up into `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` with SHA-256 hashes in `snapshot-manifest.json`.
3. Migrated text files are stripped of plaintext secrets and written transactionally. If any write fails mid-flight, **all partial writes are automatically rolled back**.
4. Restart DSH once to activate any newly merged Addon plugins.

Need to undo? Run **`graft_pack_rollback`** (with `snapshotId`, or omit it to roll back the latest snapshot) to restore overwritten files byte-for-byte and remove newly created migration files.

---

## Bundled Core & Addon Presets

### Core 4 (Bundled by Default)

| Plugin | Role |
| :--- | :--- |
| `dsh-desk-migrate` | Multi-harness asset discovery, diff planning, secret stripping, and backup/rollback |
| `dsh-skill-graft` | Cross-harness skill & rule grafting with security audit gates |
| `dsh-agent-graft` | Subagent and agent-profile grafting |
| `dsh-permission-rules` | Declarative permission rules and high-risk hook isolation |

### Optional Addon Presets (Merged On-Demand into `cordis.patch.yml`)

| Preset ID | Included Plugins | When to Enable |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | You use Zed ACP, A2A v1.0.1, MCP Apps (`ui://`), or multiple MCP servers |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | You rely on scheduled routines/webhooks, browser automation, or IM triggers |
| `observe` | `dsh-memento`, `dsh-observe` | You want persistent cross-session memory and OTLP/Langfuse/Harbor/SkillsBench exports |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | You want LSP diagnostics/refactoring tools and OpenAPI/GraphQL testing |

---

## Security & Governance Guarantees

1. **Fail-Closed by Default**: Ships with `readOnly: true` in `cordis.patch.yml`. Write tools (`graft_pack_apply`, `graft_pack_rollback`) are not even registered until you opt in.
2. **Zero-Plaintext Secret Stripping**: Before any migrated text file hits disk, `stripSecretsFromText` replaces `.env` secret values (preserving key names as `KEY=${KEYSEAM_REF:KEY}`), URL userinfo credentials (`https://user:pass@host`), `Authorization: Bearer` / `Basic` tokens, provider API keys (`sk-...`), GitHub PATs (`ghp_...`, `github_pat_...`), and AWS keys (`AKIA...`) with `${KEYSEAM_REF:...}` placeholders.
3. **Lossless `cordis.patch.yml` Merging**: Generates valid DSH 0.4.1 top-level `- insert:` array patches, preserves all existing user plugin rows and comments verbatim, and deduplicates by both `id` and `name` so repeated runs are idempotent.
4. **Transactional Rollback**: Every apply records a SHA-256 `snapshot-manifest.json`. Mid-transaction failures roll back automatically; completed runs can be reversed via `graft_pack_rollback`.
5. **DSH 0.4.1 Approval Contract**: Hooks `tools/pre-execute` with `{ kind: "ask" }` and supports both DSH 0.4.1 string decisions (`"allowed-once"` / `"allowed-always"`) and legacy `{ approved: boolean }` gates.

---

## Configuration

Example `cordis.patch.yml` entry:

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
| `enabled` | `boolean` | `true` | Enable or disable tool registration |
| `readOnly` | `boolean` | `true` | When `true`, only registers `graft_pack_probe` and `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Auto-scan all 8 supported harness paths when `sources` is omitted |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Default addon presets (`protocol`, `workflow`, `observe`, `dev`) |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Auto-resolved | Optional path overrides (useful for isolated profiles and testing) |

---

## Development & Verification

Requires Node.js `^24.22.3 || >=26.13.1` and pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

`pnpm run check` runs TypeScript strict typechecking (`tsc --noEmit`), ESM compilation (`tsc`), and the full `node:test` suite (`test/graft-pack.test.ts`).

## License

MIT
