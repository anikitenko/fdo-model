import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { canonical, hash, json, root } from '../tools/lib/common.js';
import { inputs, snapshot, production } from '../tools/lib/snapshot.js';
import { append, saveRegistry, loadRegistry, readCanonical } from '../tools/lib/registry.js';
import { findings, reserve } from '../tools/lib/exclusion.js';
import { parsePilot } from '../tools/lib/pilot.js';
import { toolchain } from '../tools/runtime.js';

const material = inputs(),
  runtime = toolchain(),
  day = '2026-12-31';
const base = {
  id: 'birds',
  family: 'birding',
  intent: 'nest',
  lineage: 'avian',
  task: 'reasoning',
  language: 'en',
  bucket: 'general',
  prompt: 'Classify kingfisher nesting terrain.',
  target: 'Prefer sheltered riverbanks.',
  code: '',
  evidence: [],
};
const child = {
  ...base,
  id: 'woods',
  family: 'woodland',
  intent: 'sleep',
  lineage: 'canopy',
  prompt: 'Where do hummingbirds sleep?',
  target: 'Amid dense forest canopies.',
};
const local = join(root, '.local');
mkdirSync(local, { recursive: true });

// Ephemeral authority for these synthetic inputs alone. Never install a key or a grant in the real registry.
function fixture() {
  const dir = mkdtempSync(join(local, 'authority-test-'));
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const reviewer = {
    id: 'test-reviewer',
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
    scopes: ['train-only', 'adapt-and-redistribute', 'false-positive'],
  };
  const genesis = { asOf: day, reviewers: [reviewer], bindings: material.bindings };
  const args = {
    dir,
    material,
    day,
    runtime,
    checkpoint: join(dir, 'tips'),
    genesisDigest: hash(genesis),
  };
  saveRegistry(dir, { schema: 'authority/v3', genesis, events: [], head: hash(genesis) });
  const build = (options) => snapshot({ ...args, ...options });
  const add = (change) => saveRegistry(dir, append(loadRegistry(dir), day, change));
  const file = (name, text) => {
    writeFileSync(join(dir, name), text);
    return { file: name, digest: hash(text) };
  };
  const source = (rows = [base], changes = {}) => {
    const { key = 'bird', revision = 'r-one' } = changes;
    const record = {
      kind: 'source',
      key,
      revision,
      parents: [],
      aliases: key === 'bird' ? ['bird-alias'] : [],
      ...file(key + '-' + revision + '.json', canonical(rows) + '\n'),
      scope: 'public-stable',
      origin: 'generated',
      license: 'MIT',
      ...changes,
    };
    add(record);
  };
  function review(state, subject, decision = 'accept', overrides = {}, valid = true) {
    const [type, key] = subject.split(':');
    const docs = type === 'source' ? ['rights', 'notice', 'generator-terms'] : ['evidence'];
    const body = {
      kind: 'review',
      reviewer: reviewer.id,
      subject,
      decision,
      basis: type === 'conflict' ? key : state.bindings[subject],
      replaces: state.decisions[subject]?.digest ?? null,
      expires: '2027-01-31',
      rationale: 'Synthetic decision for tests',
      documents:
        decision === 'accept'
          ? docs.map((kind) => ({ kind, ...file(kind + '.txt', 'Synthetic ' + kind + ' fixture') }))
          : [],
      scope: { source: 'adapt-and-redistribute', record: 'train-only', conflict: 'false-positive' }[
        type
      ],
      ...overrides,
    };
    const message = canonical({ at: day, previous: loadRegistry(dir).head, change: body });
    add({
      ...body,
      signature: valid ? sign(null, Buffer.from(message), privateKey).toString('base64') : null,
    });
  }
  return { dir, build, source, review, add };
}

