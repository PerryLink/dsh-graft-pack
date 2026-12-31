import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  apply,
  buildSlashCommandSummary,
  GraftPackError,
  GraftPackOrchestrator,
  mergeCordisPatchYaml,
  resolvePresetPlugins,
  stripSecretsFromText,
  type CordisContextLike,
  type PreExecuteEvent,
  type PreExecuteResult,
  type ToolDefinition,
} from '../lib/index.js';

const DECOY_KEYS = {
  openai: 'sk-live-E2EFAKE99887766',
  github: 'ghp_E2EFAKE1234567890',
  bearer: 'e2e-bearer-E2EFAKE-9f3c7d21',
  password: 'E2ePassw0rd-E2EFAKE',
  basic: 'ZTJlOmUyZS1FUEtBRkU=',
};

function makeTempWorkspace(): {
  root: string;
  homeDir: string;
  projectDir: string;
  targetDshDir: string;
  cleanup: () => void;
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-graft-pack-test-'));
  const homeDir = path.join(root, 'home');
  const projectDir = path.join(root, 'project');
  const targetDshDir = path.join(root, 'dsh-target');
  fs.mkdirSync(homeDir, { recursive: true });
  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(targetDshDir, { recursive: true });
  return {
    root,
    homeDir,
    projectDir,
    targetDshDir,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

test('resolvePresetPlugins deduplicates Core 4 and Addon tiers and reports invalid presets', () => {
  const res = resolvePresetPlugins(['protocol', 'workflow', 'protocol', 'unknown-tier']);
  assert.deepEqual(res.core, [
    'dsh-desk-migrate',
    'dsh-skill-graft',
    'dsh-agent-graft',
    'dsh-permission-rules',
  ]);
  assert.deepEqual(res.addons, [
    'dsh-acp-a2a',
    'dsh-mcp-iframe',
    'dsh-mcp-panel',
    'dsh-mcp-extras',
    'dsh-cronkit',
    'dsh-browserbox',
    'dsh-reach',
  ]);
  assert.equal(res.all.length, 11);
  assert.deepEqual(res.invalidAddons, ['unknown-tier']);
});

test('stripSecretsFromText enforces zero-plaintext guarantee across all decoy secrets and .env keys', () => {
  const sample = [
    `DEEPSEEK_API_KEY=${DECOY_KEYS.openai}`,
    `GITHUB_TOKEN=${DECOY_KEYS.github}`,
    `Authorization: Bearer ${DECOY_KEYS.bearer}`,
    `Authorization: Basic ${DECOY_KEYS.basic}`,
    `url: https://admin:${DECOY_KEYS.password}@mcp.internal.example/sse`,
    `raw_bearer: ${DECOY_KEYS.bearer}`,
    `raw_password: ${DECOY_KEYS.password}`,
  ].join('\n');

  const { sanitized, redactions } = stripSecretsFromText(sample, 'fixture.env');
  assert.ok(redactions.length >= 6);
  // Key names must be preserved in KEY=VALUE lines
  assert.match(sanitized, /^DEEPSEEK_API_KEY=\$\{KEYSEAM_REF:DEEPSEEK_API_KEY\}$/m);
  assert.match(sanitized, /^GITHUB_TOKEN=\$\{KEYSEAM_REF:GITHUB_TOKEN\}$/m);
  // Zero plaintext leakage for every decoy secret
  for (const [label, secret] of Object.entries(DECOY_KEYS)) {
    assert.equal(
      sanitized.includes(secret),
      false,
      `Plaintext decoy secret leaked for ${label}`,
    );
  }
});

test('mergeCordisPatchYaml preserves existing user rows and is idempotent', () => {
  const existing = [
    '- insert:',
    '    - id: user-plugin-a',
    '      name: custom-user-plugin',
    '      config:',
    '        enabled: true',
    '',
  ].join('\n');

  const first = mergeCordisPatchYaml(existing, ['dsh-desk-migrate', 'dsh-cronkit']);
  assert.deepEqual(first.preserved, ['custom-user-plugin']);
  assert.deepEqual(first.added, ['dsh-desk-migrate', 'dsh-cronkit']);
  assert.match(first.yaml, /id: user-plugin-a/);
  assert.match(first.yaml, /name: custom-user-plugin/);
  assert.match(first.yaml, /id: perrylink-desk-migrate/);
  assert.match(first.yaml, /id: perrylink-cronkit/);

  // Re-running with the same plugins must be a no-op
  const second = mergeCordisPatchYaml(first.yaml, ['dsh-desk-migrate', 'dsh-cronkit']);
  assert.deepEqual(second.added, []);
  assert.deepEqual(second.skippedDuplicates, ['dsh-desk-migrate', 'dsh-cronkit']);
  assert.equal(second.yaml, first.yaml);
});

test('apply() registers only 2 read-only tools when readOnly=true and blocks write execution', async () => {
  const ws = makeTempWorkspace();
  try {
    const registered: ToolDefinition[] = [];
    const ctx: CordisContextLike = {
      tools: { register: (t) => registered.push(t) },
    };

    const orchestrator = apply(ctx, {
      readOnly: true,
      homeDir: ws.homeDir,
      projectDir: ws.projectDir,
      targetDshDir: ws.targetDshDir,
    });

    assert.deepEqual(
      registered.map((t) => t.name),
      ['graft_pack_probe', 'graft_pack_plan'],
    );
    assert.match(buildSlashCommandSummary(orchestrator), /readOnly=true/);

    await assert.rejects(
      () => orchestrator.apply({ targetDshDir: ws.targetDshDir }),
      (err: unknown) => err instanceof GraftPackError && err.code === 'READ_ONLY_MODE',
    );
  } finally {
    ws.cleanup();
  }
});

test('full DSH 0.4.1 lifecycle: tools/pre-execute ask gate, allowed-once apply, secret stripping, and rollback', async () => {
  const ws = makeTempWorkspace();
  try {
    // Seed source harness files containing secrets
    fs.mkdirSync(path.join(ws.projectDir, '.claude'), { recursive: true });
    fs.writeFileSync(
      path.join(ws.projectDir, 'CLAUDE.md'),
      `# Claude Rules\nToken: ${DECOY_KEYS.openai}\n`,
      'utf8',
    );
    fs.writeFileSync(
      path.join(ws.projectDir, '.mcp.json'),
      JSON.stringify(
        {
          mcpServers: {
            internal: {
              url: `https://ops:${DECOY_KEYS.password}@mcp.example.com/sse`,
              headers: { Authorization: `Bearer ${DECOY_KEYS.bearer}` },
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    // Seed an existing cordis.patch.yml to verify lossless merge + rollback restoration
    const originalPatch = [
      '- insert:',
      '    - id: existing-row',
      '      name: existing-user-plugin',
      '      config:',
      '        enabled: true',
      '',
    ].join('\n');
    const patchPath = path.join(ws.targetDshDir, 'cordis.patch.yml');
    fs.writeFileSync(patchPath, originalPatch, 'utf8');

    const registered: ToolDefinition[] = [];
    const preExecListeners: Array<(e: PreExecuteEvent) => PreExecuteResult | void> = [];
    let approvalCalls = 0;

    const ctx: CordisContextLike = {
      tools: { register: (t) => registered.push(t) },
      approval: {
        request: async () => {
          approvalCalls += 1;
          return 'allowed-once';
        },
      },
      on: (event, listener) => {
        if (event === 'tools/pre-execute') {
          preExecListeners.push(listener as (e: PreExecuteEvent) => PreExecuteResult | void);
        }
      },
    };

    apply(ctx, {
      readOnly: false,
      homeDir: ws.homeDir,
      projectDir: ws.projectDir,
      targetDshDir: ws.targetDshDir,
    });

    assert.deepEqual(
      registered.map((t) => t.name),
      ['graft_pack_probe', 'graft_pack_plan', 'graft_pack_apply', 'graft_pack_rollback'],
    );

    // Verify tools/pre-execute returns { kind: 'ask' } for write tools
    const preRes = preExecListeners[0]?.({ toolName: 'graft_pack_apply' });
    assert.equal(preRes?.kind, 'ask');
    const probePreRes = preExecListeners[0]?.({ toolName: 'graft_pack_probe' });
    assert.equal(probePreRes, undefined);

    const probeTool = registered.find((t) => t.name === 'graft_pack_probe')!;
    const planTool = registered.find((t) => t.name === 'graft_pack_plan')!;
    const applyTool = registered.find((t) => t.name === 'graft_pack_apply')!;
    const rollbackTool = registered.find((t) => t.name === 'graft_pack_rollback')!;

    const probeOut = await probeTool.execute({});
    assert.deepEqual(JSON.parse(JSON.stringify(probeOut)), probeOut);
    assert.equal(probeOut.totalFiles, 2);

    const planOut = await planTool.execute({ addons: ['protocol'] });
    assert.deepEqual(JSON.parse(JSON.stringify(planOut)), planOut);
    assert.ok((planOut.totalRedactions as number) >= 3);

    const applyOut = await applyTool.execute({ addons: ['protocol'] });
    assert.deepEqual(JSON.parse(JSON.stringify(applyOut)), applyOut);
    assert.equal(approvalCalls, 1);
    assert.equal(applyOut.approvalDecision, 'allowed-once');
    assert.equal(applyOut.restartRequired, true);

    // Verify migrated files contain zero plaintext secrets
    for (const written of applyOut.writtenFiles as string[]) {
      const content = fs.readFileSync(written, 'utf8');
      for (const secret of Object.values(DECOY_KEYS)) {
        assert.equal(content.includes(secret), false, `Secret leaked in ${written}`);
      }
    }

    // Verify cordis.patch.yml preserved existing user row and added Core 4 + protocol
    const mergedPatch = fs.readFileSync(patchPath, 'utf8');
    assert.match(mergedPatch, /id: existing-row/);
    assert.match(mergedPatch, /name: dsh-desk-migrate/);
    assert.match(mergedPatch, /name: dsh-acp-a2a/);

    // Roll back and verify exact restoration
    const rollbackOut = await rollbackTool.execute({
      snapshotId: applyOut.snapshotId as string,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(rollbackOut)), rollbackOut);
    assert.equal(approvalCalls, 2);
    assert.equal(fs.readFileSync(patchPath, 'utf8'), originalPatch);
    assert.equal((rollbackOut.removedFiles as string[]).length, 2);
  } finally {
    ws.cleanup();
  }
});

test('apply() rolls back automatically on mid-transaction failure and blocks on denied approval', async () => {
  const ws = makeTempWorkspace();
  try {
    fs.writeFileSync(path.join(ws.projectDir, 'AGENTS.md'), '# Codex Rules\n', 'utf8');
    const patchPath = path.join(ws.targetDshDir, 'cordis.patch.yml');
    const initialPatch = '- insert:\n    - id: keep-me\n      name: keep-plugin\n';
    fs.writeFileSync(patchPath, initialPatch, 'utf8');

    const deniedOrchestrator = new GraftPackOrchestrator({
      readOnly: false,
      homeDir: ws.homeDir,
      projectDir: ws.projectDir,
      targetDshDir: ws.targetDshDir,
      approvalGate: async () => 'denied',
    });

    await assert.rejects(
      () => deniedOrchestrator.apply({}),
      (err: unknown) => err instanceof GraftPackError && err.code === 'APPROVAL_DENIED',
    );
    assert.equal(fs.readFileSync(patchPath, 'utf8'), initialPatch);

    const failingOrchestrator = new GraftPackOrchestrator({
      readOnly: false,
      homeDir: ws.homeDir,
      projectDir: ws.projectDir,
      targetDshDir: ws.targetDshDir,
      approvalGate: async () => 'allowed-once',
    });

    await assert.rejects(
      () => failingOrchestrator.apply({ simulateFailureAfterWrites: 1 }),
      (err: unknown) => err instanceof GraftPackError && err.code === 'APPLY_FAILED_ROLLED_BACK',
    );

    // Partial migrated file must be cleaned up and original patch intact
    const migratedAgents = path.join(ws.targetDshDir, 'migrated', 'codex', 'project', 'AGENTS.md');
    assert.equal(fs.existsSync(migratedAgents), false);
    assert.equal(fs.readFileSync(patchPath, 'utf8'), initialPatch);
  } finally {
    ws.cleanup();
  }
});
