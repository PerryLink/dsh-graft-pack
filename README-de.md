<div align="center">

# dsh-graft-pack

**Migriere deine Cursor-, Claude-Code-, Codex- und Trae-Regeln, Skills und Berechtigungen mit einem Befehl in DeepSeek Harness (DSH 0.4.1+) — mit automatischer Secret-Bereinigung und Ein-Aufruf-Rollback.**

Aktuelle Version `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> Kompatibilität: DSH `>=0.4.0-alpha.1 <0.5.0-0` (abgestimmt auf `0.4.1-alpha.1` Standard-PTC-Modus) · Node `^24.22.3 || >=26.13.1` · `MIT` · Standardmäßig schreibgeschützt, keine Klartext-Secrets
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack Thin-Core + On-Demand-Addon-Architektur" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## Warum `dsh-graft-pack`?

Der Wechsel auf ein neues Agent-Harness scheitert selten an neuen Befehlen, sondern an **gewachsener Konfiguration**: Projektregeln, eigene Skills, Subagents, Hooks, Berechtigungsregeln und MCP-Setups. Manuelles Kopieren führt schnell zu fehlenden Dateien, Klartext-Schlüsseln oder überschriebener `cordis.patch.yml`.

| Problem | Manuelle Migration / Einzelinstallation | Mit `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Plugin-Suche & Verkabelung** | 10+ Plugins einzeln suchen, installieren und konfigurieren | **1 Installation** bündelt Core 4; 4 Addon-Presets per **1 Neustart** aktivierbar |
| **Klartext-Secret-Leaks** | Kopieren von `.env` / `.mcp.json` schleppt `sk-...` / `ghp_...` mit | Ersetzt Secrets vor dem Schreiben durch `${KEYSEAM_REF:...}` |
| **Angst vor Fehlkonfiguration** | Überschriebene `cordis.patch.yml` schwer rückgängig zu machen | Startet mit `readOnly: true` für Diff-Vorschau; SHA-256-Snapshots für **1-Call-Rollback** |
| **Schwere Abhängigkeiten** | Komplettinstallation zieht Browser / LSP / IM mit | **Thin Core** ohne schwere Abhängigkeiten; Addons nur bei Bedarf |

**Erkennt automatisch 8 Quell-Harnesses** (Quellverzeichnisse bleiben strikt schreibgeschützt):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Schnellstart (3 Schritte)

### 1. Installieren (standardmäßig schreibgeschützt)

```bash
dsh plugin add dsh-graft-pack
```

Beim ersten Start ist `readOnly: true` aktiv. Es werden nur `graft_pack_probe` und `graft_pack_plan` registriert; auf die Festplatte wird nichts geschrieben.

### 2. Ersten Prompt ausprobieren (Scan + Diff-Vorschau)

Sende diesen Prompt direkt an DSH:

> Führe `graft_pack_probe` aus, um meine lokalen und Projekt-Konfigurationen von Cursor / Claude Code / Codex / Trae zu scannen, und zeige mit `graft_pack_plan` die Dateizuordnung, die Anzahl entfernter Klartext-Secrets und empfohlene Addon-Presets.

Typische Vorschau-Ausgabe (ohne Schreibzugriff):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Freigeben, anwenden und per Ein-Aufruf zurückrollen

Wenn die Vorschau passt, setze `readOnly: false` in der Konfiguration und rufe **`graft_pack_apply`** auf (optional mit `addons: ["protocol", "workflow"]`):

1. DSH fragt genau einmal über die vereinheitlichte Freigabe (`tools/pre-execute` + `ctx.approval`, kein doppelter Dialog).
2. Bestehende Zieldateien und `cordis.patch.yml` werden in `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` samt atomar geschriebenem SHA-256 `snapshot-manifest.json` gesichert.
3. Klartext-Secrets werden entfernt und Dateien transaktional geschrieben; bei Fehlern erfolgt ein automatischer Voll-Rollback.
4. DSH einmal neu starten, um neu eingebundene Addon-Plugins zu aktivieren.

Rückgängig machen? Rufe **`graft_pack_rollback`** auf (mit `snapshotId` oder leer für den letzten Snapshot), um überschriebene Dateien bytegenau wiederherzustellen und neu angelegte Dateien zu löschen.

## Kernfunktionen und Tools

### Gebündelte Core 4 (sofort enthalten, ohne schwere Abhängigkeiten)

| Plugin | Aufgabe |
| :--- | :--- |
| `dsh-desk-migrate` | Multi-Harness-Erkennung, Konflikt-Diff, Secret-Bereinigung und Backup/Rollback |
| `dsh-skill-graft` | Statisches Skill-/`.mdc`-Audit, Chunking und SHA-256-Skriptfreigabe |
| `dsh-agent-graft` | Subagent-Preset-Parsing und 3-stufig isolierte Hooks-Kompilierung |
| `dsh-permission-rules` | Deklarative YAML-Berechtigungsregeln, monotones Deny und lokaler Netzwerk-Proxy |