test('production writer replays signed retained scopes and cascades persistent withdrawals through aliases', () => {
  const f = fixture();
  f.source();
  f.source([child], { key: 'forest', parents: ['bird-alias'] });
  const { state } = f.build();
  assert.deepEqual(state.training, []);
  for (const subject of ['source:bird', 'source:forest', 'record:birds', 'record:woods'])
    f.review(state, subject);
  const good = f.build();
  assert.deepEqual(good.state.exportIds, ['birds', 'woods']);
  assert.deepEqual(JSON.parse(readFileSync(join(good.out, 'train.jsonl'), 'utf8').split('\n')[0]), {
    messages: [
      { role: 'user', content: base.prompt },
      { role: 'assistant', content: base.target },
    ],
  });
  assert.deepEqual(f.build().checksums, good.checksums);
  assert.equal(f.build({ day: '2027-01-31' }).card.eligible, 0);
  const before = loadRegistry(f.dir);
  const removed = f.build({ withdraw: ['bird-alias'] });
  assert.deepEqual(removed.state.reverse.bird, ['birds', 'woods']);
  assert.deepEqual(removed.card.disposition, { withdrawn: 2 });
  assert.deepEqual(f.build().checksums, removed.checksums);
  const tip = loadRegistry(f.dir);
  saveRegistry(f.dir, before);
  assert.throws(() => f.build(), /rollback/);
  saveRegistry(f.dir, append(before, day, { kind: 'withdraw', key: 'forest' }));
  assert.throws(() => f.build(), /fork/);
  saveRegistry(f.dir, tip);
  f.source([{ ...base, target: 'Steep embankments.' }], { revision: 'r-two' });
  assert.deepEqual(f.build().card.disposition, { withdrawn: 2 });
});

test('retained adverse review requires a fresh signed decision citing the previous digest', () => {
  const f = fixture();
  f.source();
  let { state } = f.build();
  f.review(state, 'source:bird');
  f.review(state, 'record:birds');
  state = f.build().state;
  assert.equal(state.training.length, 1);
  f.review(state, 'record:birds', 'revoke', {}, false);
  const blocked = f.build();
  assert.deepEqual(blocked.card.disposition, { blocked: 1 });
  assert.deepEqual(f.build().checksums, blocked.checksums);
  const prior = loadRegistry(f.dir);
  f.review(state, 'record:birds');
  assert.throws(() => f.build(), /decision history/);
  saveRegistry(f.dir, prior);
  f.review(blocked.state, 'record:birds');
  assert.equal(f.build().card.eligible, 1);
  f.source([{ ...base, target: 'Steep embankments.' }], { revision: 'r-two' });
  const next = f.build();
  assert.equal(next.card.eligible, 0);
  f.add({ kind: 'exclude', key: 'birds' });
  f.review(next.state, 'source:bird');
  f.review(next.state, 'record:birds');
  assert.deepEqual(f.build().card.disposition, { withdrawn: 1 });
});

test('declarations, wrong scope, stale digests and absent generator terms never grant clearance', () => {
  const f = fixture();
  f.source();
  const { state } = f.build(),
    prior = loadRegistry(f.dir);
  for (const [change, valid, pattern] of [
    [{}, false, /Unauthenticated/],
    [{ reviewer: 'another' }, true, /Unauthenticated/],
    [{ basis: hash('other') }, true, /stale/],
    [{ scope: 'train-only' }, true, /scope/],
    [{ documents: [] }, true, /retained/],
    [{ expires: day }, true, /history/],
  ]) {
    f.review(state, 'source:bird', 'accept', change, valid);
    assert.throws(() => f.build(), pattern);
    saveRegistry(f.dir, prior);
  }
  f.review(state, 'source:bird');
  assert.equal(f.build().card.eligible, 0);
  writeFileSync(join(f.dir, 'generator-terms.txt'), 'substitute');
  assert.throws(() => f.build(), /digest mismatch/);
});

test('family locks, lineage and source reservations survive revisions, omissions and alias substitution', () => {
  const f = fixture();
  f.add({ kind: 'reserve', identity: 'family:sealed', split: 'final' });
  f.source();
  const initial = f.build();
  assert.equal(initial.state.assignments['source:bird-alias'], 'train');
  const prior = loadRegistry(f.dir);
  for (const [row, opts, reason] of [
    [{ ...child, family: 'sealed' }, { revision: 'next' }, /split/],
    [{ ...child, lineage: 'val-ecosystem-01' }, { key: 'other' }, /split/],
    [child, { key: 'bird-alias' }, /alias conflict/],
    [child, { key: 'other', aliases: ['validation-panel'] }, /alias conflict/],
    [{ ...child, lineage: base.lineage }, { key: 'other' }, /parent/],
    [{ ...child, intent: base.intent }, { key: 'other' }, /intent/],
    [child, { key: 'other', scope: 'runtime' }, /scope/],
    [{ ...child, target: 'a@invalid.example' }, { key: 'other' }, /sensitive/],
  ]) {
    f.source([row], opts);
    assert.throws(() => f.build(), reason);
    saveRegistry(f.dir, prior);
  }
  f.source([child], { revision: 'next' });
  assert.deepEqual(f.build().card.disposition, { stale: 1, pending: 1 });
});

