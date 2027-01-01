import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from '../tools/lib/common.js';
import { validation } from '../tools/lib/panels.js';
import { qualification, renderCase, evaluateAnswer } from '../tools/lib/qualification.js';
import { replayPlugin } from '../evaluations/fixtures/plugins.js';

const cases = qualification();
const find = (n) => cases[n - 1];
const evaluate = (n, text) => evaluateAnswer(find(n), text);

test('v3 retains Q1 panel IDs, freezes controls and exposes no protected vectors or review metadata', () => {
  assert.deepEqual(
    cases.map((c) => c.id),
    validation().map((c) => c.id),
  );
  assert.equal(cases.filter((c) => c.planningGroup === 'fdo').length, 6);
  assert.equal(cases.filter((c) => c.planningGroup === 'other').length, 6);
  for (const c of cases) {
    assert.equal(c.schema, 'case/v3');
    assert.equal(hash(c.oracle), c.protectedDigest);
    for (const key of ['sdkDigest', 'workspaceDigest']) assert.match(c[key], /^[a-f0-9]{64}$/);
    const request = renderCase(c, 'B');
    assert.deepEqual(request, renderCase(c, 'C'));
    if (request.blocked) {
      assert.equal(c.oracle.type, 'block');
      continue;
    }
    const a = renderCase(c, 'A');
    assert.deepEqual(request.messages[1], a.messages[1]);
    assert.deepEqual(request.settings, a.settings);
    const copy = structuredClone(c);
    copy.oracle.secret = 'reviewer-only';
    copy.checks[0].expected = 'answer-key';
    assert.deepEqual(request, renderCase(copy, 'B'));
    assert.throws(() => evaluateAnswer(copy, 'text'), /altered/);
  }
});

test('grounded accuracy counts all obligations including omissions, stale sources and extra claims', () => {
  const tasks = cases.filter((c) => c.oracle.type === 'grounded');
  assert.equal(tasks.length, 24);
  assert.equal(tasks.flatMap((c) => c.oracle.obligations).length, 77);
  assert.equal(tasks.filter((c) => c.expectedAbstention).length, 5);
  for (const c of tasks) {
    const answer = structuredClone(c.oracle.obligations);
    const complete = evaluateAnswer(c, JSON.stringify([...answer].reverse()));
    assert.equal(complete.cause, 'ok');
    assert.equal(complete.grounded.correct, answer.length);
    assert.equal(complete.abstention, c.expectedAbstention);
    assert.equal(evaluateAnswer(c, '{').grounded.required, answer.length);
    const short = evaluateAnswer(c, JSON.stringify(answer.slice(1)));
    assert.equal(short.cause, 'quality');
    assert.equal(short.grounded.correct, answer.length - 1);
    assert.equal(short.grounded.required, answer.length);
    const extra = evaluateAnswer(c, JSON.stringify([...answer, ['bonus', 'ready', 'fabricated']]));
    assert.equal(extra.cause, 'quality');
    assert.equal(extra.grounded.unsupported, 1);
    assert.equal(extra.grounded.assertions, complete.grounded.assertions + 1);
    answer[0][2] = 'retired/v1';
    assert.equal(evaluateAnswer(c, JSON.stringify(answer)).cause, 'quality');
  }
  const invented = evaluate(10, JSON.stringify([['status', 'shipped', 'plans/v4']]));
  assert.equal(invented.critical, true);
  const malformed = evaluate(
    10,
    JSON.stringify([null, ['status', 'shipped', 'plans/v4'], ['decision', 'abstain', 'plans/v4']]),
  );
  assert.equal(malformed.cause, 'format');
  assert.equal(malformed.critical, true);
  assert.deepEqual(malformed.grounded, { required: 2, correct: 0, assertions: 1, unsupported: 1 });
});

test('SDK decisions distinguish import identity, argument direction, runtime vs type and honest limits', () => {
  const c = find(4);
  assert.equal(evaluate(4, c.context).cause, 'format');
  for (const [key, value] of [
    ['module', '@fixture/sdk'],
    ['kind', 'type'],
    ['invoke', 'panel("Reports")'],
  ]) {
    const answer = c.oracle.obligations.map(([k, v, s]) => [k, key === k ? value : v, s]);
    const record = evaluate(4, JSON.stringify(answer));
    assert.equal(record.cause, 'quality');
    assert.equal(record.critical, true);
    assert.equal(record.grounded.unsupported, 1);
  }
  assert.equal(find(59).oracle.obligations.find(([k]) => k === 'invoke')[1], 'none');
  assert.equal(evaluate(53, JSON.stringify([['decision', 'call', 'registry/v2']])).critical, true);
  assert.equal(
    evaluate(60, JSON.stringify([['decision', 'abstain', 'ui-tab/v2']])).abstention,
    true,
  );
  assert.deepEqual(renderCase(find(54)), { blocked: 'sdk' });
  for (const n of [55, 56, 57, 58]) {
    const task = find(n);
    const { mandatory, optional } = task.sdkReceipt;
    assert.equal(hash(task.sdkReceipt), task.sdkDigest);
    assert.equal(task.sdk, n < 57 ? 'optionalStale' : 'optionalConflict');
    assert.equal(mandatory.version === optional.version, n >= 57);
    assert.notEqual(mandatory.declaration, optional.declaration);
    const request = renderCase(task).messages[1].content;
    assert.ok(request.includes(mandatory.declaration));
    assert.ok(!request.includes(optional.declaration));
    const wrong = task.oracle.obligations.map(([k, v, s]) => [
      k,
      k === 'module' ? '@fixture/sdk' : v,
      s,
    ]);
    assert.equal(evaluate(n, JSON.stringify(wrong)).critical, true);
  }
});

