<div align="center">

# dsh-graft-pack

**Migre suas regras, skills e permissões do Cursor, Claude Code, Codex e Trae para o DeepSeek Harness (DSH 0.4.1+) em um comando — com remoção automática de segredos e reversão em uma chamada.**

Versão atual `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> Compatibilidade: DSH `>=0.4.0-alpha.1 <0.5.0-0` (alinhado ao modo PTC padrão `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · `MIT` · Somente leitura por padrão, zero segredos em texto plano
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="Arquitetura Thin Core + Addons sob demanda do dsh-graft-pack" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## Por que `dsh-graft-pack`?

Migrar para um novo harness de agente raramente é difícil por causa dos comandos — o obstáculo real é a **configuração acumulada**: regras de projeto, skills, subagentes, hooks, permissões e MCP. Copiar manualmente traz risco de esquecer arquivos, vazar chaves em texto plano ou sobrescrever `cordis.patch.yml`.

| Desafio | Migração manual / um por um | Com `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Descoberta e montagem** | Buscar, instalar e configurar 10+ plugins à mão | **1 instalação** traz Core 4; escolha entre 4 presets Addon e ative em **1 reinício** |
| **Vazamento de segredos** | Copiar `.env` / `.mcp.json` leva chaves `sk-...` e `ghp_...` | Substitui segredos por `${KEYSEAM_REF:...}` antes de gravar em disco |
| **Medo de quebrar configs** | Difícil desfazer um `cordis.patch.yml` sobrescrito | Começa em `readOnly: true` para prévia; snapshots SHA-256 com **reversão em 1 chamada** |
| **Dependências pesadas** | Instalar tudo puxa navegador / LSP / IM | **Thin Core** sem dependências pesadas; Addons ativados apenas sob demanda |

**Detecta automaticamente 8 ferramentas de origem** (diretórios de origem permanecem estritamente somente leitura):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Início rápido (3 passos)

### 1. Instalar (somente leitura por padrão)

```bash
dsh plugin add dsh-graft-pack
```

Na primeira montagem, `readOnly: true` fica ativo por padrão. Apenas `graft_pack_probe` e `graft_pack_plan` são registradas; nenhum arquivo é gravado em disco.

### 2. Teste seu primeiro prompt (varredura + prévia de diff)

Envie diretamente ao DSH:

> Execute `graft_pack_probe` para escanear minhas configurações locais e do projeto do Cursor / Claude Code / Codex / Trae, e depois execute `graft_pack_plan` para visualizar o mapeamento de arquivos, quantos segredos em texto plano serão removidos e quais presets Addon são recomendados.

Exemplo de saída somente leitura (sem gravar em disco):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Aprovar, aplicar e reverter em uma chamada

Quando a prévia estiver correta, defina `readOnly: false` na configuração e chame **`graft_pack_apply`** (opcionalmente com `addons: ["protocol", "workflow"]`):

1. O DSH solicita aprovação unificada uma única vez (`tools/pre-execute` + `ctx.approval`, sem confirmação duplicada).
2. Arquivos existentes e `cordis.patch.yml` recebem backup em `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` com `snapshot-manifest.json` SHA-256 gravado atomicamente.
3. Segredos em texto plano são removidos e a escrita ocorre de forma transacional; qualquer falha reverte tudo automaticamente.
4. Reinicie o DSH uma vez para ativar os plugins Addon mesclados.

Precisa desfazer? Chame **`graft_pack_rollback`** (informe `snapshotId` ou omita para reverter o snapshot mais recente) para restaurar arquivos sobrescritos byte a byte e remover os recém-criados.

## Recursos principais e ferramentas

### Core 4 incluídos (zero dependências pesadas)

| Plugin | Função |
| :--- | :--- |
| `dsh-desk-migrate` | Descoberta multi-origem, diff de conflitos, remoção de segredos e backup/reversão |
| `dsh-skill-graft` | Auditoria estática de Skills / `.mdc`, fragmentação e aprovação SHA-256 de scripts |
| `dsh-agent-graft` | Análise de presets de Subagents e compilação de Hooks isolados em 3 níveis |
| `dsh-permission-rules` | Regras declarativas de permissão em YAML, negação monotônica e proxy de rede local |

### 4 presets Addon sob demanda (mesclados em `cordis.patch.yml`, 1 reinício)

| ID do preset | Plugins incluídos | Quando ativar |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`) ou gestão multi-MCP |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Gatilhos agendados/Webhook, automação segura de navegador ou aprovação via IM |
| `observe` | `dsh-memento`, `dsh-observe` | Memória persistente entre sessões e exportação OTLP / Langfuse / Harbor / SkillsBench |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Diagnósticos/refatoração LSP reais e testes OpenAPI / GraphQL |

