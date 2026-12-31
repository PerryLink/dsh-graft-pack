import {
  DEFAULT_GRAFT_PACK_CONFIG,
  stripUndefinedDeep,
  type AddonPresetId,
  type ApprovalGate,
  type CordisContextLike,
  type GraftPackConfig,
  type GraftPackSourceKind,
  type PreExecuteEvent,
  type PreExecuteResult,
  type ToolDefinition,
} from './contracts.js';
import { GraftPackOrchestrator } from './orchestrator.js';
import { ADDON_PRESETS, CORE_PLUGINS } from './presets.js';

export const name = 'dsh-graft-pack';
export const inject = ['tools'] as const;

export const READ_ONLY_TOOLS = new Set(['graft_pack_probe', 'graft_pack_plan']);
export const WRITE_TOOLS = new Set(['graft_pack_apply', 'graft_pack_rollback']);

export type Config = Partial<GraftPackConfig>;

function createContextApprovalGate(ctx: CordisContextLike): ApprovalGate | undefined {
  const requester = ctx.approval?.request ?? ctx.approval?.ask;
  if (!requester) return undefined;
  return (req) => requester(req);
}

export function createTools(
  orchestrator: GraftPackOrchestrator,
  options: { readOnly?: boolean } = {},
): ToolDefinition[] {
  const readOnly = options.readOnly ?? orchestrator.getConfig().readOnly;

  const renderJson = (_args: unknown, value: unknown) => [
    { type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) },
  ];

  const probeParams = {
    homeDir: { type: 'string' },
    projectDir: { type: 'string' },
    sources: { type: 'array', items: { type: 'string' } },
  };
  const planParams = {
    homeDir: { type: 'string' },
    projectDir: { type: 'string' },
    targetDshDir: { type: 'string' },
    sources: { type: 'array', items: { type: 'string' } },
    addons: { type: 'array', items: { type: 'string' } },
  };
  const rollbackParams = {
    targetDshDir: { type: 'string' },
    snapshotId: { type: 'string' },
  };

  const tools: ToolDefinition[] = [
    {
      name: 'graft_pack_probe',
      description:
        'Detect existing Claude Code, Cursor, Codex, Trae, OpenCode, WorkBuddy, OpenClaw, and Hermes configurations without modifying any files.',
      readOnly: true,
      inputSchema: {
        type: 'object',
        properties: probeParams,
        additionalProperties: false,
      },
      parameters: probeParams,
      output: { schema: { type: 'object' }, render: renderJson },
      isConcurrencySafe: () => true,
      execute: async (input) => {
        const res = orchestrator.probe({
          homeDir: typeof input.homeDir === 'string' ? input.homeDir : undefined,
          projectDir: typeof input.projectDir === 'string' ? input.projectDir : undefined,
          sources: Array.isArray(input.sources)
            ? (input.sources.filter((s): s is GraftPackSourceKind => typeof s === 'string'))
            : undefined,
        });
        return stripUndefinedDeep(res as unknown as Record<string, unknown>);
      },
    },
    {
      name: 'graft_pack_plan',
      description:
        'Generate a dry-run migration plan, secret-redaction count, and lossless cordis.patch.yml preview for Core 4 plus selected Addon presets.',
      readOnly: true,
      inputSchema: {
        type: 'object',
        properties: planParams,
        additionalProperties: false,
      },
      parameters: planParams,
      output: { schema: { type: 'object' }, render: renderJson },
      isConcurrencySafe: () => true,
      execute: async (input) => {
        const res = orchestrator.plan({
          homeDir: typeof input.homeDir === 'string' ? input.homeDir : undefined,
          projectDir: typeof input.projectDir === 'string' ? input.projectDir : undefined,
          targetDshDir: typeof input.targetDshDir === 'string' ? input.targetDshDir : undefined,
          sources: Array.isArray(input.sources)
            ? (input.sources.filter((s): s is GraftPackSourceKind => typeof s === 'string'))
            : undefined,
          addons: Array.isArray(input.addons)
            ? (input.addons.filter((a): a is AddonPresetId => typeof a === 'string'))
            : undefined,
        });
        return stripUndefinedDeep(res as unknown as Record<string, unknown>);
      },
    },
  ];

  if (!readOnly) {
    tools.push(
      {
        name: 'graft_pack_apply',
        description:
          'Transactionally migrate detected harness assets with zero-plaintext secret stripping and merge Core 4 + Addon presets into cordis.patch.yml (requires approval).',
        readOnly: false,
        inputSchema: {
          type: 'object',
          properties: planParams,
          additionalProperties: false,
        },
        parameters: planParams,
        output: { schema: { type: 'object' }, render: renderJson },
        execute: async (input) => {
          const res = await orchestrator.apply({
            homeDir: typeof input.homeDir === 'string' ? input.homeDir : undefined,
            projectDir: typeof input.projectDir === 'string' ? input.projectDir : undefined,
            targetDshDir: typeof input.targetDshDir === 'string' ? input.targetDshDir : undefined,
            sources: Array.isArray(input.sources)
              ? (input.sources.filter((s): s is GraftPackSourceKind => typeof s === 'string'))
              : undefined,
            addons: Array.isArray(input.addons)
              ? (input.addons.filter((a): a is AddonPresetId => typeof a === 'string'))
              : undefined,
          });
          return stripUndefinedDeep(res as unknown as Record<string, unknown>);
        },
      },
      {
        name: 'graft_pack_rollback',
        description:
          'Restore backed-up files and remove newly created migration files for a graft-pack snapshot (requires approval).',
        readOnly: false,
        inputSchema: {
          type: 'object',
          properties: rollbackParams,
          additionalProperties: false,
        },
        parameters: rollbackParams,
        output: { schema: { type: 'object' }, render: renderJson },
        execute: async (input) => {
          const res = await orchestrator.rollback({
            targetDshDir: typeof input.targetDshDir === 'string' ? input.targetDshDir : undefined,
            snapshotId: typeof input.snapshotId === 'string' ? input.snapshotId : undefined,
          });
          return stripUndefinedDeep(res as unknown as Record<string, unknown>);
        },
      },
    );
  }

  return tools;
}

