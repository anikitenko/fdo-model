import test from 'node:test';
import assert from 'node:assert/strict';
import { loadExample, validateCorpus } from '../tools/corpus.js';

test('only train contributes to the observed ratio, independent of target and row order', () => {
  const data = loadExample();
  const report = validateCorpus(data);
  assert.deepEqual(report.counts, {
    train: { domain: 4, general: 1 },
    validation: { domain: 0, general: 1 },
    'held-out': { domain: 1, general: 0 }
  });
  assert.equal(report.trainDomainFraction, 0.8);
  data.manifest.domainTarget = 0.65;
  data.records.reverse();
  assert.deepEqual(validateCorpus(data), { ...report, domainTarget: 0.65 });
});

for (const [label, change, error] of [
  ['schema drift', (r) => r[0].schema = 'record/v2', /line 1/],
  ['undeclared private field', (r) => r[0].memory = 'demo', /additional properties/],
  ['empty oracle', (r) => r[0].oracle = [], /oracle/],
  ['blank target', (r) => r[0].target = '  ', /target/],
  ['invalid role order', (r) => r[0].prompt[0].role = 'assistant', /role order/],
  ['missing license', (_, s) => delete s[0].license, /license/],
  ['private origin', (_, s) => s[0].origin = 'private', /origin/],
  ['source mutation', (_, s) => s[0].text += '!', /Digest mismatch/],
  ['duplicate source', (_, s) => s.push(s[0]), /Duplicate source/],
  ['orphan source', (r) => r.pop(), /Unreferenced/],
  ['unknown source', (r) => r[0].evidence[0].source = 'absent', /Unresolved/],
  ['wrong version', (r) => r[0].evidence[0].version = 'draft-2', /Unresolved/],
  ['invented quote', (r) => r[0].evidence[0].ref = 'absent', /Unresolved/],
  ['unversioned SDK task', (r) => r[6].task = 'sdk', /Missing SDK/],
  ['duplicate record', (r) => r.push(r[0]), /Duplicate record/],
  ['prompt clone with changed wrapper', (r) => {
    r[6].prompt = [{ role: 'system', content: 'new wrapper' },
      { role: 'user', content: '  ' + r[0].prompt[0].content.toUpperCase() }];
  }, /Duplicate user/],
  ['family leakage', (r) => r[6].family = r[0].family, /Cross-split family/],
  ['related task leakage', (r) => r[5].lineage = r[6].lineage, /Cross-split lineage/],
  ['reused oracle fixture', (r) => {
    r[0].oracle = [{ kind: 'fixture', expected: 'quiet-window-v1' }];
    r[6].oracle = [{ kind: 'fixture', expected: 'Quiet-Window-v1 ' }];
  }, /Cross-split oracle fixture/],
  ['source revision alias', (_, s) => s[6].locator = s[0].locator, /Cross-split source revision/],
  ['renamed source content', (_, s) => {
    s[6].text = s[0].text;
    s[6].sha256 = s[0].sha256;
  }, /Cross-split source text/],
  ['evaluation evidence in train', (r) => r[1].evidence.push(r[6].evidence[0]), /Cross-split evidence/],
  ['roadmap in train', (_, s) => s[0].status = 'planned', /Dynamic evidence/],
  ['withdrawn record', (r) => r[0].quality.disposition = 'withdrawn', /Ineligible/],
  ['example promotion', (_, __, m) => m.purpose = 'curated', /Example material/]
]) {
  test(`rejects ${label}`, () => {
    const data = loadExample();
    change(data.records, data.manifest.sources, data.manifest);
    assert.throws(() => validateCorpus(data), error);
  });
}

test('curated data requires both source scope and record acceptance', () => {
  const data = loadExample();
  data.manifest.purpose = 'curated';
  for (const source of data.manifest.sources) {
    source.permission = source.split === 'train' ? 'adapt-and-distribute' : 'evaluation-only';
    source.license = 'LicenseRef-Test';
    source.review = 'test-review';
  }
  assert.throws(() => validateCorpus(data), /Ineligible/);
  for (const row of data.records) row.quality.disposition = 'accepted';
  assert.equal(validateCorpus(data).counts.train.domain, 4);
  data.manifest.sources[1].permission = 'evaluation-only';
  assert.throws(() => validateCorpus(data), /Training rights/);
});

test('pinned SDK evidence is allowed in evaluation only', () => {
  const data = loadExample();
  const sdk = {
    package: '@anikitenko/fdo-sdk', version: '0.0.1', apiVersion: '0.0.1',
    contentsSha256: '0'.repeat(64), authoringApiSha256: '1'.repeat(64)
  };
  data.manifest.sources[6].sdk = sdk;
  data.records[6].task = 'sdk';
  validateCorpus(data);
  data.manifest.sources[0].sdk = sdk;
  assert.throws(() => validateCorpus(data), /Dynamic evidence/);
  sdk.version = 'latest';
  assert.throws(() => validateCorpus(data), /version/);
});

test('an evaluation-only panel reports no training fraction', () => {
  const data = loadExample();
  data.manifest.sources = data.manifest.sources.filter(s => s.split !== 'train');
  data.records = data.records.filter(r => r.split !== 'train');
  assert.equal(validateCorpus(data).trainDomainFraction, null);
});
