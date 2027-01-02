<div align="center">

# dsh-graft-pack

**Migrez vos règles, skills et permissions Cursor, Claude Code, Codex et Trae vers DeepSeek Harness (DSH 0.4.1+) en une commande — suppression automatique des secrets et retour arrière en un appel.**

Version actuelle `v0.1.3` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> Compatibilité : DSH `>=0.4.0-alpha.1 <0.5.0-0` (aligné sur le mode PTC par défaut `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · `MIT` · Lecture seule par défaut, zéro secret en clair
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="Architecture Thin Core + Addons à la demande de dsh-graft-pack" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## Pourquoi `dsh-graft-pack` ?

Changer de runtime d'agent n'est pas difficile à cause des nouvelles commandes, mais à cause de la **configuration accumulée** : règles projet, skills, sous-agents, hooks, règles de permission et MCP. La copie manuelle expose aux oublis, aux fuites de clés en clair et à l'écrasement de `cordis.patch.yml`.

| Problème | Migration manuelle / un par un | Avec `dsh-graft-pack` |
| :--- | :--- | :--- |
| **Découverte et assemblage** | Chercher, installer et éditer 10+ plugins à la main | **1 installation** inclut Core 4 ; activez parmi 4 presets Addon en **1 redémarrage** |
| **Fuites de secrets en clair** | Copier `.env` / `.mcp.json` embarque les clés `sk-...`, `ghp_...` | Remplace les secrets par `${KEYSEAM_REF:...}` avant toute écriture disque |
| **Crainte de casser la config** | Difficile d'annuler un `cordis.patch.yml` écrasé | Démarre en `readOnly: true` pour prévisualiser ; snapshots SHA-256 pour **rollback en 1 appel** |
| **Dépendances lourdes** | Tout installer tire navigateur / LSP / IM | **Thin Core** sans dépendance lourde ; Addons activés uniquement à la demande |

**Détecte automatiquement 8 outils sources** (les dossiers sources restent strictement en lecture seule) :
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## Démarrage rapide (3 étapes)

### 1. Installer (lecture seule par défaut)

```bash
dsh plugin add dsh-graft-pack
```

Au premier montage, `readOnly: true` est actif par défaut. Seules `graft_pack_probe` et `graft_pack_plan` sont enregistrées ; aucun fichier n'est écrit sur le disque.

### 2. Essayez votre premier prompt (analyse + aperçu diff)

Envoyez directement ceci à DSH :

> Exécute `graft_pack_probe` pour scanner mes configurations locales et projet Cursor / Claude Code / Codex / Trae, puis lance `graft_pack_plan` pour prévisualiser la liste des fichiers, le nombre de secrets en clair retirés et les presets Addon recommandés.

Exemple de sortie en lecture seule (aucune écriture disque) :

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. Approuver, appliquer et revenir en arrière en un appel

Une fois l'aperçu validé, passez `readOnly: false` dans la configuration puis appelez **`graft_pack_apply`** (avec en option `addons: ["protocol", "workflow"]`) :

1. DSH affiche une validation unifiée unique (`tools/pre-execute` + `ctx.approval`, sans double demande).
2. Les fichiers existants et `cordis.patch.yml` sont sauvegardés dans `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` avec un `snapshot-manifest.json` SHA-256 écrit atomiquement.
3. Les secrets en clair sont purgés et l'écriture est transactionnelle ; tout échec intermédiaire déclenche un rollback complet.
4. Redémarrez DSH une fois pour activer les plugins Addon fusionnés.

Besoin d'annuler ? Appelez **`graft_pack_rollback`** (passez `snapshotId`, ou omettez-le pour le dernier snapshot) pour restaurer les fichiers écrasés octet par octet et supprimer les fichiers ajoutés.

## Capacités clés et outils

### Core 4 intégrés (zéro dépendance lourde)

| Plugin | Rôle |
| :--- | :--- |
| `dsh-desk-migrate` | Détection multi-sources, analyse de conflits, purge des secrets et sauvegarde/rollback |
| `dsh-skill-graft` | Audit statique des Skills / `.mdc`, découpage anti-troncature et approbation SHA-256 |
| `dsh-agent-graft` | Analyse des presets Subagent et compilation de Hooks isolés à 3 niveaux |
| `dsh-permission-rules` | Règles de permissions YAML déclaratives, refus monotone et proxy réseau local |

### 4 presets Addon à la demande (fusionnés dans `cordis.patch.yml`, 1 redémarrage)

| ID de preset | Plugins inclus | Quand l'activer |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`) ou gestion multi-MCP |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | Déclencheurs planifiés/Webhook, navigateur contrôlé ou validation IM |
| `observe` | `dsh-memento`, `dsh-observe` | Mémoire persistante inter-sessions et export OTLP / Langfuse / Harbor / SkillsBench |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | Diagnostics/refactorisation LSP réels et tests OpenAPI / GraphQL |