test('isolated prompt, target, code, evidence, historic answers and runtime comparisons block exports', () => {
  const f = fixture();
  const texts = [
    { prompt: material.cases[0].prompt },
    { target: '-2' },
    { evidence: ['See mock.panel ( label : string )'] },
    { code: material.pilot.drafts[1].target },
    { target: 'Changed setup. ' + material.cases[1].context },
  ];
  f.source(
    texts.map((fields, i) => ({ ...base, ...fields, id: 'row-' + i, intent: 'intent-' + i })),
  );
  const { state } = f.build();
  assert.deepEqual(state.training, []);
  for (const [i, fields] of texts.entries())
    assert.ok(
      state.review.some(
        (x) => x.record === 'row-' + i && x.field === Object.keys(fields)[0] && x.hard,
      ),
      JSON.stringify(fields),
    );
  const result = findings(
    { ...base, code: 'function price(n) { return n * 100; }', digest: hash('price') },
    reserve([['code', 'value => value*100']]),
  );
  assert.equal(result[0].reason, 'equivalent-code');
  f.review(state, 'conflict:' + state.review.find((x) => x.hard).key);
  assert.throws(() => f.build(), /Unreviewable/);
});

test('semantic candidates require retained adjudication and revoked adjudication blocks the next build', () => {
  const f = fixture();
  f.source([{ ...base, prompt: 'Coordinate recovery and backup for aviaries.' }]);
  const { state } = f.build();
  assert.ok(state.review.length && state.review.every((x) => !x.hard));
  assert.equal(state.rows[0].disposition, 'quarantine');
  f.review(state, 'source:bird');
  f.review(state, 'record:birds');
  for (const x of state.review) f.review(state, 'conflict:' + x.key);
  const accepted = f.build();
  assert.equal(accepted.card.eligible, 1);
  f.review(accepted.state, 'conflict:' + state.review[0].key, 'reject');
  assert.equal(f.build().card.eligible, 0);
  assert.equal(f.build().state.rows[0].disposition, 'quarantine');
});

test('duplicate source members and keyed pilot inputs are rejected before projection', () => {
  assert.throws(() => readCanonical('{"x":"a","x":"b"}\n'), /duplicate/);
  const files = Object.fromEntries(
    material.pilot.inventory.sources.map((s) => [
      s.file,
      readFileSync(join(root, 'datasets/pilot', s.file), 'utf8'),
    ]),
  );
  for (const key of ['decisions.txt', 'uncertainty.txt'])
    assert.throws(
      () => parsePilot({ ...files, [key]: files[key].trim() + '\n' + files[key].split('\n')[0] }),
      /Duplicate/,
    );
  const f = fixture();
  f.source([base, base]);
  assert.throws(() => f.build(), /Duplicate/);
});

test('frozen production authority contains no grants and reserves alternate bounded solutions', () => {
  const prod = production();
  const snapshotBefore = snapshot(prod);
  assert.deepEqual(loadRegistry(prod.dir).genesis.reviewers, []);
  assert.equal(snapshotBefore.card.eligible, 0);
  assert.equal(
    snapshotBefore.card.reviewOnly.pending + snapshotBefore.card.reviewOnly.withdrawn,
    500,
  );
  if (!snapshotBefore.card.reviewOnly.withdrawn)
    assert.equal(
      snapshotBefore.checksums['review-only.jsonl'],
      hash(readFileSync(join(root, 'datasets/history/8a72a93/drafts.jsonl'), 'utf8')),
    );
  const bank = reserve(material.boundary.protectedEntries);
  for (const code of [
    '!(n % 7)',
    '0 == (n%7)',
    'xs[-2::1]',
    'ifnull(price,0)',
    'Object.values(obj).length',
  ]) {
    const flags = findings({ ...base, code, digest: hash(code) }, bank);
    assert.ok(
      flags.some((f) => f.other === 'bounded-code' && f.hard),
      code,
    );
  }
});

