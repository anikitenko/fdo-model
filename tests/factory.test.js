import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { root, hash, json, supplied } from '../tools/lib/common.js';
import { build, lines } from '../tools/lib/factory.js';
import { partition, contamination } from '../tools/lib/split.js';
import { validation } from '../tools/lib/panels.js';

const inventory = () => json('datasets/pilot/inventory.json');
test('all drafts stay out of fitting, counts and assignments are reproducible', () => {
  const a = build(),
    b = build();
  assert.equal(hash(a), hash(b));
  assert.deepEqual(a.card.disposition, { pending: 500 });
  assert.deepEqual(a.card.drafts.bucket, { domain: 400, general: 100 });
  assert.deepEqual(a.card.drafts.language, { en: 290, uk: 210 });
  assert.equal(Object.keys(a.card.drafts.families).length, 50);
  assert.equal(lines(a.training), '');
  assert.equal(a.card.eligible.domainShare, null);
  assert.equal(a.card.exclusions[0].count, 7);
  assert.ok(a.candidates.every((r) => r.split === a.split[r.family]));
  const source = inventory();
  source.sources[0].notice = 'Unresolved';
  source.decisions.push({
    id: a.candidates[0].id,
    digest: a.candidates[0].digest,
    disposition: 'accepted',
    review: 'test',
  });
  assert.throws(() => build({ inventory: source }), /Stale decision/);
  const promoted = inventory();
  promoted.decisions = source.decisions;
  assert.throws(() => build({ inventory: promoted }), /Missing rights/);
});

test('withdrawing a pilot source invalidates every dependent example', () => {
  const r = build({ withdraw: ['domain'] });
  assert.equal(r.reverse.domain.length, 400);
  assert.deepEqual(r.card.disposition, { withdrawn: 400, pending: 100 });
  assert.equal(r.card.drafts.domainShare, 0);
  assert.throws(() => build({ withdraw: ['unlisted'] }), /Unknown withdrawal/);
});

function local(target = 'Confirm receipt by returning the updated order number.') {
  mkdirSync(join(root, '.local'), { recursive: true });
  const dir = mkdtempSync(join(root, '.local', 'test-'));
  const data = { schema: 'inventory/v2', splitSeed: 'test', exclusions: [], sources: [], decisions: [] };
  for (const name of ['alpha', 'beta']) {
    const text = JSON.stringify([
      {
        family: name,
        bucket: 'general',
        lineage: 'root-order',
        tasks: [
          {
            task: 'plan',
            language: 'en',
            prompt: 'What is the ' + name + ' response?',
            intent: name,
            target: name === 'alpha' ? target : 'Report the courier handoff time.',
          },
        ],
      },
    ]);
    const file = name + '.json';
    writeFileSync(join(dir, file), text);
    data.sources.push({
      id: name,
      file,
      revision: 'v-one',
      origin: 'synthetic',
      scope: 'public-stable-training',
      license: 'MIT',
      notice: 'Test-only simulated rights',
      review: 'approved-test',
      parents: name === 'beta' ? ['alpha'] : [],
      sha256: hash(text),
    });
  }
  return { dir, inventory: data };
}

test('explicit rights and digest-bound decisions project only prompt and target, withdrawal cascades', () => {
  const opts = local();
  const first = build(opts);
  assert.deepEqual(first.training, []);
  opts.inventory.decisions = first.candidates.map((r) => ({
    id: r.id,
    digest: r.digest,
    disposition: r.family === 'alpha' ? 'accepted' : 'rejected',
    review: 'fixture',
  }));
  const result = build(opts);
  assert.deepEqual(result.training, [
    {
      messages: [
        { role: 'user', content: first.candidates[0].prompt },
        { role: 'assistant', content: first.candidates[0].target },
      ],
    },
  ]);
  assert.deepEqual(result.reverse.alpha, ['alpha-01', 'beta-01']);
  const withdrawn = build({ ...opts, withdraw: ['alpha'] });
  assert.equal(withdrawn.card.disposition.withdrawn, 2);
  assert.deepEqual(withdrawn.training, []);
  opts.inventory.sources[0].revision = 'v-two';
  assert.throws(() => build(opts), /Stale decision/);
});

test('closed scope, regular files, explicit paths, digests and source ancestry', () => {
  const opts = local();
  const s = opts.inventory.sources[0];
  for (const scope of ['private', 'runtime', 'proprietary', 'evaluation-only']) {
    s.scope = scope;
    assert.throws(() => build(opts), /scope/);
  }
  s.scope = 'public-stable-training';
  s.parents = ['beta'];
  assert.throws(() => build(opts), /parent/);
  s.parents = [];
  symlinkSync(join(opts.dir, s.file), join(opts.dir, 'alias.json'));
  assert.throws(() => supplied(opts.dir, 'alias.json', s.sha256), /Unsafe/);
  assert.throws(() => supplied(opts.dir, '../alpha.json', s.sha256), /path/);
  writeFileSync(join(opts.dir, s.file), 'changed');
  assert.throws(() => build(opts), /digest/);
});
test('sensitive data, demo answers, runtime evidence and validation keys are refused', () => {
  for (const text of [
    'api_key=EXAMPLE',
    'a@invalid.example',
    '-2',
    'The only answer is mock.panel(label: string)',
    validation()[0].checks[0].expected,
  ])
    assert.throws(() => build(local(text)), /sensitive|Reserved/);
});

test('family allocation is order independent and unions across versions before expansion', () => {
  const groups = [
    { family: 'a', links: ['doc'] },
    { family: 'b', links: ['doc', 'repair'] },
    { family: 'c', links: ['repair'], split: 'final' },
  ];
  assert.deepEqual(partition(groups, 's'), { a: 'final', b: 'final', c: 'final' });
  assert.deepEqual(partition([...groups].reverse(), 's'), partition(groups, 's'));
  groups[0].split = 'train';
  assert.throws(() => partition(groups, 's'), /Cross-split/);
});
test('detects normalized code, semantic intent and near-duplicate contamination', () => {
  const a = {
    id: 'a',
    family: 'one',
    split: 'train',
    prompt: 'First task',
    target: 'function price(value) { return value * 100 }',
  };
  const b = {
    id: 'b',
    family: 'two',
    split: 'final',
    prompt: 'Second task',
    target: 'function fee(x){return x*100}',
  };
  assert.throws(() => contamination([a, b]), /Cross-split/);
  delete a.target;
  delete b.target;
  a.prompt = 'Please explain a rollback during a deployment';
  b.prompt = 'Як перевірити відкат розгортання?';
  assert.deepEqual(contamination([a, b]), [['a', 'b', 'semantic-review']]);
  a.intent = b.intent = 'revert';
  assert.throws(() => contamination([a, b]), /Cross-split/);
  delete a.intent;
  delete b.intent;
  a.prompt = Array.from({ length: 30 }, (_, i) => 'term' + i).join(' ');
  b.prompt = a.prompt + ' today';
  assert.throws(() => contamination([a, b]), /near duplicate/);
});