### Outils enregistrés (alignés DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe`)

| Outil | État par défaut (`readOnly: true`) | Usage |
| :--- | :--- | :--- |
| `graft_pack_probe` | Actif (sûr en concurrence) | Scanne les 8 sources, retourne `truncated` et recommande des presets Addon |
| `graft_pack_plan` | Actif (sûr en concurrence) | Génère un plan dry-run, le décompte des secrets, `uninstalledPlugins` et l'aperçu `cordis.patch.yml` |
| `graft_pack_apply` | Masqué (`readOnly: false` + approbation) | Snapshot atomique, purge des secrets, écriture transactionnelle et fusion Addon |
| `graft_pack_rollback` | Masqué (`readOnly: false` + approbation) | Valide `snapshotId`, restaure les fichiers écrasés et supprime les nouveaux |

> **Périmètre honnête (Non-goals)** : DSH est un runtime d'agent, pas un fork d'IDE. L'autocomplétion Tab en ligne (comme Cursor Tab) reste dans votre éditeur ; activez `dev` ou `protocol` pour relier votre flux éditeur.

## Configuration

Personnalisez les options dans `cordis.patch.yml` si besoin :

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

| Clé | Type | Défaut | Description |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Interrupteur global ; à `false`, aucun outil n'est enregistré |
| `readOnly` | `boolean` | `true` | À `true`, enregistre uniquement `graft_pack_probe` et `graft_pack_plan` |
| `autoDetectSources` | `boolean` | `true` | Scanne automatiquement les 8 chemins sources si `sources` est omis |
| `defaultAddons` | `AddonPresetId[]` | `[]` | Presets Addon par défaut (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | À `true`, ignore les lignes Addon introuvables localement (`uninstalledPlugins`) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | À `true`, délègue l'approbation au `tools/pre-execute` de l'hôte pour éviter les doubles invites |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | Automatique | Surcharges de chemins optionnelles (profils isolés ou tests) |

## Limites de sécurité

1. **Lecture seule par défaut (Fail-Closed)** : `readOnly: true` empêche tout enregistrement d'outil d'écriture sans activation explicite.
2. **Zéro secret en clair sur disque** : Analyse `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` et fichiers texte sans NUL ; remplace `.env`/JSON/YAML/TOML, userinfo DSN/URL, clés PEM, JWT, jetons Slack, `Bearer`/`Basic` et clés API (`sk-...`, `ghp_...`, `AKIA...`) par `${KEYSEAM_REF:...}`.
3. **Fusion sans perte de `cordis.patch.yml`** : Détecte l'indentation `- insert:`, ignore les commentaires `#` et clés imbriquées `config:`, déduplique par `id` et `name` et vérifie la résolution des paquets.
4. **Snapshots atomiques et confinement des chemins** : Écrit `snapshot-manifest.json` atomiquement avant les fichiers cibles et valide strictement `snapshotId`.
5. **Portail d'approbation unifié** : Compatible DSH 0.4.1 `tools/pre-execute` et `ctx.approval`, évitant toute double confirmation.

## FAQ et développement

**L'installation ou le scan modifie-t-il mes configs Cursor / Claude Code / Codex / Trae ?**
Non. Les dossiers sources sont strictement en lecture seule.

**Que faire si j'ai migré des fichiers par erreur ?**
Appelez `graft_pack_rollback` pour restaurer exactement le répertoire cible via le manifeste SHA-256.

**Développement et vérification** : Nécessite Node.js `^24.22.3 || >=26.13.1` et pnpm.

```bash
pnpm install --ignore-scripts
pnpm run check
```

Publié sous licence [MIT](LICENSE).
