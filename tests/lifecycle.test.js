import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash, json, root } from '../tools/lib/common.js';
import { publicPack, publicPacks, sdkContext } from '../tools/lib/knowledge.js';
import { finalPlan, semanticCoverage, validation, receipt } from '../tools/lib/panels.js';

test('optional guide errors are isolated from valid mandatory evidence', () => {
  const { present } = json('knowledge/fixtures/sdk.json');
  const expected = { ...sdkContext(present), guide: false };
  const optional = present.optional;
  for (const guide of [
    undefined,
    null,
    true,
    [],
    { ...optional, extra: 'untrusted' },
    { ...optional, declaration: 'api_key=DO_NOT_LOG' },
    { ...optional, declaration: '' },
    { ...optional, declaration: 'different()' },
    { ...optional, schema: 'mock-contract/v9' },
  ]) {
    assert.deepEqual(sdkContext({ ...present, optional: guide }), expected);
  }
  assert.equal(
    sdkContext({ ...present, mandatory: { ...present.mandatory, extra: null } }).status,
    'blocked',
  );
});

test('even a digest-approved legacy fixture must withhold conflicting current claims', () => {
  const p = json('knowledge/fixtures/pack.json');
  p.claims[2].supersedes = null;
  assert.deepEqual(publicPack(p, [hash(p)], p.product, '2026-04-01').claims, []);
});

// All rights, claims and decisions below are ephemeral test inputs. No real record is approved.
function catalog() {
  mkdirSync(join(root, '.local'), { recursive: true });
  const directory = mkdtempSync(join(root, '.local', 'test-knowledge-'));
  const store = (name, data) => {
    const bytes = typeof data === 'string' ? data : JSON.stringify(data);
    writeFileSync(join(directory, name), bytes);
    return hash(bytes);
  };
  const add = (id, status, text, change = () => {}) => {
    const source = 'fixture-' + id;
    const claim = {
      id: 'claim-' + id,
      subject: 'amber',
      text,
      status,
      effective: '2026-01-01',
      expires: '2027-01-01',
      supersedes: null,
      locator: (status === 'shipped' ? 'release/' : 'brief/') + source,
      source,
      sourceDigest: store(source + '.txt', text + '\n'),
      revision: 'draft',
      digest: hash(text),
      license: 'CC0-1.0',
    };
    const pack = {
      schema: 'pack/v3',
      id,
      version: '1.0.0',
      product: '1.0.0',
      audience: 'public',
      claims: [claim],
    };
    const review = {
      schema: 'pack-review/v3',
      packDigest: hash(pack),
      reviewer: 'simulated',
      scope: 'public-knowledge',
      decision: 'accepted',
      effective: '2026-02-01',
      expires: '2026-09-01',
    };
    change(pack, review);
    return {
      id,
      fileDigest: store(id + '.json', pack),
      reviewDigest: store(id + '-review.json', review),
    };
  };
  return { add, store, options: { directory, asOf: '2026-04-01', withdrawn: [] } };
}

test('cross-pack disputes withhold only the disputed subject, and expiry and withdrawal apply', () => {
  const { add, options } = catalog();
  const a = add('one', 'planned', 'Fictional feature is planned.');
  const b = add('two', 'shipped', 'Fictional feature is available.');
  const c = add('three', 'planned', 'Other claim.', (pack, review) => {
    pack.claims[0].subject = 'other';
    review.packDigest = hash(pack);
  });
  const ids = (entries, opts = {}) =>
    publicPacks(entries, { ...options, ...opts }).flatMap((p) => p.claims.map((c) => c.id));
  assert.deepEqual(ids([a, b, c]), ['claim-three']);
  assert.deepEqual(ids([a, b], { withdrawn: ['fixture-one'] }), ['claim-two']);
  assert.deepEqual(ids([a], { withdrawn: ['claim-one'] }), []);
  assert.deepEqual(ids([b], { withdrawn: ['amber'] }), []);
  assert.deepEqual(ids([c], { asOf: '2026-09-01' }), []);
  assert.throws(() => ids([a, a]), /Duplicate/);
});