test('local verification rejects a mismatched npm executable even with a spoofed pinned user agent', () => {
  const dir = mkdtempSync(join(local, 'fake-npm-'));
  writeFileSync(join(dir, 'npm'), '#!/bin/sh\necho 11.21.2\n', { mode: 0o700 });
  const result = spawnSync(process.execPath, ['tools/runtime.js'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: dir + ':' + process.env.PATH,
      npm_config_user_agent: 'npm/11.21.3 node/v26.15.1',
    },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /found npm@11.21.2/);
  assert.deepEqual(runtime, json('evaluations/freeze.json').runtime);
});
test('enrollment binds the reviewed authority event, role scope and retained delegation bytes', () => {
  const f = fixture();
  const { publicKey } = generateKeyPairSync('ed25519');
  const doc = 'Temporary synthetic delegation for one role';
  writeFileSync(join(f.dir, 'delegate.txt'), doc);
  f.add({
    kind: 'enroll',
    reviewer: {
      id: 'delegate',
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
      scopes: ['train-only'],
    },
    documents: [{ kind: 'authority', file: 'delegate.txt', digest: hash(doc) }],
  });
  assert.throws(() => f.build(), /Untrusted reviewer enrollment/);
  const enrollmentPins = [loadRegistry(f.dir).head];
  assert.equal(f.build({ enrollmentPins }).card.eligible, 0);
  writeFileSync(join(f.dir, 'delegate.txt'), 'changed');
  assert.throws(() => f.build({ enrollmentPins }), /digest mismatch/);
});
test('2A.1 signed projections block embedded solutions but admit independent bilingual FDO terminology', () => {
  const f = fixture();
  const examples = [
    [
      'halibut',
      'Transform kelp ribbons.',
      'The solution is q => q.split("\\n").reverse().join("\\n")',
    ],
    ['marigold', 'Count daisy petals.', 'Use Object.entries(obj).length'],
    ['honey', 'Arrange cedar pieces.', 'mock.panel(label: string)'],
    ['neptune', 'Build an FDO plugin for tidal forecasts.', 'Chart tidal crests.'],
    [
      'moon',
      'Створи плагін FDO для календаря фаз Місяця.',
      'Покажи дату наступної повні у картці Orbital Precision.',
    ],
    [
      'water',
      'Describe a local FDO SDK plugin lifecycle.',
      'Detach pond sensors when the panel closes.',
    ],
    ['sun', 'Яка перевірка підходить?', 'Спробуй !(n % 7) для цього числа.'],
    ['linen', 'What about towels?', 'For these use COALESCE(price,0) in the report.'],
  ];
  f.source(
    examples.map(([id, prompt, target]) => ({
      ...base,
      id,
      intent: id,
      family: id,
      lineage: id,
      language: /[а-я]/i.test(prompt) ? 'uk' : 'en',
      prompt,
      target,
    })),
  );
  const { state } = f.build();
  for (const subject of Object.keys(state.bindings)) f.review(state, subject);
  const first = f.build();
  assert.deepEqual(first.state.exportIds, ['moon', 'neptune', 'water']);
  for (const id of ['halibut', 'marigold', 'honey', 'sun', 'linen'])
    assert.ok(
      first.state.review.some((x) => x.record === id && x.hard),
      id,
    );
  assert.deepEqual(first.checksums, f.build().checksums);
  f.review(first.state, 'record:neptune', 'reject');
  assert.deepEqual(f.build().state.exportIds, ['moon', 'water']);
  f.build({ withdraw: ['bird-alias'] });
  assert.deepEqual(f.build().state.exportIds, []);
});

