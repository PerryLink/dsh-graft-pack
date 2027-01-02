<div align="center">

# dsh-graft-pack

**Перенесите правила, skills и права из Cursor, Claude Code, Codex и Trae в DeepSeek Harness (DSH 0.4.1+) одной командой — с автоматической очисткой секретов и откатом в один вызов.**

Текущая версия `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · **Русский**

</div>

<!-- automd:compat -->
> Совместимость: DSH `>=0.4.0-alpha.1 <0.5.0-0` (выровнено под PTC по умолчанию в `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · `MIT` · Только чтение по умолчанию, без записи секретов в открытом виде
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="Архитектура Thin Core + Addons по требованию dsh-graft-pack" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## Зачем нужен `dsh-graft-pack`?

Переход на новый агентский рантайм сложен не новыми командами, а **накопленной конфигурацией**: правилами проекта, кастомными skills, субагентами, hooks, политиками доступа и MCP. Ручной перенос грозит потерей файлов, утечкой ключей в открытом виде и перезаписью `cordis.patch.yml`.

| Проблема | Ручной перенос / установка по одному | С `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Поиск и сборка плагинов** | Искать, ставить и настраивать 10+ плагинов вручную | **1 установка** включает Core 4; 4 пресета Addon активируются за **1 перезапуск** |
| **Утечка секретов в открытом виде** | Копирование `.env` / `.mcp.json` переносит ключи `sk-...`, `ghp_...` | Автоматически заменяет секреты на `${KEYSEAM_REF:...}` до записи на диск |
| **Риск сломать конфиги** | Сложно откатить перезаписанный `cordis.patch.yml` | По умолчанию `readOnly: true` для предпросмотра; SHA-256 снимки для **отката в 1 вызов** |
| **Тяжёлые зависимости** | Полная установка тянет браузер / LSP / IM | **Thin Core** без тяжёлых зависимостей; Addon-пресеты подключаются по запросу |

**Автоматически распознаёт 8 источников** (исходные каталоги строго только для чтения):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Быстрый старт (3 шага)

### 1. Установка (по умолчанию только чтение)

```bash
dsh plugin add dsh-graft-pack
```

При первом запуске активно `readOnly: true`. Регистрируются только `graft_pack_probe` и `graft_pack_plan`; запись на диск невозможна.

### 2. Первый запрос (сканирование + предпросмотр diff)

Отправьте это напрямую в DSH:

> Запусти `graft_pack_probe`, чтобы просканировать локальные и проектные настройки Cursor / Claude Code / Codex / Trae, затем выполни `graft_pack_plan` и покажи список файлов, сколько секретов будет очищено и какие Addon-пресеты рекомендуются.

Пример вывода предпросмотра (без записи на диск):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Подтверждение, применение и откат в один вызов

Убедившись в корректности плана, установите `readOnly: false` в конфигурации и вызовите **`graft_pack_apply`** (опционально с `addons: ["protocol", "workflow"]`):

1. DSH запросит единое подтверждение (`tools/pre-execute` + `ctx.approval`, без двойного окна).
2. Существующие файлы и `cordis.patch.yml` сохраняются в `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` с атомарной записью SHA-256 `snapshot-manifest.json`.
3. Секреты в открытом виде удаляются, файлы записываются транзакционно; при ошибке выполняется полный автооткат.
4. Перезапустите DSH один раз для активации подключённых Addon-плагинов.

Нужно отменить? Вызовите **`graft_pack_rollback`** (укажите `snapshotId` или оставьте пустым для последнего снимка), чтобы побайтово восстановить перезаписанные файлы и удалить новые.

## Основные возможности и инструменты

### Встроенные Core 4 (без тяжёлых зависимостей)

| Плагин | Назначение |
| :--- | :--- |
| `dsh-desk-migrate` | Поиск активов, анализ конфликтов, очистка секретов и бэкап/откат |
| `dsh-skill-graft` | Статический аудит Skills / `.mdc`, разбиение и SHA-256 одобрение скриптов |
| `dsh-agent-graft` | Парсинг пресетов Subagent и 3-уровневая изоляция Hooks |
| `dsh-permission-rules` | Декларативные YAML-правила доступа, монотонный запрет и локальный прокси |

### 4 Addon-пресета по требованию (слияние в `cordis.patch.yml`, 1 перезапуск)

| ID пресета | Включённые плагины | Когда включать |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`) или управление несколькими MCP |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Расписание/Webhook-триггеры, контролируемый браузер или IM-одобрения |
| `observe` | `dsh-memento`, `dsh-observe` | Межсессионная память и экспорт OTLP / Langfuse / Harbor / SkillsBench |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Реальная LSP-диагностика/рефакторинг и тестирование OpenAPI / GraphQL |

