<div align="center">

# dsh-graft-pack

**Migra tus reglas, skills y permisos de Cursor, Claude Code, Codex y Trae a DeepSeek Harness (DSH 0.4.1+) con un solo comando — eliminando secretos en texto plano y con reversión en una llamada.**

Versión actual `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> Compatibilidad: DSH `>=0.4.0-alpha.1 <0.5.0-0` (alineado con el modo PTC predeterminado `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · `MIT` · Solo lectura por defecto, cero secretos en texto plano
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="Arquitectura Thin Core + Addons bajo demanda de dsh-graft-pack" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## ¿Por qué `dsh-graft-pack`?

Cambiar de entorno de agente rara vez cuesta por los comandos nuevos, sino por la **configuración acumulada**: reglas de proyecto, skills personalizados, subagentes, hooks, reglas de permisos y MCP. Copiar a mano suele provocar archivos olvidados, filtración de claves o sobrescritura de `cordis.patch.yml`.

| Problema | Migración manual / uno por uno | Con `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Descubrimiento y cableado** | Buscar, instalar y configurar 10+ plugins a mano | **1 instalación** incluye Core 4; elige entre 4 presets Addon y activa con **1 reinicio** |
| **Fugas de secretos en texto plano** | Copiar `.env` / `.mcp.json` arrastra claves `sk-...` y `ghp_...` | Reemplaza secretos por `${KEYSEAM_REF:...}` antes de tocar el disco |
| **Miedo a romper configuraciones** | Difícil deshacer un `cordis.patch.yml` sobrescrito | Inicia en `readOnly: true` para previsualizar diffs; instantáneas SHA-256 para **reversión en 1 llamada** |
| **Dependencias pesadas** | Instalar todo arrastra navegador / LSP / IM | **Thin Core** sin dependencias pesadas; navegador / LSP / IM / observabilidad bajo demanda |

**Detecta automáticamente 8 herramientas de origen** (los directorios originales son estrictamente de solo lectura):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Inicio rápido (3 pasos)

### 1. Instalar (solo lectura por defecto)

```bash
dsh plugin add dsh-graft-pack
```

Al montarse por primera vez, `readOnly: true` está activo por defecto. Solo se registran `graft_pack_probe` y `graft_pack_plan`; no se escribe ningún archivo en disco.

### 2. Prueba tu primer prompt (escaneo + vista previa)

Envía esto directamente a DSH:

> Ejecuta `graft_pack_probe` para escanear mis configuraciones locales y del proyecto de Cursor / Claude Code / Codex / Trae, y luego ejecuta `graft_pack_plan` para previsualizar el mapeo de archivos, cuántos secretos en texto plano se limpiarán y qué presets Addon recomiendas.

Salida típica de vista previa (sin escribir en disco):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Aprobar, aplicar y revertir en una llamada

Cuando la vista previa sea correcta, cambia `readOnly: false` en la configuración y llama a **`graft_pack_apply`** (opcionalmente con `addons: ["protocol", "workflow"]`):

1. DSH muestra una única confirmación unificada (`tools/pre-execute` + `ctx.approval`, sin doble aviso).
2. Los archivos existentes y `cordis.patch.yml` se respaldan en `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` con un `snapshot-manifest.json` SHA-256 escrito atómicamente.
3. Los secretos en texto plano se eliminan y los archivos se escriben transaccionalmente; ante cualquier fallo se revierte todo automáticamente.
4. Reinicia DSH una vez para activar los plugins Addon recién fusionados.

¿Necesitas deshacerlo? Llama a **`graft_pack_rollback`** (pasa `snapshotId`, u omítelo para revertir la última instantánea) para restaurar los archivos sobrescritos byte a byte y borrar los recién creados.

## Capacidades principales y herramientas

### Core 4 incluidos (sin dependencias pesadas)

| Plugin | Función |
| :--- | :--- |
| `dsh-desk-migrate` | Descubrimiento multi-origen, diffs de conflictos, limpieza de secretos y respaldo/reversión |
| `dsh-skill-graft` | Auditoría estática de Skills / `.mdc`, fragmentación y aprobación de scripts SHA-256 |
| `dsh-agent-graft` | Análisis de presets de Subagents y compilación de Hooks aislados en 3 niveles |
| `dsh-permission-rules` | Reglas declarativas de permisos en YAML, denegación monótona y proxy de red local |

### 4 presets Addon bajo demanda (fusionados en `cordis.patch.yml`, 1 reinicio)

| ID de preset | Plugins incluidos | Cuándo activarlo |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`) o gestión multi-MCP |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Disparadores programados/Webhook, navegador controlado o aprobaciones por IM |
| `observe` | `dsh-memento`, `dsh-observe` | Memoria persistente entre sesiones y exportación OTLP / Langfuse / Harbor / SkillsBench |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Diagnósticos/refactorización LSP reales y pruebas OpenAPI / GraphQL |