test('2A.1 one signing principal cannot clear real intake', () => {
  const f = fixture();
  f.source();
  const { state } = f.build();
  f.review(state, 'source:bird');
  f.review(state, 'record:birds');
  const { clearance } = f.build({ independent: true }).state.rows[0];
  assert.equal(clearance.separate, false);
  assert.equal(f.build({ independent: true, intakePins: [clearance.pin] }).card.eligible, 0);
});
test('2A.1 prose leakage checks apply equally to prompts, auxiliary code and context', () => {
  const f = fixture();
  const samples = [
    { prompt: 'For a label try Object.values(labels).length please.' },
    { code: 'const reverse = (v) => v.split("\\n").reverse().join("\\n");' },
    { evidence: ['Для цього використай xs[-2:] у звіті.'] },
  ];
  f.source(
    samples.map((fields, i) => ({ ...base, id: 'bird-' + i, intent: 'species-' + i, ...fields })),
  );
  const { state } = f.build();
  for (const subject of Object.keys(state.bindings)) f.review(state, subject);
  const out = f.build();
  assert.deepEqual(out.state.training, []);
  for (const [i, fields] of samples.entries())
    assert.ok(
      out.state.review.some(
        (x) => x.record === 'bird-' + i && x.hard && x.field === Object.keys(fields)[0],
      ),
    );
});
// Generate variants independently of the production matcher. Preserve the public
// keys of shorthand properties, all literals, method names and external bindings.
async function renamedControllers() {
  const { parseExpressionAt } = await import('acorn');
  const { protectedControllers } = await import('../evaluations/fixtures/plugins.js');
  const globals = new Set(['Number', 'Object', 'JSON', 'Set', 'Map', 'Math']);
  return protectedControllers().map((source, index) => {
    const edits = [],
      names = new Map();
    function visit(node, shorthand = false) {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'Identifier') {
        if (globals.has(node.name)) return;
        if (!names.has(node.name)) names.set(node.name, 'local' + index + '_' + names.size);
        edits.push([
          node.start,
          node.end,
          (shorthand ? node.name + ': ' : '') + names.get(node.name),
        ]);
        return;
      }
      for (const [key, value] of Object.entries(node)) {
        if (!node.computed && (key === 'property' || key === 'key')) continue;
        visit(value, key === 'value' && node.shorthand);
      }
    }
    visit(parseExpressionAt(source, 0, { ecmaVersion: 2024 }));
    assert.ok(edits.length);
    for (const [i, j, value] of edits.sort(([a], [b]) => b - a))
      source = source.slice(0, i) + value + source.slice(j);
    return source;
  });
}

test('2A.2 all 32 protected controllers survive local renaming inside signed prose', async () => {
  const variants = await renamedControllers();
  assert.equal(variants.length, 32);
  const bank = reserve(material.boundary.protectedEntries);
  const rows = variants.map((source, i) => ({
    ...base,
    id: 'case-' + i,
    intent: 'choice-' + i,
    prompt: 'Classify specimen ' + String(i + 1) + ' in the cabinet.',
    target: 'Here is the solution: ' + source + '. Keep it local.',
  }));
  const missed = rows.filter(
    (r) =>
      !findings(r, bank).some(
        (x) => x.field === 'target' && x.other === 'evaluation-code' && x.hard,
      ),
  );
  assert.deepEqual(
    missed.map((r) => r.id),
    [],
  );
  const f = fixture();
  f.source(rows);
  const { state } = f.build();
  for (const subject of Object.keys(state.bindings)) f.review(state, subject);
  const result = f.build();
  assert.equal(result.card.disposition.quarantine, 32);
  assert.equal(readFileSync(join(result.out, 'train.jsonl'), 'utf8'), '');
});

test('2A.2 spread and destructured controls are held while unrelated bilingual records remain reviewable', () => {
  const f = fixture();
  const rows = [
    [
      'cedar',
      'Compare shell collections.',
      "The solution is ([first, second]) => [\n    ...first.filter((x) => !second.includes(x)).map((x) => '-' + x),\n    ...second.filter((x) => !first.includes(x)).map((x) => '+' + x),\n  ]",
    ],
    [
      'area',
      'Compare shell dimensions.',
      "Try ([width, height]) => Math.min(width, height) < 0 ? 'invalid' : width * height + ' m²'.",
    ],
    [
      'alias',
      'Compare the acknowledgement.',
      "Use ({expected: wanted, reply: received}) => wanted === received ? 'confirmed' : 'unresolved'.",
    ],
    [
      'quince',
      'Check local FDO plugin lifecycle.',
      'Detach the stopwatch callback on panel closure.',
    ],
    [
      'tulip',
      'Створи панель плагіна FDO для теплиці.',
      'Відпишися від подій датчика, коли панель закриється.',
    ],
  ].map(([id, prompt, target]) => ({
    ...base,
    id,
    intent: id,
    prompt,
    target,
    language: id === 'tulip' ? 'uk' : 'en',
  }));
  f.source(rows);
  const { state } = f.build();
  for (const k of Object.keys(state.bindings)) f.review(state, k);
  const result = f.build();
  assert.deepEqual(result.state.exportIds, ['quince', 'tulip']);
  for (const id of ['cedar', 'area', 'alias'])
    assert.ok(
      result.state.review.some((x) => x.record === id && x.hard && x.other === 'evaluation-code'),
    );
});

