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

function buildDefaultPluginRowLines(pluginName: string, indentSpaces = 4): string[] {
  const pad = ' '.repeat(indentSpaces);
  const sub = ' '.repeat(indentSpaces + 2);
  const cfg = ' '.repeat(indentSpaces + 4);
  const id = rowIdForPlugin(pluginName);
  const lines = [
    `${pad}- id: ${id}`,
    `${sub}name: ${pluginName}`,
    `${sub}config:`,
    `${cfg}enabled: true`,
  ];
  if (
    pluginName === 'dsh-desk-migrate' ||
    pluginName === 'dsh-cronkit' ||
    pluginName === 'dsh-graft-pack'
  ) {
    lines.push(`${cfg}readOnly: true`);
  }
  return lines;
}

export interface CordisPatchMergeResult {
  yaml: string;
  added: string[];
  preserved: string[];
  skippedDuplicates: string[];
}

function stripInlineYamlComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1] ?? ''))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/**
 * Losslessly merges plugin rows into a DSH 0.4.1 top-level array `cordis.patch.yml`.
 * Preserves all existing user rows, comments, and configurations verbatim,
 * deduplicating by both `name` and `id` at the plugin-row indentation level.
 */
export function mergeCordisPatchYaml(
  existingYaml: string | null | undefined,
  pluginsToEnsure: readonly string[],
): CordisPatchMergeResult {
  const existing = (existingYaml ?? '').replace(/\r\n/g, '\n');
  const existingNames = new Set<string>();
  const existingIds = new Set<string>();
  const preserved: string[] = [];

  const rawLines = existing.split('\n');
  let detectedRowIndent = 4;
  let inInsertBlock = false;
  let rowIndent: number | null = null;

  for (const rawLine of rawLines) {
    const clean = stripInlineYamlComment(rawLine);
    if (/^\s*-\s+insert:\s*$/.test(clean)) {
      inInsertBlock = true;
      rowIndent = null;
      continue;
    }
    if (/^-\s+\S/.test(clean)) {
      inInsertBlock = false;
      rowIndent = null;
      continue;
    }
    if (!inInsertBlock) continue;

    const itemMatch = /^(\s*)-\s+(id|name):\s*['"]?([A-Za-z0-9_./@-]+)['"]?\s*$/.exec(clean);
    if (itemMatch) {
      const indentLen = (itemMatch[1] ?? '').length;
      if (rowIndent === null) {
        rowIndent = indentLen;
        detectedRowIndent = indentLen;
      }
      if (indentLen === rowIndent) {
        const key = itemMatch[2];
        const val = itemMatch[3]!;
        if (key === 'id') existingIds.add(val);
        else if (key === 'name') {
          existingNames.add(val);
          if (!preserved.includes(val)) preserved.push(val);
        }
      }
      continue;
    }

    if (rowIndent !== null) {
      const propIndent = rowIndent + 2;
      const propMatch = /^(\s*)(id|name):\s*['"]?([A-Za-z0-9_./@-]+)['"]?\s*$/.exec(clean);
      if (propMatch && (propMatch[1] ?? '').length === propIndent) {
        const key = propMatch[2];
        const val = propMatch[3]!;
        if (key === 'id') existingIds.add(val);
        else if (key === 'name') {
          existingNames.add(val);
          if (!preserved.includes(val)) preserved.push(val);
        }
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
    newRowBlocks.push(buildDefaultPluginRowLines(pluginName, detectedRowIndent).join('\n'));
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

  const insertIndex = lines.findIndex((line) => /^\s*-\s+insert:\s*$/.test(stripInlineYamlComment(line)));
  if (insertIndex !== -1) {
    let endIndex = lines.length;
    for (let i = insertIndex + 1; i < lines.length; i += 1) {
      if (/^-\s+\S/.test(stripInlineYamlComment(lines[i] ?? ''))) {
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

  const appended = `${lines.join('\n')}\n- insert:\n${newRowBlocks.join('\n')}\n`;
  return {
    yaml: appended,
    added,
    preserved,
    skippedDuplicates,
  };
}