### Herramientas registradas (alineadas con DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Herramienta | Estado por defecto (`readOnly: true`) | Propósito |
| :--- | :--- | :--- |
| `graft_pack_probe` | Activa (segura para concurrencia) | Escanea los 8 orígenes, devuelve `truncated` y recomienda presets Addon |
| `graft_pack_plan` | Activa (segura para concurrencia) | Genera plan en seco, conteo de secretos, `uninstalledPlugins` y vista previa de `cordis.patch.yml` |
| `graft_pack_apply` | Oculta (`readOnly: false` + aprobación) | Respaldo atómico, limpieza de secretos, escritura transaccional y fusión de Addons |
| `graft_pack_rollback` | Oculta (`readOnly: false` + aprobación) | Valida `snapshotId`, restaura archivos sobrescritos y elimina los nuevos |

> **Alcance honesto (Non-goals)**: DSH es un runtime de agentes, no un fork de IDE. El autocompletado inline con Tab (como Cursor Tab) permanece en tu editor; activa `dev` o `protocol` para conectar tu flujo de edición.

## Configuración

Sobrescribe opciones en `cordis.patch.yml` según necesites:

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

| Clave | Tipo | Por defecto | Descripción |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Interruptor principal; si es `false`, no registra herramientas |
| `readOnly` | `boolean` | `true` | Si es `true`, solo registra `graft_pack_probe` y `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Escanea automáticamente las 8 rutas de origen cuando se omite `sources` |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Presets Addon por defecto (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | Si es `true`, omite filas Addon no resolubles localmente (`uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | Si es `true`, delega la aprobación al `tools/pre-execute` del host para evitar doble aviso |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Automático | Rutas opcionales (útil para perfiles aislados o pruebas) |

## Límites de seguridad

1. **Solo lectura por defecto (Fail-Closed)**: `readOnly: true` impide registrar herramientas de escritura hasta habilitarlo explícitamente.
2. **Cero secretos en texto plano**: Analiza `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` y textos sin NUL; reemplaza pares `.env`/JSON/YAML/TOML, userinfo de DSN/URL, claves PEM, JWT, tokens de Slack, `Bearer`/`Basic` y claves API (`sk-...`, `ghp_...`, `AKIA...`) por `${KEYSEAM_REF:...}`.
3. **Fusión sin pérdidas de `cordis.patch.yml`**: Detecta la indentación de `- insert:`, ignora comentarios `#` y claves anidadas bajo `config:`, deduplica por `id` y `name` y valida resolución de paquetes.
4. **Instantáneas atómicas y contención de rutas**: Escribe `snapshot-manifest.json` atómicamente antes de escribir archivos destino y valida `snapshotId` contra traversal de rutas.
5. **Puerta de aprobación unificada**: Compatible con DSH 0.4.1 `tools/pre-execute` y `ctx.approval`, evitando confirmaciones duplicadas.

## FAQ y desarrollo

**¿Instalar o escanear modifica mis configuraciones originales de Cursor / Claude Code / Codex / Trae?**
No. Los directorios de origen son estrictamente de solo lectura.

**¿Qué hago si migré archivos por error?**
Llama a `graft_pack_rollback` para restaurar el directorio destino al estado exacto anterior mediante el manifiesto SHA-256.

**Desarrollo y verificación**: Requiere Node.js `^24.22.3 || >=26.13.1` y pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Publicado bajo licencia [MIT](LICENSE).
