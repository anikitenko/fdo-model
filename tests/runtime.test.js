import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { json } from '../tools/lib/common.js';

test('developer tooling, CI, package metadata and qualification pins agree', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').trim();
  const pkg = json('package.json');
  const { runtime } = json('evaluations/freeze.json');
  assert.equal(process.versions.node, runtime.node);
  assert.equal(read('.nvmrc'), runtime.node);
  assert.equal(read('.node-version'), runtime.node);
  assert.deepEqual(pkg.devEngines.runtime, { name: 'node', version: runtime.node, onFail: 'error' });
  assert.equal(pkg.engines.node, `>=${runtime.node} <27`);
  assert.equal(pkg.packageManager, `npm@${runtime.npm}`);
  assert.deepEqual(json('package-lock.json').packages[''].engines, pkg.engines);
  assert.match(read('.github/workflows/check.yml'), /^ +node-version-file: \.nvmrc$/m);
});
