import type { AddonPresetId, CorePluginName } from './contracts.js';

export const CORE_PLUGINS: readonly CorePluginName[] = [
  'dsh-desk-migrate',
  'dsh-skill-graft',
  'dsh-agent-graft',
  'dsh-permission-rules',
] as const;

export interface AddonPresetSpec {
  id: AddonPresetId;
  title: string;
  description: string;
  plugins: readonly string[];
}

export const ADDON_PRESETS: Readonly<Record<AddonPresetId, AddonPresetSpec>> = {
  protocol: {
    id: 'protocol',
    title: 'Protocol Bridge',
    description: 'ACP / A2A v1.0.1, MCP Apps dual-iframe host, MCP panel and extras',
    plugins: ['dsh-acp-a2a', 'dsh-mcp-iframe', 'dsh-mcp-panel', 'dsh-mcp-extras'],
  },
  workflow: {
    id: 'workflow',
    title: 'Daily Workflow',
    description: 'Scheduled routines, browser takeover, and multi-IM reach',
    plugins: ['dsh-cronkit', 'dsh-browserbox', 'dsh-reach'],
  },
  observe: {
    id: 'observe',
    title: 'Memory & Benchmarks',
    description: 'Cross-harness memory snapshots and Harbor / SkillsBench observability',
    plugins: ['dsh-memento', 'dsh-observe'],
  },
  dev: {
    id: 'dev',
    title: 'IDE & API Dev',
    description: 'LSP code actions and API lab utilities',
    plugins: ['dsh-lsp-actions', 'dsh-api-lab'],
  },
} as const;

export interface ResolvedPresetPlugins {
  core: string[];
  addons: string[];
  all: string[];
  invalidAddons: string[];
}

export function resolvePresetPlugins(
  addons: readonly string[] = [],
): ResolvedPresetPlugins {
  const core = [...CORE_PLUGINS];
  const seen = new Set<string>(core);
  const resolvedAddons: string[] = [];
  const invalidAddons: string[] = [];

  for (const rawId of addons) {
    const id = rawId.trim().toLowerCase() as AddonPresetId;
    const spec = ADDON_PRESETS[id];
    if (!spec) {
      if (rawId.trim().length > 0 && !invalidAddons.includes(rawId.trim())) {
        invalidAddons.push(rawId.trim());
      }
      continue;
    }
    for (const plugin of spec.plugins) {
      if (!seen.has(plugin)) {
        seen.add(plugin);
        resolvedAddons.push(plugin);
      }
    }
  }

  return {
    core,
    addons: resolvedAddons,
    all: [...core, ...resolvedAddons],
    invalidAddons,
  };
}

export function rowIdForPlugin(pluginName: string): string {
  const normalized = pluginName
    .trim()
    .toLowerCase()
    .replace(/^@[^/]+\//, '')
    .replace(/^dsh-/, '')
    .replace(/[^a-z0-9-]+/g, '-');
  return `perrylink-${normalized}`;
}

function buildDefaultPluginRowLines(pluginName: string): string[] {
  const id = rowIdForPlugin(pluginName);
  const lines = [
    `    - id: ${id}`,
    `      name: ${pluginName}`,
    `      config:`,
    `        enabled: true`,
  ];
  if (
    pluginName === 'dsh-desk-migrate' ||
    pluginName === 'dsh-cronkit' ||
    pluginName === 'dsh-graft-pack'
  ) {
    lines.push(`        readOnly: true`);
  }
  return lines;
}

export interface CordisPatchMergeResult {
  yaml: string;
  added: string[];
  preserved: string[];
  skippedDuplicates: string[];
}

/**
 * Losslessly merges plugin rows into a DSH 0.4.1 top-level array `cordis.patch.yml`.
 * Preserves all existing user rows, comments, and configurations verbatim,
 * deduplicating by both `name` and `id`.
 */
export function mergeCordisPatchYaml(
  existingYaml: string | null | undefined,
  pluginsToEnsure: readonly string[],
): CordisPatchMergeResult {
  const existing = (existingYaml ?? '').replace(/\r\n/g, '\n');
  const existingNames = new Set<string>();
  const existingIds = new Set<string>();
  const preserved: string[] = [];

  for (const line of existing.split('\n')) {
    const idMatch = /^\s*(?:-\s+)?id:\s*['"]?([A-Za-z0-9_./@-]+)['"]?\s*$/.exec(line);
    if (idMatch?.[1]) {
      existingIds.add(idMatch[1]);
    }
    const nameMatch = /^\s*(?:-\s+)?name:\s*['"]?([A-Za-z0-9_./@-]+)['"]?\s*$/.exec(line);
    if (nameMatch?.[1]) {
      existingNames.add(nameMatch[1]);
      if (!preserved.includes(nameMatch[1])) {
        preserved.push(nameMatch[1]);
      }
    }
  }

  const added: string[] = [];
  const skippedDuplicates: string[] = [];
  const newRowBlocks: string[] = [];

  for (const pluginName of pluginsToEnsure) {
    const id = rowIdForPlugin(pluginName);
    if (existingNames.has(pluginName) || existingIds.has(id)) {
      if (!skippedDuplicates.includes(pluginName)) {
        skippedDuplicates.push(pluginName);
      }
      continue;
    }
    existingNames.add(pluginName);
    existingIds.add(id);
    added.push(pluginName);
    newRowBlocks.push(buildDefaultPluginRowLines(pluginName).join('\n'));
  }

  if (existing.trim().length === 0) {
    const header = '- insert:';
    const body = newRowBlocks.length > 0 ? `\n${newRowBlocks.join('\n')}` : ' []';
    return {
      yaml: `${header}${body}\n`,
      added,
      preserved,
      skippedDuplicates,
    };
  }

  if (newRowBlocks.length === 0) {
    return {
      yaml: existing.endsWith('\n') ? existing : `${existing}\n`,
      added,
      preserved,
      skippedDuplicates,
    };
  }

  const lines = existing.split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const insertIndex = lines.findIndex((line) => /^\s*-\s+insert:\s*$/.test(line));
  if (insertIndex !== -1) {
    // Find end of this `- insert:` block (next top-level `- ` item or EOF)
    let endIndex = lines.length;
    for (let i = insertIndex + 1; i < lines.length; i += 1) {
      if (/^-\s+\S/.test(lines[i] ?? '')) {
        endIndex = i;
        break;
      }
    }
    const before = lines.slice(0, endIndex);
    const after = lines.slice(endIndex);
    const merged = [...before, ...newRowBlocks, ...after].join('\n');
    return {
      yaml: `${merged}\n`,
      added,
      preserved,
      skippedDuplicates,
    };
  }

  // Fallback: append a new `- insert:` top-level array element while keeping original YAML intact.
  const appended = `${lines.join('\n')}\n- insert:\n${newRowBlocks.join('\n')}\n`;
  return {
    yaml: appended,
    added,
    preserved,
    skippedDuplicates,
  };
}