export function buildSlashCommandSummary(orchestrator: GraftPackOrchestrator): string {
  const cfg = orchestrator.getConfig();
  const addonKeys = Object.keys(ADDON_PRESETS).join(', ');
  return [
    `dsh-graft-pack (readOnly=${String(cfg.readOnly)})`,
    `Core 4: ${CORE_PLUGINS.join(', ')}`,
    `Addons: ${addonKeys}`,
    `Tools: ${cfg.readOnly ? 'graft_pack_probe, graft_pack_plan' : 'graft_pack_probe, graft_pack_plan, graft_pack_apply, graft_pack_rollback'}`,
  ].join('\n');
}

export function apply(ctx: CordisContextLike, rawConfig: Config = {}): GraftPackOrchestrator {
  const hasExplicitGate = typeof rawConfig.approvalGate === 'function';
  const contextGate = createContextApprovalGate(ctx);
  let lastHostPreExecuteTool: { name: string; at: number } | null = null;

  const unifiedGate: ApprovalGate | undefined = hasExplicitGate
    ? rawConfig.approvalGate
    : contextGate
      ? async (req) => {
          // If the host already enforced approval via tools/pre-execute immediately prior
          // and explicitly opted into host-level pre-execute gating, avoid double prompting.
          if (
            rawConfig.hostHandlesPreExecuteApproval === true &&
            lastHostPreExecuteTool &&
            lastHostPreExecuteTool.name === req.action &&
            Date.now() - lastHostPreExecuteTool.at < 30_000
          ) {
            lastHostPreExecuteTool = null;
            return 'allowed-once';
          }
          return contextGate(req);
        }
      : undefined;

  const resolvedConfig: GraftPackConfig = {
    ...DEFAULT_GRAFT_PACK_CONFIG,
    ...rawConfig,
    defaultAddons: [...(rawConfig.defaultAddons ?? DEFAULT_GRAFT_PACK_CONFIG.defaultAddons)],
    approvalGate: unifiedGate,
  };

  const orchestrator = new GraftPackOrchestrator(resolvedConfig);
  ctx.provide?.('perrylinkGraftPack', orchestrator);

  if (!resolvedConfig.enabled) {
    return orchestrator;
  }

  const tools = createTools(orchestrator, { readOnly: resolvedConfig.readOnly });
  const registerFn = ctx.tools?.register ?? ctx.tools?.addTool;
  if (registerFn) {
    for (const tool of tools) {
      registerFn.call(ctx.tools, tool);
    }
  }

  ctx.on?.('tools/pre-execute', (event: PreExecuteEvent): PreExecuteResult | void => {
    const toolName = event.toolName ?? event.name ?? '';
    if (WRITE_TOOLS.has(toolName)) {
      lastHostPreExecuteTool = { name: toolName, at: Date.now() };
      return {
        kind: 'ask',
        reason: `dsh-graft-pack write operation (${toolName}) requires explicit user approval.`,
      };
    }
    return undefined;
  });

  return orchestrator;
}

export * from './contracts.js';
export * from './presets.js';
export * from './orchestrator.js';