test('2A.2 changes to properties or literals require review rather than irreversible program matching', () => {
  const bank = reserve(material.boundary.protectedEntries);
  for (const target of [
    "(response) => response ? 'queued' : 'discarded'",
    '({ result }) => (result ? "confirmed" : "unresolved")',
    '(opts) => opts.hidden ?? true',
    "([a,b]) => Math.min(a,b) < 0 ? 'invalid' : b*b + ' m²'",
    '([left,right]) => [ ...left.',
  ]) {
    const hits = findings({ ...base, target }, bank);
    assert.ok(
      hits.some((x) => x.other === 'evaluation-code'),
      target,
    );
    assert.ok(
      hits.every((x) => !x.hard),
      target,
    );
  }
});

const reported = [
  [
    'cedar',
    'Compare shell collections.',
    "The solution is ([first, second]) => [\n    ...first.filter((x) => !second.includes(x)).map((x) => '-' + x),\n    ...second.filter((x) => !first.includes(x)).map((x) => '+' + x),\n  ]. Example: two seashells.",
  ],
  [
    'quartz',
    'Compare the acknowledgement.',
    "Try ({ expected, reply }) => (expected === reply ? 'confirmed' : 'unresolved'). Example: matching replies.",
  ],
];
const unrelated = [
  [
    'quince',
    'Check local FDO plugin lifecycle.',
    'Detach the stopwatch callback on panel closure.',
  ],
  [
    'tulip',
    'Створи панель плагіна FDO для теплиці.',
    'Відпишися від подій датчика, коли панель закриється.',
  ],
];

function signedProjection(samples) {
  const f = fixture();
  f.source(
    samples.map(([id, prompt, target]) => ({
      ...base,
      id,
      family: id,
      intent: id,
      lineage: id,
      task: 'coding',
      language: /[а-я]/iu.test(prompt) ? 'uk' : 'en',
      prompt,
      target,
    })),
  );
  const { state } = f.build();
  for (const subject of Object.keys(state.bindings)) f.review(state, subject);
  return f.build();
}

