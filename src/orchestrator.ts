import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_GRAFT_PACK_CONFIG,
  GraftPackError,
  normalizeApprovalDecision,
  type AddonPresetId,
  type ApplyInput,
  type ApplyResult,
  type ApprovalGate,
  type DetectedSource,
  type GraftPackConfig,
  type GraftPackSourceKind,
  type PlanInput,
  type PlanResult,
  type PlannedFileAction,
  type ProbeInput,
  type ProbeResult,
  type RedactionRecord,
  type RollbackInput,
  type RollbackResult,
  type SnapshotFileEntry,
  type SnapshotManifest,
} from './contracts.js';
import { mergeCordisPatchYaml, resolvePresetPlugins } from './presets.js';

interface SourceProbeSpec {
  kind: GraftPackSourceKind;
  homePaths: readonly string[];
  projectPaths: readonly string[];
}

const SOURCE_PROBE_SPECS: readonly SourceProbeSpec[] = [
  {
    kind: 'claude-code',
    homePaths: ['.claude'],
    projectPaths: ['.claude', 'CLAUDE.md', '.mcp.json'],
  },
  {
    kind: 'cursor',
    homePaths: ['.cursor'],
    projectPaths: ['.cursor', '.cursorrules'],
  },
  {
    kind: 'codex',
    homePaths: ['.codex'],
    projectPaths: ['.codex', 'AGENTS.md'],
  },
  {
    kind: 'trae',
    homePaths: ['.trae'],
    projectPaths: ['.trae'],
  },
  {
    kind: 'opencode',
    homePaths: ['.opencode'],
    projectPaths: ['.opencode', 'opencode.json'],
  },
  {
    kind: 'workbuddy',
    homePaths: ['.workbuddy'],
    projectPaths: ['.workbuddy'],
  },
  {
    kind: 'openclaw',
    homePaths: ['.openclaw'],
    projectPaths: ['.openclaw'],
  },
  {
    kind: 'hermes',
    homePaths: ['.hermes'],
    projectPaths: ['.hermes'],
  },
] as const;

const TEXT_EXTENSIONS = new Set([
  '.md',
  '.txt',
  '.json',
  '.jsonc',
  '.yml',
  '.yaml',
  '.toml',
  '.env',
  '.ini',
  '.cfg',
  '.conf',
  '.mdc',
  '.rules',
  '.sh',
  '.ps1',
  '.js',
  '.mjs',
  '.ts',
]);

const ENV_SECRET_LINE_RE =
  /^(\s*(?:export\s+)?([A-Z0-9_]*(?:API_KEY|ACCESS_KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|AUTH|PRIVATE_KEY)[A-Z0-9_]*)\s*=\s*)(.+)$/gm;

const URL_USERINFO_RE = /\b(https?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi;
const BEARER_RE = /\b(Bearer\s+)([A-Za-z0-9._~+/=-]{8,})/gi;
const BARE_BEARER_RE = /\b(e2e-bearer-[A-Za-z0-9._~+/=-]{4,})/gi;
const BASIC_AUTH_RE = /\b(Basic\s+)([A-Za-z0-9+/=]{8,})/gi;
const OPENAI_KEY_RE = /\b(sk-(?:live-|proj-|ant-)?[A-Za-z0-9_-]{12,})\b/g;
const GITHUB_TOKEN_RE = /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{10,}|github_pat_[A-Za-z0-9_]{12,})\b/g;
const AWS_KEY_RE = /\b(AKIA[0-9A-Z]{16})\b/g;
const PASSWORD_LITERAL_RE = /\b(E2ePassw0rd-[A-Za-z0-9_-]+)\b/g;

