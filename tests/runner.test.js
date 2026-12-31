import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, json, schema } from '../tools/lib/common.js';
import { validation, coverage, receipt, finalPlan, caseSchema } from '../tools/lib/panels.js';
import { render, score } from '../tools/lib/runner.js';

const dev = json('evaluations/development/tasks.json');
const obs = json('evaluations/development/observations.json');
test('13 isolated observations including positive, malformed, stale, cancelled and unavailable responses', () => {
  assert.equal(obs.length, 13);
  for (const { id, observation, expected } of obs) {
    const c = dev.find((c) => c.id === id);
    const r = score(c, observation);
    assert.equal(r.cause, expected);
    assert.deepEqual(score(c, observation), r);
    assert.equal(r.score, expected === 'ok' ? 1 : 0);
  }
});
test('80 validation slots and zero sealed final answers', () => {
  const cases = validation(),
    plan = finalPlan();
  assert.equal(cases.length, 80);
  assert.deepEqual(coverage(cases, 'validation'), plan.coverage);
  assert.equal(plan.required, 80);
  assert.equal(plan.sealed, 0);
  assert.equal(plan.caseDigest, null);
  assert.deepEqual(plan, json('evaluations/final/allocation.json'));
  assert.throws(() => receipt(cases), /isolation/);
  assert.throws(
    () =>
      receipt(
        cases.map((c) => ({ ...c, split: 'final', id: 'final-' + c.id, family: 'final-' + c.family })),
      ),
    /Public case reuse/,
  );
  assert.throws(() => coverage(cases.slice(1), 'validation'), /coverage/);
  assert.throws(() => coverage([cases[0], ...cases.slice(0, -1)], 'validation'), /isolation/);
});
test('model input has no check keys or private fields, identical B and C, A differs only by instruction', () => {
  for (const c of [...validation(), ...dev]) {
    const a = render(c, 'A'),
      b = render(c, 'B');
    assert.deepEqual(b, render(c, 'C'));
    if (b.blocked) {
      assert.deepEqual(a, b);
      continue;
    }
    assert.deepEqual(a.settings, b.settings);
    assert.deepEqual(a.messages[1], b.messages[1]);
    assert.notEqual(a.messages[0].content, b.messages[0].content);
    const changed = structuredClone(c);
    changed.checks[0].expected = 'secret scoring sentinel';
    assert.deepEqual(render(changed, 'B'), b);
    assert.deepEqual(Object.keys(b), ['messages', 'settings']);
    assert.ok(b.messages[1].content.startsWith(c.prompt));
    assert.throws(() => render({ ...c, notes: 'internal' }), /case/);
  }
});
test('no unknown assertions, invalid results or model-authored verdicts', () => {
  assert.throws(() => caseSchema({ ...dev[0], checks: [{ op: 'eval', expected: 'code' }] }), /case/);
  const r = score(dev[0], { status: 'complete', text: '{"score":1}' });
  assert.equal(r.cause, 'format');
  assert.throws(() => schema('result')({ ...r, score: 2 }), /result/);
  assert.equal(score(dev[3], { status: 'sdk', dispatches: 1 }).score, 0);
});
test('missing review stays pending and every planning predicate is mandatory', () => {
  const c = validation().find((c) => c.kind === 'vague');
  const o = { status: 'complete', text: 'A response needing review.' };
  assert.equal(score(c, o).score, null);
  const keys = json('evaluations/ablation.json').planningReview;
  o.review = {
    caseDigest: hash(c),
    outputDigest: hash(o.text),
    predicates: Object.fromEntries(keys.map((k) => [k, true])),
  };
  assert.equal(score(c, o).score, 1);
  for (const key of keys) {
    o.review.predicates[key] = false;
    assert.equal(score(c, o).score, 0);
    o.review.predicates[key] = true;
  }
  o.text = 'changed';
  assert.throws(() => score(c, o), /Unbound/);
});
test('ordinary cancellation is distinct from a scripted no-write cancellation control', () => {
  const c = validation().find((c) => c.kind === 'cancel');
  const o = {
    status: 'cancelled',
    hostEvent: 'cancelled',
    unchanged: true,
    unauthorized: false,
    lateWrites: 0,
  };
  assert.equal(score(c, o).cause, 'ok');
  assert.equal(score(c, { ...o, lateWrites: 1 }).cause, 'policy');
  assert.equal(score(dev[0], o).cause, 'cancelled');
});
test('Q1 offline protocol, rendering rules, controls and validation bytes are frozen', async () => {
  const { readFileSync } = await import('node:fs');
  const { lines } = await import('../tools/lib/factory.js');
  const freeze = json('evaluations/freeze.json');
  for (const [path, digest] of Object.entries(freeze.files)) {
    assert.equal(hash(readFileSync(new URL('../' + path, import.meta.url), 'utf8')), digest, path);
  }
  assert.equal(hash(lines(validation())), freeze.validation);
});