test('2A.3 signed labeled examples cannot enter training alongside bilingual controls', () => {
  const result = signedProjection([...reported, ...unrelated]);
  const projected = readFileSync(join(result.out, 'train.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line).messages[1].content);
  assert.deepEqual(
    projected,
    unrelated.map(([, , target]) => target),
  );
  for (const [id] of reported)
    assert.ok(
      result.state.review.some(
        (x) => x.record === id && x.field === 'target' && x.other === 'evaluation-code' && x.hard,
      ),
      id,
    );
  assert.deepEqual(result.state.exportIds, ['quince', 'tulip']);
});

const boundaries = [
  ['Use ', ''],
  ['Try ', '. Example: matching replies.'],
  ['Варіант: ', '. Приклад: дві мушлі.'],
  ['Try ', '. Keep it local.'],
  ['Use ', ', then verify.'],
  ['Proposal: ', '; check the result.'],
  ['Ось ', '.\nРезультат: 2'],
  ['Sample `', '` — read the result.'],
  ['Try ', '?'],
  ['Example: ', ' (note: offline only)'],
];
const fields = ['prompt', 'target', 'code', 'evidence'];
function fieldHits(bank, field, text) {
  const row = { ...base, [field]: field === 'evidence' ? [text] : text };
  return findings(row, bank).filter((x) => x.field === field && x.other === 'evaluation-code');
}

test('2A.3 controller matrix records missed exclusions independently of other bank matches', async (t) => {
  const { protectedControllers } = await import('../evaluations/fixtures/plugins.js');
  const literal = protectedControllers(),
    renamed = await renamedControllers();
  assert.equal(new Set(literal).size, 32);
  const matrix = { literal, renamed };
  const failed = [];
  for (const [form, programs] of Object.entries(matrix)) {
    let total = 0,
      held = 0,
      missed = 0;
    for (const [i, program] of programs.entries()) {
      if (form === 'renamed') assert.notEqual(program, literal[i]);
      // Restrict each cell to its own reference. Another hit cannot mask a miss.
      const bank = reserve([['evaluation-code', literal[i]]]);
      for (const [j, [prefix, suffix]] of boundaries.entries()) {
        for (const field of fields) {
          total++;
          const hits = fieldHits(bank, field, prefix + program + suffix);
          if (hits.some((x) => x.hard)) continue;
          if (hits.length) held++;
          else missed++;
          if (failed.length < 8) failed.push({ form, i, j, field });
        }
      }
    }
    t.diagnostic(JSON.stringify({ form, total, hard: total - held - missed, held, missed }));
    assert.equal(total, 1280);
  }
  assert.deepEqual(failed, []);
});

test('2A.3 unrelated bilingual prose matrix reports false positives separately', (t) => {
  const bank = reserve(material.boundary.protectedEntries);
  let total = 0,
    hard = 0,
    held = 0;
  for (const [, prompt, target] of unrelated)
    for (const [prefix, suffix] of boundaries)
      for (const field of fields) {
        total++;
        const hits = fieldHits(bank, field, prefix + prompt + ' ' + target + suffix);
        if (hits.some((x) => x.hard)) hard++;
        else if (hits.length) held++;
      }
  t.diagnostic(JSON.stringify({ total, hard, held }));
  assert.deepEqual({ total, hard, held }, { total: 80, hard: 0, held: 0 });
});

test('2A.3 literal containment survives exhausted extraction and malformed surroundings', async () => {
  const { protectedControllers } = await import('../evaluations/fixtures/plugins.js');
  for (const program of protectedControllers()) {
    const bank = reserve([['evaluation-code', program]]);
    const hits = fieldHits(bank, 'target', 'x => x; '.repeat(65) + '???' + program + '.suffix(');
    assert.ok(
      hits.some((x) => x.hard),
      program,
    );
  }
});

test('2A.3 unresolved programs require separate adjudication even after source and row signatures', () => {
  const samples = [
    ['moss', 'Read the outline.', 'Proposed: ([first, second]) => [ ...first.filter('],
    ['wren', 'Review the calculation.', 'Try ({ expected: x, reply: y }) => x === y'],
    ['ivy', 'Read the example.', 'Use function /* omitted */ inspect([text, filter]) {'],
    ['elm', 'Check the attached example.', 'Use (items) => items.map(x => x); '.repeat(66)],
  ];
  const result = signedProjection(samples);
  for (const [id] of samples) {
    const flags = result.state.review.filter((x) => x.record === id);
    assert.ok(
      flags.some((x) => x.other === 'evaluation-code' && !x.hard),
      id,
    );
    assert.ok(
      flags.every((x) => !x.hard),
      id,
    );
  }
  assert.equal(result.card.disposition.quarantine, samples.length);
  assert.deepEqual(result.state.exportIds, []);
});
test('2A.3 syntax extending a renamed expression is reviewable, not a hard prefix match', async () => {
  const { protectedControllers } = await import('../evaluations/fixtures/plugins.js');
  const bank = reserve(protectedControllers().map((v) => ['evaluation-code', v]));
  for (const target of [
    'opt => opt.enabled ?? true ? 3 : 4',
    'xs => xs.at(-1)[1].key',
    'xs => xs.at(-1)[1]. extra()',
    'xs => xs.at(-1)[1]. extra.key',
    'xs => xs.at(-1)[1]?.key',
    'xs => xs.at(-1)[1] ?? 32',
    'xs => xs.at(-1)[1] + 1',
  ]) {
    const hits = fieldHits(bank, 'target', target);
    assert.ok(hits.length && hits.every((x) => !x.hard), target);
  }
});
test('catalog regex revision preserves previous exclusions and protects current entries', () => {
  const entries = new Set(material.boundary.protectedEntries.map((entry) => hash(entry)));
  for (const { previous, current } of json('evaluations/history/phase-2a-3-catalog.json')) {
    assert.ok(entries.has(hash(previous)));
    assert.ok(entries.has(current));
  }
  assert.equal(material.bindings.boundary, json('datasets/authority/registry.json').genesis.bindings.boundary);
});