### 4 On-Demand-Addon-Presets (in `cordis.patch.yml` gemergt, 1 Neustart)

| Preset-ID | Enthaltene Plugins | Einsatzbereich |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`) oder Multi-MCP-Verwaltung |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Zeit-/Webhook-Trigger, geschützte Browser-Automation oder IM-Freigaben |
| `observe` | `dsh-memento`, `dsh-observe` | Sitzungsübergreifender Speicher und OTLP-/Langfuse-/Harbor-/SkillsBench-Export |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Echte LSP-Diagnose/Refactoring und OpenAPI-/GraphQL-Tests |

### Registrierte Tools (DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Tool | Standardstatus (`readOnly: true`) | Zweck |
| :--- | :--- | :--- |
| `graft_pack_probe` | Aktiv (nebenläufigkeitssicher) | Scannt alle 8 Quellen, liefert `truncated`-Flag und Addon-Empfehlungen |
| `graft_pack_plan` | Aktiv (nebenläufigkeitssicher) | Erstellt Dry-Run-Plan, Secret-Zähler, `uninstalledPlugins` und `cordis.patch.yml`-Vorschau |
| `graft_pack_apply` | Verborgen (`readOnly: false` + Freigabe) | Atomarer Snapshot, Secret-Bereinigung, transaktionales Schreiben und Addon-Merge |
| `graft_pack_rollback` | Verborgen (`readOnly: false` + Freigabe) | Prüft `snapshotId`, stellt überschriebene Dateien wieder her und löscht neue Dateien |

> **Ehrliche Abgrenzung (Non-goals)**: DSH ist eine Agent-Runtime, kein IDE-Fork. Inline-Tab-Vervollständigung (z. B. Cursor Tab) bleibt in deinem Editor; nutze `dev` oder `protocol` für Editor-Workflows.

## Konfiguration

Optionen in `cordis.patch.yml` nach Bedarf anpassen:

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

| Schlüssel | Typ | Standard | Beschreibung |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Hauptschalter; bei `false` werden keine Tools registriert |
| `readOnly` | `boolean` | `true` | Bei `true` werden nur `graft_pack_probe` und `graft_pack_plan` registriert |
| `autoDetectSources` | `boolean` | `true` | Scannt automatisch alle 8 Quellpfade, wenn `sources` fehlt |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Standard-Addon-Presets (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | Überspringt lokal nicht auflösbare Addon-Zeilen (`uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | Übergibt die Freigabe an Host-`tools/pre-execute`, um doppelte Prompts zu vermeiden |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Automatisch | Optionale Pfad-Überschreibungen (für isolierte Profile oder Tests) |

## Sicherheitsgrenzen

1. **Standardmäßig schreibgeschützt (Fail-Closed)**: `readOnly: true` verhindert die Registrierung von Schreib-Tools ohne ausdrückliche Aktivierung.
2. **Keine Klartext-Secrets auf der Platte**: Prüft `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` und NUL-freie Textdateien; ersetzt `.env`/JSON/YAML/TOML-Secrets, DSN/URL-Userinfo, PEM-Keys, JWTs, Slack-Tokens, `Bearer`/`Basic` und API-Keys (`sk-...`, `ghp_...`, `AKIA...`) durch `${KEYSEAM_REF:...}`.
3. **Verlustfreies `cordis.patch.yml`-Merging**: Erkennt `- insert:`-Einrückung automatisch, ignoriert `#`-Kommentare und verschachtelte `config:`-Keys, dedupliziert nach `id` und `name` und prüft Paket-Auflösbarkeit.
4. **Atomare Snapshots & Pfadschutz**: Schreibt `snapshot-manifest.json` atomar vor Zieldateien und validiert `snapshotId` strikt gegen Path Traversal.
5. **Vereinheitlichtes Freigabe-Gate**: Unterstützt DSH 0.4.1 `tools/pre-execute` sowie `ctx.approval` ohne Doppelbestätigung.

## FAQ und Entwicklung

**Ändern Installation oder Scan meine vorhandenen Cursor-/Claude-Code-/Codex-/Trae-Dateien?**
Nein. Quellverzeichnisse bleiben strikt schreibgeschützt.

**Was, wenn versehentlich unerwünschte Dateien migriert wurden?**
Rufe `graft_pack_rollback` auf, um das Zielverzeichnis anhand des SHA-256-Manifests exakt zurückzusetzen.

**Entwicklung & Prüfung**: Erfordert Node.js `^24.22.3 || >=26.13.1` und pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Veröffentlicht unter der [MIT](LICENSE)-Lizenz.
