import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, json } from '../tools/lib/common.js';
import { publicPack, sdkContext } from '../tools/lib/knowledge.js';

const fixture = () => json('knowledge/fixtures/pack.json');
const active = (p, date, withdraw = []) => publicPack(p, [hash(p)], '1.0.0', date, withdraw).claims;
test('dated status, expiry and withdrawal cannot resurrect an older claim', () => {
  for (const [month, status] of [
    ['01', 'unknown'],
    ['02', 'planned'],
    ['03', 'shipped'],
  ]) {
    const current = active(fixture(), '2026-' + month + '-01');
    assert.equal(current.length, 1);
    assert.equal(current[0].status, status);
  }
  assert.deepEqual(active(fixture(), '2027-01-01'), []);
  assert.deepEqual(active(fixture(), '2026-04-01', ['launch']), []);
  assert.deepEqual(active(fixture(), '2026-04-01', ['fictional']), []);
});
test('approval, product identity, private overlays and evidence are gated', () => {
  const p = fixture();
  assert.throws(() => publicPack(p, [], '1.0.0', '2026-01-01'), /Unapproved/);
  assert.throws(() => publicPack(p, [hash(p)], '1.0.1', '2026-01-01'), /version/);
  for (const change of [
    (q) => (q.audience = 'private'),
    (q) => (q.claims[1].overlay = 'private'),
    (q) => (q.claims[2].locator = 'future'),
    (q) => (q.claims[0].status = 'planned-now'),
    (q) => (q.claims[2].supersedes = 'absent'),
    (q) => (q.claims[1].text = 'mutated'),
    (q) => (q.claims[0].expires = '2026-02-30'),
  ]) {
    const copy = fixture();
    change(copy);
    assert.throws(() => active(copy, '2026-04-01'));
  }
});
test('mandatory SDK fixtures control exact answers independently of optional hints', () => {
  const f = json('knowledge/fixtures/sdk.json');
  for (const key of ['absent', 'unsupported', 'stale'])
    assert.deepEqual(sdkContext(f[key]).evidence, []);
  assert.equal(sdkContext(f.present).guide, true);
  assert.equal(sdkContext(f.optionalStale).guide, false);
  assert.deepEqual(sdkContext(f.changed).evidence, [f.changed.mandatory.declaration]);
  f.present.mandatory.declaration = 'tampered';
  assert.equal(sdkContext(f.present).status, 'blocked');
});
