export type GraftPackSourceKind =
  | 'claude-code'
  | 'cursor'
  | 'codex'
  | 'trae'
  | 'opencode'
  | 'workbuddy'
  | 'openclaw'
  | 'hermes';

export type AddonPresetId = 'protocol' | 'workflow' | 'observe' | 'dev';

export type CorePluginName =
  | 'dsh-desk-migrate'
  | 'dsh-skill-graft'
  | 'dsh-agent-graft'
  | 'dsh-permission-rules';

export type ApprovalDecision =
  | 'allowed-once'
  | 'allowed-always'
  | 'denied'
  | 'cancelled'
  | { approved: boolean; reason?: string };

export interface ApprovalRequest {
  action: 'graft_pack_apply' | 'graft_pack_rollback';
  summary: string;
  targetDshDir: string;
  addons: AddonPresetId[];
  plannedFiles: number;
}

export type ApprovalGate = (
  request: ApprovalRequest,
) => Promise<ApprovalDecision> | ApprovalDecision;

export interface GraftPackConfig {
  enabled: boolean;
  readOnly: boolean;
  autoDetectSources: boolean;
  defaultAddons: AddonPresetId[];
  skipUninstalledPlugins?: boolean;
  hostHandlesPreExecuteApproval?: boolean;
  homeDir?: string;
  projectDir?: string;
  targetDshDir?: string;
  approvalGate?: ApprovalGate;
}

export const DEFAULT_GRAFT_PACK_CONFIG: Omit<
  GraftPackConfig,
  'homeDir' | 'projectDir' | 'targetDshDir' | 'approvalGate'
> = {
  enabled: true,
  readOnly: true,
  autoDetectSources: true,
  defaultAddons: [],
};

export type GraftPackErrorCode =
  | 'READ_ONLY_MODE'
  | 'APPROVAL_REQUIRED'
  | 'APPROVAL_DENIED'
  | 'INVALID_INPUT'
  | 'SNAPSHOT_NOT_FOUND'
  | 'APPLY_FAILED_ROLLED_BACK';

export class GraftPackError extends Error {
  readonly code: GraftPackErrorCode;
  readonly details: Record<string, unknown>;

  constructor(
    code: GraftPackErrorCode,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'GraftPackError';
    this.code = code;
    this.details = details;
  }
}

export interface RedactionRecord {
  kind: string;
  placeholder: string;
  source: string;
}

export interface DetectedSource {
  kind: GraftPackSourceKind;
  rootPath: string;
  files: string[];
}

export interface ProbeInput {
  homeDir?: string;
  projectDir?: string;
  sources?: GraftPackSourceKind[];
}

export interface ProbeResult {
  homeDir: string;
  projectDir: string;
  detectedSources: DetectedSource[];
  totalFiles: number;
  truncated?: boolean;
  recommendedAddons: AddonPresetId[];
}

export interface PlanInput {
  homeDir?: string;
  projectDir?: string;
  targetDshDir?: string;
  sources?: GraftPackSourceKind[];
  addons?: AddonPresetId[];
}

export interface PlannedFileAction {
  sourceKind: GraftPackSourceKind;
  sourcePath: string;
  targetPath: string;
  redactionCount: number;
}

export interface PlanResult {
  targetDshDir: string;
  corePlugins: string[];
  addonPlugins: string[];
  invalidAddons: string[];
  uninstalledPlugins?: string[];
  plannedFiles: PlannedFileAction[];
  totalRedactions: number;
  cordisPatchPath: string;
  cordisPatchAdded: string[];
  cordisPatchPreserved: string[];
}

export interface ApplyInput extends PlanInput {
  approvalGate?: ApprovalGate;
  /** Internal test hook to verify transactional rollback on mid-apply failure. */
  simulateFailureAfterWrites?: number;
}

export interface SnapshotFileEntry {
  targetPath: string;
  existedBefore: boolean;
  backupRelPath: string | null;
  sha256After: string;
}

export interface SnapshotManifest {
  snapshotId: string;
  createdAt: string;
  targetDshDir: string;
  cordisPatchPath: string;
  pluginsInstalled: string[];
  files: SnapshotFileEntry[];
  rolledBack: boolean;
  rolledBackAt: string | null;
}

export interface ApplyResult {
  snapshotId: string;
  targetDshDir: string;
  cordisPatchPath: string;
  writtenFiles: string[];
  redactionCount: number;
  pluginsConfigured: string[];
  uninstalledPlugins?: string[];
  preservedRows: string[];
  approvalDecision: string;
  restartRequired: boolean;
}

export interface RollbackInput {
  targetDshDir?: string;
  snapshotId?: string;
  approvalGate?: ApprovalGate;
}

export interface RollbackResult {
  snapshotId: string;
  targetDshDir: string;
  restoredFiles: string[];
  removedFiles: string[];
  approvalDecision: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  readOnly: boolean;
  inputSchema: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  output?: {
    schema: Record<string, unknown>;
    render: (args: unknown, value: unknown) => Array<{ type: 'text'; text: string }>;
  };
  isConcurrencySafe?: () => boolean;
  execute: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

export interface PreExecuteEvent {
  toolName?: string;
  name?: string;
  input?: Record<string, unknown>;
}

export interface PreExecuteResult {
  kind: 'allow' | 'ask' | 'deny';
  reason?: string;
}

export interface CordisContextLike {
  tools?: {
    register?: (tool: ToolDefinition) => void;
    addTool?: (tool: ToolDefinition) => void;
  };
  approval?: {
    request?: (req: ApprovalRequest) => Promise<ApprovalDecision> | ApprovalDecision;
    ask?: (req: ApprovalRequest) => Promise<ApprovalDecision> | ApprovalDecision;
  };
  on?: (
    event: string,
    listener: (payload: PreExecuteEvent) => PreExecuteResult | void | Promise<PreExecuteResult | void>,
  ) => (() => void) | void;
  provide?: (serviceName: string, value: unknown) => void;
}

export function normalizeApprovalDecision(decision: unknown): {
  approved: boolean;
  raw: string;
} {
  if (decision === 'allowed-once' || decision === 'allowed-always') {
    return { approved: true, raw: decision };
  }
  if (decision === 'denied' || decision === 'cancelled') {
    return { approved: false, raw: decision };
  }
  if (typeof decision === 'object' && decision !== null && 'approved' in decision) {
    const approved = Boolean((decision as { approved: unknown }).approved);
    return { approved, raw: approved ? 'approved' : 'denied' };
  }
  return { approved: false, raw: 'invalid-decision' };
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}