### Зарегистрированные инструменты (DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Инструмент | Состояние по умолчанию (`readOnly: true`) | Назначение |
| :--- | :--- | :--- |
| `graft_pack_probe` | Активен (потокобезопасен) | Сканирует 8 источников, возвращает флаг `truncated` и рекомендует Addon-пресеты |
| `graft_pack_plan` | Активен (потокобезопасен) | Строит dry-run план, подсчёт секретов, `uninstalledPlugins` и превью `cordis.patch.yml` |
| `graft_pack_apply` | Скрыт (`readOnly: false` + одобрение) | Атомарный снимок, очистка секретов, транзакционная запись и слияние Addon |
| `graft_pack_rollback` | Скрыт (`readOnly: false` + одобрение) | Проверяет `snapshotId`, восстанавливает перезаписанные и удаляет новые файлы |

> **Честные границы (Non-goals)**: DSH — это рантайм агентов, а не форк IDE. Встроенное Tab-автодополнение (как Cursor Tab) остаётся в вашем редакторе; для интеграции используйте пресеты `dev` или `protocol`.

## Конфигурация

Переопределите нужные параметры в `cordis.patch.yml`:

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

| Ключ | Тип | По умолчанию | Описание |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Общий переключатель; при `false` инструменты не регистрируются |
| `readOnly` | `boolean` | `true` | При `true` регистрируются только `graft_pack_probe` и `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Автосканирование всех 8 путей источников, если `sources` не указан |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Addon-пресеты по умолчанию (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | При `true` пропускает неразрешимые локально строки Addon (`uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | При `true` передаёт подтверждение хосту `tools/pre-execute`, исключая дубли |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Автоматически | Необязательные переопределения путей (для изолированных профилей и тестов) |

## Границы безопасности

1. **Только чтение по умолчанию (Fail-Closed)**: `readOnly: true` не регистрирует инструменты записи до явного включения.
2. **Ноль секретов в открытом виде**: Проверяет `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` и текстовые конфиги без NUL; заменяет `.env`/JSON/YAML/TOML секреты, DSN/URL userinfo, ключи PEM, JWT, токены Slack, `Bearer`/`Basic` и API-ключи (`sk-...`, `ghp_...`, `AKIA...`) на `${KEYSEAM_REF:...}`.
3. **Слияние `cordis.patch.yml` без потерь**: Определяет отступ `- insert:`, игнорирует `#`-комментарии и вложенные ключи `config:`, дедуплицирует по `id` и `name` и проверяет доступность пакетов.
4. **Атомарные снимки и защита путей**: Атомарно записывает `snapshot-manifest.json` до целевых файлов и строго проверяет `snapshotId` от path traversal.
5. **Единый шлюз подтверждения**: Совместим с DSH 0.4.1 `tools/pre-execute` и `ctx.approval` без повторных запросов.

## FAQ и разработка

**Изменяют ли установка или сканирование исходные конфиги Cursor / Claude Code / Codex / Trae?**
Нет. Исходные каталоги используются строго только для чтения.

**Что делать, если перенеслись лишние файлы?**
Вызовите `graft_pack_rollback` — каталог вернётся в точное состояние до миграции по SHA-256 манифесту.

**Разработка и проверка**: Требуются Node.js `^24.22.3 || >=26.13.1` и pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Распространяется под лицензией [MIT](LICENSE).