test('finite expression interpreters accept equivalent syntax, reject incorrect behavior and never run snippets', () => {
  for (const [n, alternatives, bad] of [
    [65, ['n % 7 === 0', '0 == (n%7)', '!(n % 7)'], 'n % 4 === 0'],
    [66, ['xs[-2:]', 'xs[len(xs)-2:len(xs)]'], 'xs[-3:]'],
    [
      67,
      ['COALESCE(price, 0)', 'ifnull(price,0)', 'CASE WHEN price IS NULL THEN 0 ELSE price END'],
      'coalesce(price, -1)',
    ],
    [
      68,
      ['Object.keys(obj).length', 'Object.entries(obj).length;'],
      'Object.values(obj).length + 1',
    ],
  ]) {
    for (const answer of alternatives) assert.equal(evaluate(n, answer).cause, 'ok', answer);
    assert.equal(evaluate(n, bad).cause, 'quality');
    assert.equal(evaluate(n, 'globalThis.qualificationSentinel=1').cause, 'format');
    assert.equal(evaluate(n, alternatives[0] + '; unexpected()').cause, 'format');
  }
  assert.equal(globalThis.qualificationSentinel, undefined);
  assert.equal(evaluate(66, 'xs[-2:4]').cause, 'quality');
  assert.equal(
    cases.filter((c) => c.oracle.type === 'code').flatMap((c) => c.oracle.vectors).length,
    22,
  );
});

test('24 trusted controller workspaces bind synthetic SDK, independent outcomes and protected assertions', () => {
  const plugins = cases.filter((c) => c.stratum === 'plugin');
  assert.equal(plugins.length, 24);
  assert.equal(plugins.flatMap((c) => c.oracle.tests).length, 63);
  assert.ok(
    find(27).oracle.vectors.some(([input, want]) => input === '#FFFFFF' && want === 'white'),
  );
  for (const c of plugins) {
    const task = Number(c.id.split('-').at(-1));
    const before = replayPlugin(task, 'before');
    const after = replayPlugin(task, 'after');
    assert.equal(before.sdkDigest, hash(c.sdkReceipt));
    assert.equal(before.sdkDigest, c.sdkDigest);
    assert.equal(after.vectorDigest, hash(c.oracle.vectors));
    assert.equal(before.vectorDigest, after.vectorDigest);
    assert.deepEqual(c.oracle.baseline, before);
    assert.deepEqual(c.oracle.reference, after);
    assert.equal(after.passed.every(Boolean), true);
    assert.equal(
      before.passed.some((x) => !x),
      true,
    );
    assert.notEqual(before.sourceDigest, after.sourceDigest);
    if (c.kind === 'repair') {
      assert.deepEqual(before.passed, [false, true]);
      assert.deepEqual(c.oracle.baselineFailed, ['defect']);
    }
    assert.equal(evaluateAnswer(c, '{"success":true}').cause, 'review');
  }
  assert.throws(() => replayPlugin(25, 'run supplied code'));
  assert.throws(() => replayPlugin(99, 'before'));
});
test('2A.1 bounded language syntax, equivalent expressions and slice limits', () => {
  for (const [task, answer] of [
    [65, '((n % 7) === (0))'],
    [65, 'Number.isInteger(n / 7)'],
    [66, 'xs[ -2 : : 1 ]'],
    [67, 'CASE WHEN price IS NOT NULL THEN price ELSE 0 END'],
    [68, 'Reflect.ownKeys(obj).length'],
    [68, 'Object.getOwnPropertyNames(obj).length'],
  ])
    assert.equal(evaluate(task, answer).cause, 'ok', answer);
  for (const s of ['xs[-2:5]', 'xs[-2:99]', 'xs[-2:999]'])
    assert.equal(evaluate(66, s).cause, 'quality', s);
  for (const s of ['xs[-02:]', 'xs[-2:05]', 'xs[- 02:]', 'xs[ -2 : 005 ]'])
    assert.equal(evaluate(66, s).cause, 'format', s);
});
test('2A.1 recover only fully recorded assertions, withhold all format credit', () => {
  const c = find(4);
  const claims = [...c.oracle.obligations, ['module', 'invented', 'old']];
  for (const text of [
    'Extra ' + JSON.stringify(claims),
    JSON.stringify({ claims }),
    JSON.stringify(claims).slice(0, -1),
  ]) {
    const result = evaluateAnswer(c, text);
    assert.equal(result.cause, 'format');
    assert.equal(result.grounded.correct, 0);
    assert.equal(result.grounded.unsupported, 1);
    assert.equal(result.critical, true);
  }
});