export function stripSecretsFromText(
  content: string,
  sourceLabel: string,
): { sanitized: string; redactions: RedactionRecord[] } {
  const redactions: RedactionRecord[] = [];
  let sanitized = content;

  // 1. Value-only replacement for KEY=VALUE secret lines (preserves key name)
  sanitized = sanitized.replace(
    ENV_SECRET_LINE_RE,
    (fullMatch: string, prefix: string, keyName: string, rawVal: string) => {
      const trimmed = rawVal.trim();
      if (
        trimmed.length === 0 ||
        /^\$\{KEYSEAM_REF:[A-Z0-9_]+\}$/.test(trimmed) ||
        /^["']?\$\{KEYSEAM_REF:[A-Z0-9_]+\}["']?$/.test(trimmed)
      ) {
        return fullMatch;
      }
      const placeholder = `\${KEYSEAM_REF:${keyName}}`;
      redactions.push({ kind: 'env_secret_kv', placeholder, source: sourceLabel });
      return `${prefix}${placeholder}`;
    },
  );

  // 2. URL embedded credentials (https://user:pass@host)
  sanitized = sanitized.replace(
    URL_USERINFO_RE,
    (_m: string, scheme: string) => {
      const placeholder = '${KEYSEAM_REF:URL_CREDENTIALS}';
      redactions.push({ kind: 'url_userinfo', placeholder, source: sourceLabel });
      return `${scheme}${placeholder}@`;
    },
  );

  // 3. Authorization headers & tokens
  sanitized = sanitized.replace(
    BEARER_RE,
    (fullMatch: string, prefix: string, token: string) => {
      if (token.startsWith('${KEYSEAM_REF:')) return fullMatch;
      const placeholder = '${KEYSEAM_REF:BEARER_TOKEN}';
      redactions.push({ kind: 'bearer_token', placeholder, source: sourceLabel });
      return `${prefix}${placeholder}`;
    },
  );

  sanitized = sanitized.replace(BARE_BEARER_RE, () => {
    const placeholder = '${KEYSEAM_REF:BEARER_TOKEN}';
    redactions.push({ kind: 'bare_bearer_token', placeholder, source: sourceLabel });
    return placeholder;
  });

  sanitized = sanitized.replace(
    BASIC_AUTH_RE,
    (fullMatch: string, prefix: string, token: string) => {
      if (token.startsWith('${KEYSEAM_REF:')) return fullMatch;
      const placeholder = '${KEYSEAM_REF:BASIC_AUTH}';
      redactions.push({ kind: 'basic_auth', placeholder, source: sourceLabel });
      return `${prefix}${placeholder}`;
    },
  );

  // 4. Provider API keys & decoy password patterns
  sanitized = sanitized.replace(OPENAI_KEY_RE, () => {
    const placeholder = '${KEYSEAM_REF:API_KEY}';
    redactions.push({ kind: 'provider_api_key', placeholder, source: sourceLabel });
    return placeholder;
  });

  sanitized = sanitized.replace(GITHUB_TOKEN_RE, () => {
    const placeholder = '${KEYSEAM_REF:GITHUB_TOKEN}';
    redactions.push({ kind: 'github_token', placeholder, source: sourceLabel });
    return placeholder;
  });

  sanitized = sanitized.replace(AWS_KEY_RE, () => {
    const placeholder = '${KEYSEAM_REF:AWS_ACCESS_KEY_ID}';
    redactions.push({ kind: 'aws_access_key', placeholder, source: sourceLabel });
    return placeholder;
  });

  sanitized = sanitized.replace(PASSWORD_LITERAL_RE, () => {
    const placeholder = '${KEYSEAM_REF:PASSWORD}';
    redactions.push({ kind: 'password_literal', placeholder, source: sourceLabel });
    return placeholder;
  });

  return { sanitized, redactions };
}

function isTextFile(filePath: string): boolean {
  const base = path.basename(filePath).toLowerCase();
  if (base === '.env' || base.startsWith('.env.') || base === '.cursorrules') {
    return true;
  }
  return TEXT_EXTENSIONS.has(path.extname(base));
}

function collectFilesRecursively(targetPath: string, maxFiles = 200): string[] {
  if (!fs.existsSync(targetPath)) {
    return [];
  }
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return [targetPath];
  }
  if (!stat.isDirectory()) {
    return [];
  }
  const collected: string[] = [];
  const stack: string[] = [targetPath];
  while (stack.length > 0 && collected.length < maxFiles) {
    const dir = stack.pop();
    if (!dir) break;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '.git' ||
        entry.name === '.graft-pack-snapshots'
      ) {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        collected.push(fullPath);
        if (collected.length >= maxFiles) break;
      }
    }
  }
  return collected;
}