### Ferramentas registradas (alinhadas ao DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Ferramenta | Estado padrão (`readOnly: true`) | Finalidade |
| :--- | :--- | :--- |
| `graft_pack_probe` | Ativa (segura para concorrência) | Escaneia os 8 origens, retorna `truncated` e recomenda presets Addon |
| `graft_pack_plan` | Ativa (segura para concorrência) | Gera plano dry-run, contagem de segredos, `uninstalledPlugins` e prévia de `cordis.patch.yml` |
| `graft_pack_apply` | Oculta (`readOnly: false` + aprovação) | Backup atômico, remoção de segredos, escrita transacional e mesclagem de Addons |
| `graft_pack_rollback` | Oculta (`readOnly: false` + aprovação) | Valida `snapshotId`, restaura arquivos sobrescritos e remove os novos |

> **Escopo honesto (Non-goals)**: O DSH é um runtime de agentes, não um fork de IDE. O autocompletar inline com Tab (como Cursor Tab) continua no seu editor; ative `dev` ou `protocol` para integrar seu fluxo de edição.

## Configuração

Personalize opções em `cordis.patch.yml` conforme necessário:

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

| Chave | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Chave geral; se `false`, nenhuma ferramenta é registrada |
| `readOnly` | `boolean` | `true` | Se `true`, registra apenas `graft_pack_probe` e `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Escaneia automaticamente os 8 caminhos de origem quando `sources` é omitido |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Presets Addon padrão (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | Se `true`, ignora linhas Addon não resolvíveis localmente (`uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | Se `true`, delega a aprovação ao `tools/pre-execute` do host evitando duplo prompt |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Automático | Substituições opcionais de caminho (útil para perfis isolados ou testes) |

## Limites de segurança

1. **Somente leitura por padrão (Fail-Closed)**: `readOnly: true` evita registrar ferramentas de escrita até ativação explícita.
2. **Zero segredos em texto plano**: Escaneia `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` e textos sem NUL; substitui pares `.env`/JSON/YAML/TOML, userinfo de DSN/URL, chaves PEM, JWT, tokens Slack, `Bearer`/`Basic` e chaves API (`sk-...`, `ghp_...`, `AKIA...`) por `${KEYSEAM_REF:...}`.
3. **Mesclagem sem perdas de `cordis.patch.yml`**: Detecta indentação de `- insert:`, ignora comentários `#` e chaves aninhadas em `config:`, remove duplicatas por `id` e `name` e valida resolução de pacotes.
4. **Snapshots atômicos e contenção de caminho**: Grava `snapshot-manifest.json` atomicamente antes dos arquivos destino e valida `snapshotId` contra traversal.
5. **Portão de aprovação unificado**: Compatível com DSH 0.4.1 `tools/pre-execute` e `ctx.approval`, impedindo confirmações duplicadas.

## FAQ e desenvolvimento

**Instalar ou escanear altera minhas configurações originais do Cursor / Claude Code / Codex / Trae?**
Não. Os diretórios de origem são estritamente somente leitura.

**E se eu migrar arquivos por engano?**
Chame `graft_pack_rollback` para restaurar o diretório destino ao estado exato anterior via manifesto SHA-256.

**Desenvolvimento e verificação**: Requer Node.js `^24.22.3 || >=26.13.1` e pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Licenciado sob [MIT](LICENSE).