test('retained public review, source bytes, literal support and version bindings are required', () => {
  const { add, store, options } = catalog();
  const entry = add('one', 'planned', 'Synthetic proposal.');
  store('fixture-one.txt', 'Changed text.');
  assert.throws(() => publicPacks([entry], options), /digest/);
  for (const change of [
    (pack, review) => {
      pack.claims[0].sourceDigest = store('fixture-two.txt', 'Unrelated');
      review.packDigest = hash(pack);
    },
    (pack) => (pack.product = '1.1.0'),
    (pack) => (pack.audience = 'private'),
    (_, review) => (review.scope = 'private'),
    (_, review) => (review.decision = 'rejected'),
    (pack) => (pack.claims[0].source = '../escape'),
  ]) {
    const changed = add('two', 'planned', 'Synthetic proposal.', change);
    assert.throws(() => publicPacks([changed], options));
  }
});

// Public validation labels exercise the metadata checker, never a fabricated final case.
function slots() {
  return validation().map((c, i) => {
    const assessment = {
      planning: c.kind === 'direct' ? 'direct' : 'planning',
      plugin: c.kind === 'repair' ? 'red-green' : 'behavior',
      general: c.kind === 'coding' ? 'behavior' : 'review',
      host: 'host-event',
      ecosystem: 'grounded',
      evidence: c.kind === 'missing' ? (i % 2 ? 'block' : 'abstention') : 'grounded',
    }[c.stratum];
    return {
      stratum: c.stratum,
      kind: c.kind,
      language: c.language,
      assessment,
      group: c.stratum === 'planning' ? (i < 18 ? 'fdo' : 'other') : null,
      caseDigest: hash(c),
      promptDigest: hash(c.prompt),
      familyDigest: hash(c.family),
      lineageDigest: hash(c.lineage),
      sourceDigest: hash(c.source),
      oracleDigest: hash(c.checks),
    };
  });
}

test('custody coverage rejects label-only quota matches, marker collisions and raw input', () => {
  const cases = slots();
  assert.equal(semanticCoverage(cases).plugin.medium, 8);
  for (const change of [
    (rows) => rows.forEach((c) => (c.language = 'en')),
    (rows) => rows.filter((c) => c.stratum === 'planning').forEach((c) => (c.group = 'fdo')),
    (rows) =>
      rows.filter((c) => c.kind === 'simple').forEach((c) => (c.lineageDigest = hash('reused'))),
    (rows) =>
      rows.filter((c) => c.stratum === 'evidence').forEach((c) => (c.assessment = 'grounded')),
    (rows) => (rows[0].promptDigest = rows[1].promptDigest),
    (rows) => (rows.find((c) => c.kind === 'repair').assessment = 'review'),
    (rows) => (rows[0].prompt = 'unwanted payload'),
  ]) {
    const changed = structuredClone(cases);
    change(changed);
    assert.throws(() => semanticCoverage(changed));
  }
  assert.throws(() => receipt(validation()), /raw panels/);
  assert.deepEqual(json('evaluations/final/retained.json'), []);
});

test('coverage and opaque declarations alone never establish independent custody', () => {
  const declaration = {
    schema: 'custody/v3',
    allocationDigest: finalPlan().allocationDigest,
    protocolDigest: hash(readFileSync(join(root, 'evaluations/README.md'), 'utf8')),
    slots: slots(),
  };
  for (const field of [
    'author',
    'reviewer',
    'custodian',
    'fixtureDigest',
    'isolationDigest',
    'auditDigest',
    'reviewDigest',
    'caseDigest',
  ])
    declaration[field] = hash('synthetic-' + field);
  assert.throws(() => receipt(declaration), /approval missing/);
  declaration.custodian = declaration.author;
  assert.throws(() => receipt(declaration), /overlapping/);
});
test('2A.1 reviewed knowledge for another product version is inapplicable', () => {
  const { add, options } = catalog();
  const entry = add('one', 'planned', 'Mock proposal');
  assert.equal(publicPacks([entry], { ...options, product: '1.0.0' }).length, 1);
  assert.deepEqual(publicPacks([entry], { ...options, product: '1.0.1' }), []);
  assert.throws(() => publicPacks([entry], { ...options, product: '1.x' }));
});