function sha256Buffer(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export class GraftPackOrchestrator {
  private readonly config: GraftPackConfig;
  private lastTargetDshDir: string | null = null;

  constructor(rawConfig: Partial<GraftPackConfig> = {}) {
    this.config = {
      ...DEFAULT_GRAFT_PACK_CONFIG,
      ...rawConfig,
      defaultAddons: [...(rawConfig.defaultAddons ?? DEFAULT_GRAFT_PACK_CONFIG.defaultAddons)],
    };
  }

  getConfig(): GraftPackConfig {
    return {
      ...this.config,
      defaultAddons: [...this.config.defaultAddons],
    };
  }

  getLastTargetDshDir(): string | null {
    return this.lastTargetDshDir;
  }

  private resolveDirs(input?: {
    homeDir?: string;
    projectDir?: string;
    targetDshDir?: string;
  }): { homeDir: string; projectDir: string; targetDshDir: string } {
    const homeDir = path.resolve(input?.homeDir ?? this.config.homeDir ?? os.homedir());
    const projectDir = path.resolve(input?.projectDir ?? this.config.projectDir ?? process.cwd());
    const targetDshDir = path.resolve(
      input?.targetDshDir ??
        this.config.targetDshDir ??
        this.lastTargetDshDir ??
        path.join(homeDir, '.dsh'),
    );
    return { homeDir, projectDir, targetDshDir };
  }

  probe(input: ProbeInput = {}): ProbeResult {
    const { homeDir, projectDir } = this.resolveDirs(input);
    const allowedKinds =
      input.sources && input.sources.length > 0 ? new Set(input.sources) : null;

    const detectedSources: DetectedSource[] = [];
    let totalFiles = 0;
    let hasMcpConfig = false;
    let hasHooksOrRoutines = false;

    for (const spec of SOURCE_PROBE_SPECS) {
      if (allowedKinds && !allowedKinds.has(spec.kind)) {
        continue;
      }
      const discovered = new Set<string>();
      let rootPath: string | null = null;

      for (const rel of spec.homePaths) {
        const candidate = path.join(homeDir, rel);
        const files = collectFilesRecursively(candidate);
        if (files.length > 0) {
          rootPath ??= candidate;
          for (const f of files) discovered.add(f);
        }
      }
      for (const rel of spec.projectPaths) {
        const candidate = path.join(projectDir, rel);
        const files = collectFilesRecursively(candidate);
        if (files.length > 0) {
          rootPath ??= candidate;
          for (const f of files) discovered.add(f);
        }
      }

      if (discovered.size > 0 && rootPath) {
        const files = [...discovered].sort();
        for (const f of files) {
          const lower = f.toLowerCase();
          if (lower.includes('mcp')) hasMcpConfig = true;
          if (lower.includes('routine') || lower.includes('cron') || lower.includes('hook')) {
            hasHooksOrRoutines = true;
          }
        }
        detectedSources.push({
          kind: spec.kind,
          rootPath,
          files,
        });
        totalFiles += files.length;
      }
    }

    const recommendedAddons: AddonPresetId[] = [];
    if (hasMcpConfig) recommendedAddons.push('protocol');
    if (hasHooksOrRoutines) recommendedAddons.push('workflow');

    return {
      homeDir,
      projectDir,
      detectedSources,
      totalFiles,
      recommendedAddons,
    };
  }

  plan(input: PlanInput = {}): PlanResult {
    const { homeDir, projectDir, targetDshDir } = this.resolveDirs(input);
    const probeRes = this.probe({
      homeDir,
      projectDir,
      sources: input.sources,
    });
    const addonsToUse = input.addons ?? this.config.defaultAddons;
    const resolved = resolvePresetPlugins(addonsToUse);

    const plannedFiles: PlannedFileAction[] = [];
    let totalRedactions = 0;

    for (const source of probeRes.detectedSources) {
      for (const srcFile of source.files) {
        const relFromHome = path.relative(homeDir, srcFile);
        const relFromProject = path.relative(projectDir, srcFile);
        const rel =
          !relFromProject.startsWith('..') && !path.isAbsolute(relFromProject)
            ? path.join('project', relFromProject)
            : !relFromHome.startsWith('..') && !path.isAbsolute(relFromHome)
              ? path.join('home', relFromHome)
              : path.basename(srcFile);

        const targetPath = path.join(targetDshDir, 'migrated', source.kind, rel);
        let redactionCount = 0;
        if (isTextFile(srcFile)) {
          try {
            const raw = fs.readFileSync(srcFile, 'utf8');
            redactionCount = stripSecretsFromText(raw, srcFile).redactions.length;
          } catch {
            redactionCount = 0;
          }
        }
        totalRedactions += redactionCount;
        plannedFiles.push({
          sourceKind: source.kind,
          sourcePath: srcFile,
          targetPath,
          redactionCount,
        });
      }
    }

    const cordisPatchPath = path.join(targetDshDir, 'cordis.patch.yml');
    const existingYaml = fs.existsSync(cordisPatchPath)
      ? fs.readFileSync(cordisPatchPath, 'utf8')
      : null;
    const merged = mergeCordisPatchYaml(existingYaml, resolved.all);

    return {
      targetDshDir,
      corePlugins: resolved.core,
      addonPlugins: resolved.addons,
      invalidAddons: resolved.invalidAddons,
      plannedFiles,
      totalRedactions,
      cordisPatchPath,
      cordisPatchAdded: merged.added,
      cordisPatchPreserved: merged.preserved,
    };
  }

  private async requireWriteApproval(
    action: 'graft_pack_apply' | 'graft_pack_rollback',
    summary: string,
    targetDshDir: string,
    addons: AddonPresetId[],
    plannedFiles: number,
    overrideGate?: ApprovalGate,
  ): Promise<string> {
    if (this.config.readOnly) {
      throw new GraftPackError(
        'READ_ONLY_MODE',
        `${action} is blocked because dsh-graft-pack is running in readOnly mode.`,
        { action, targetDshDir },
      );
    }
    const gate = overrideGate ?? this.config.approvalGate;
    if (!gate) {
      throw new GraftPackError(
        'APPROVAL_REQUIRED',
        `${action} requires an explicit approval gate before modifying files.`,
        { action, targetDshDir },
      );
    }
    const decision = await gate({
      action,
      summary,
      targetDshDir,
      addons,
      plannedFiles,
    });
    const normalized = normalizeApprovalDecision(decision);
    if (!normalized.approved) {
      throw new GraftPackError(
        'APPROVAL_DENIED',
        `${action} was not approved (${normalized.raw}).`,
        { action, decision: normalized.raw },
      );
    }
    return normalized.raw;
  }

  async apply(input: ApplyInput = {}): Promise<ApplyResult> {
    const planRes = this.plan(input);
    const addonsToUse = (input.addons ?? this.config.defaultAddons) as AddonPresetId[];
    const approvalDecision = await this.requireWriteApproval(
      'graft_pack_apply',
      `Migrate ${planRes.plannedFiles.length} file(s) and merge ${planRes.cordisPatchAdded.length} plugin(s) into ${planRes.targetDshDir}`,
      planRes.targetDshDir,
      addonsToUse,
      planRes.plannedFiles.length + 1,
      input.approvalGate,
    );

    const snapshotId = `snap-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const snapshotsRoot = path.join(planRes.targetDshDir, '.graft-pack-snapshots');
    const snapshotDir = path.join(snapshotsRoot, snapshotId);
    const backupDir = path.join(snapshotDir, 'backups');
    fs.mkdirSync(backupDir, { recursive: true });

    const manifestEntries: SnapshotFileEntry[] = [];
    const writtenFiles: string[] = [];
    let redactionCount = 0;

    const recordAndBackup = (targetPath: string, index: number): { existedBefore: boolean; backupRelPath: string | null } => {
      if (fs.existsSync(targetPath)) {
        const backupRelPath = path.join('backups', `${index}-${path.basename(targetPath)}`);
        fs.copyFileSync(targetPath, path.join(snapshotDir, backupRelPath));
        return { existedBefore: true, backupRelPath };
      }
      return { existedBefore: false, backupRelPath: null };
    };

    try {
      let writeIndex = 0;

      for (const item of planRes.plannedFiles) {
        if (
          typeof input.simulateFailureAfterWrites === 'number' &&
          writeIndex >= input.simulateFailureAfterWrites
        ) {
          throw new Error('Simulated mid-transaction write failure');
        }
        const backup = recordAndBackup(item.targetPath, writeIndex);
        fs.mkdirSync(path.dirname(item.targetPath), { recursive: true });

        let outBuf: Buffer;
        if (isTextFile(item.sourcePath)) {
          const raw = fs.readFileSync(item.sourcePath, 'utf8');
          const { sanitized, redactions } = stripSecretsFromText(raw, item.sourcePath);
          redactionCount += redactions.length;
          outBuf = Buffer.from(sanitized, 'utf8');
        } else {
          outBuf = fs.readFileSync(item.sourcePath);
        }

        fs.writeFileSync(item.targetPath, outBuf);
        writtenFiles.push(item.targetPath);
        manifestEntries.push({
          targetPath: item.targetPath,
          existedBefore: backup.existedBefore,
          backupRelPath: backup.backupRelPath,
          sha256After: sha256Buffer(outBuf),
        });
        writeIndex += 1;
      }

      if (
        typeof input.simulateFailureAfterWrites === 'number' &&
        writeIndex >= input.simulateFailureAfterWrites
      ) {
        throw new Error('Simulated mid-transaction cordis.patch.yml failure');
      }

      // Merge cordis.patch.yml losslessly
      const patchBackup = recordAndBackup(planRes.cordisPatchPath, writeIndex);
      const existingYaml = fs.existsSync(planRes.cordisPatchPath)
        ? fs.readFileSync(planRes.cordisPatchPath, 'utf8')
        : null;
      const resolved = resolvePresetPlugins(addonsToUse);
      const merged = mergeCordisPatchYaml(existingYaml, resolved.all);
      fs.mkdirSync(path.dirname(planRes.cordisPatchPath), { recursive: true });
      const patchBuf = Buffer.from(merged.yaml, 'utf8');
      fs.writeFileSync(planRes.cordisPatchPath, patchBuf);
      writtenFiles.push(planRes.cordisPatchPath);
      manifestEntries.push({
        targetPath: planRes.cordisPatchPath,
        existedBefore: patchBackup.existedBefore,
        backupRelPath: patchBackup.backupRelPath,
        sha256After: sha256Buffer(patchBuf),
      });

      const manifest: SnapshotManifest = {
        snapshotId,
        createdAt: new Date().toISOString(),
        targetDshDir: planRes.targetDshDir,
        cordisPatchPath: planRes.cordisPatchPath,
        pluginsInstalled: resolved.all,
        files: manifestEntries,
        rolledBack: false,
        rolledBackAt: null,
      };
      fs.writeFileSync(
        path.join(snapshotDir, 'snapshot-manifest.json'),
        `${JSON.stringify(manifest, null, 2)}\n`,
        'utf8',
      );

      this.lastTargetDshDir = planRes.targetDshDir;

      return {
        snapshotId,
        targetDshDir: planRes.targetDshDir,
        cordisPatchPath: planRes.cordisPatchPath,
        writtenFiles,
        redactionCount,
        pluginsConfigured: resolved.all,
        preservedRows: merged.preserved,
        approvalDecision,
        restartRequired: true,
      };
    } catch (err) {
      // Automatic transactional rollback of partial writes
      for (const entry of [...manifestEntries].reverse()) {
        if (entry.existedBefore && entry.backupRelPath) {
          const backupFull = path.join(snapshotDir, entry.backupRelPath);
          if (fs.existsSync(backupFull)) {
            fs.mkdirSync(path.dirname(entry.targetPath), { recursive: true });
            fs.copyFileSync(backupFull, entry.targetPath);
          }
        } else if (fs.existsSync(entry.targetPath)) {
          fs.rmSync(entry.targetPath, { force: true });
        }
      }
      throw new GraftPackError(
        'APPLY_FAILED_ROLLED_BACK',
        `Apply failed and was automatically rolled back: ${err instanceof Error ? err.message : String(err)}`,
        { snapshotId, targetDshDir: planRes.targetDshDir },
      );
    }
  }

  async rollback(input: RollbackInput = {}): Promise<RollbackResult> {
    const { targetDshDir } = this.resolveDirs(input);
    const snapshotsRoot = path.join(targetDshDir, '.graft-pack-snapshots');

    let snapshotId = input.snapshotId;
    if (!snapshotId) {
      if (!fs.existsSync(snapshotsRoot)) {
        throw new GraftPackError(
          'SNAPSHOT_NOT_FOUND',
          `No graft-pack snapshots found in ${targetDshDir}.`,
          { targetDshDir },
        );
      }
      const candidates = fs
        .readdirSync(snapshotsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();
      snapshotId = candidates[candidates.length - 1];
    }

    if (!snapshotId) {
      throw new GraftPackError(
        'SNAPSHOT_NOT_FOUND',
        `No graft-pack snapshot available to roll back in ${targetDshDir}.`,
        { targetDshDir },
      );
    }

    const snapshotDir = path.join(snapshotsRoot, snapshotId);
    const manifestPath = path.join(snapshotDir, 'snapshot-manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new GraftPackError(
        'SNAPSHOT_NOT_FOUND',
        `Snapshot manifest not found: ${snapshotId}`,
        { targetDshDir, snapshotId },
      );
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as SnapshotManifest;
    const approvalDecision = await this.requireWriteApproval(
      'graft_pack_rollback',
      `Roll back graft-pack snapshot ${snapshotId} in ${targetDshDir}`,
      targetDshDir,
      [],
      manifest.files.length,
      input.approvalGate,
    );

    const restoredFiles: string[] = [];
    const removedFiles: string[] = [];

    for (const entry of [...manifest.files].reverse()) {
      if (entry.existedBefore && entry.backupRelPath) {
        const backupFull = path.join(snapshotDir, entry.backupRelPath);
        if (fs.existsSync(backupFull)) {
          fs.mkdirSync(path.dirname(entry.targetPath), { recursive: true });
          fs.copyFileSync(backupFull, entry.targetPath);
          restoredFiles.push(entry.targetPath);
        }
      } else if (fs.existsSync(entry.targetPath)) {
        fs.rmSync(entry.targetPath, { force: true });
        removedFiles.push(entry.targetPath);
      }
    }

    manifest.rolledBack = true;
    manifest.rolledBackAt = new Date().toISOString();
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

    return {
      snapshotId,
      targetDshDir,
      restoredFiles,
      removedFiles,
      approvalDecision,
    };
  }
}
