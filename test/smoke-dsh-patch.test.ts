import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CORE_PLUGINS, mergeCordisPatchYaml } from '../lib/index.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('package.json manifest and cordis.patch.yml conform to DSH 0.4.1 workshop contract', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-graft-pack');
  assert.equal(pkg.private, false);
  assert.equal(pkg.dsh?.manifestVersion, 1);
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml');
  assert.equal(pkg.dshWorkshop?.schema, 'omdsh-workshop-package/v1');
  assert.equal(pkg.dshWorkshop?.install?.failurePolicy, 'generation-rollback');
  assert.equal(pkg.author, 'PerryLink');
  assert.equal(pkg.icon, './icon.svg');

  for (const core of CORE_PLUGINS) {
    assert.ok(
      typeof pkg.dependencies?.[core] === 'string',
      `Core plugin ${core} must be declared in package.json dependencies`,
    );
  }

  const patchYaml = fs.readFileSync(path.join(REPO_ROOT, 'cordis.patch.yml'), 'utf8');
  assert.match(patchYaml, /^- insert:/m, 'cordis.patch.yml must use DSH 0.4.1 top-level array');
  assert.match(patchYaml, /name:\s*dsh-graft-pack/);
  assert.match(patchYaml, /readOnly:\s*true/, 'default cordis.patch.yml must ship fail-closed readOnly: true');

  // Merging Core 4 into the shipped cordis.patch.yml must preserve dsh-graft-pack row verbatim
  const merged = mergeCordisPatchYaml(patchYaml, CORE_PLUGINS);
  assert.deepEqual(merged.preserved, ['dsh-graft-pack']);
  assert.equal(merged.added.length, 4);
  assert.match(merged.yaml, /id:\s*perrylink-graft-pack/);
  assert.match(merged.yaml, /name:\s*dsh-desk-migrate/);
  assert.match(merged.yaml, /name:\s*dsh-skill-graft/);
  assert.match(merged.yaml, /name:\s*dsh-agent-graft/);
  assert.match(merged.yaml, /name:\s*dsh-permission-rules/);
});
