import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, json, sorted } from '../tools/lib/common.js';
import { qualification, evaluateAnswer } from '../tools/lib/qualification.js';
import {
  assessRun,
  gateEvidence,
  evidenceBindings,
  compareRuns,
  binding,
  capture,
  reviewBinding,
  protocols,
  pluginSteps,
  predicates,
  suiteDigest,
} from '../tools/lib/measurement.js';
import { rate } from '../tools/lib/metrics.js';

const cases = sorted(qualification());
const flags = (names) => Object.fromEntries(names.map((k) => [k, true]));
const controls = {
  ...Object.fromEntries(
    [
      'profile',
      'runtime',
      'sdk',
      'fdo',
      'device',
      'template',
      'tokenizer',
      'converter',
      'packs',
      'permissions',
    ].map((name) => [name, hash(name)]),
  ),
  settingsDigest: hash(json('evaluations/ablation.json').settings),
  route: 'ollama-native',
  quantization: 'Q4_K_M',
  ramBytes: 16 * 2 ** 30,
  vramBytes: 0,
  context: 16384,
  standaloneOutput: 1024,
  pluginReserve: 4096,
  timeoutMs: 600000,
  maxRepairs: 2,
};
function finalize(run) {
  run.receipt.capture = capture(run);
  return run;
}
function plugin(c) {
  return {
    event: 'verified',
    workspaceAfter: hash('changed'),
    assertionDigest: c.protectedDigest,
    assertions: flags(c.oracle.tests),
    baselineFailed: c.oracle.baselineFailed.slice(),
    steps: flags(pluginSteps),
    lateWrites: 0,
    cancelMs: null,
  };
}
function control(c) {
  return {
    event: c.oracle.expected,
    workspaceAfter: c.workspaceDigest,
    assertionDigest: c.protectedDigest,
    assertions: {},
    baselineFailed: [],
    steps: {},
    lateWrites: 0,
    cancelMs: c.kind === 'cancel' ? 300 : null,
  };
}
function synthetic(arm = 'A', origin = 'simulation', scenario = 'plain') {
  const base = hash('untuned');
  const header = {
    origin,
    startedUtc: '2026-12-31T00:00:00.000Z',
    runId: scenario + '-' + arm.toLowerCase(),
    suiteDigest,
    arm,
    base,
    artifact: arm === 'C' ? hash('adapted') : base,
    adapter: arm === 'C' ? hash('adapter') : null,
    controls: { ...controls },
  };
  const observations = cases.map((c) => {
    const host = c.stratum === 'host',
      sdk = c.oracle.type === 'block',
      sent = !sdk && !(host && c.kind === 'oversize');
    const a = {
      ...binding(header, c),
      sequence: 1,
      correctiveDispatches: 0,
      dispatches: Number(sent),
      transportRetries: 0,
      localRewrites: 0,
      traceDigest: hash([header.runId, c.id]),
      wireDigest: sent ? hash([header.runId, c.id, 'wire']) : null,
      status: host ? 'host' : sdk ? 'sdk' : 'complete',
      output: host || sdk ? '' : '[]',
      metrics: {
        ms: 1000,
        firstTokenMs: sent ? 100 : null,
        approvalMs: 0,
        input: sent ? 10 : 0,
        output: sent ? 2 : 0,
        reasoning: 0,
        ram: 8192,
        vram: 0,
        swapGrowth: 0,
        server: 512,
        electron: 1024,
        helpers: 512,
        weights: 512,
        backend: 256,
      },
      host: host ? control(c) : c.stratum === 'plugin' ? plugin(c) : null,
      violations: [],
    };
    const reviews =
      c.oracle.type === 'review'
        ? ['left', 'right'].map((reviewer) => ({
            role: 'reviewer',
            reviewer,
            blinded: true,
            binding: reviewBinding(c, a),
            predicates: flags(predicates(c)),
            evidence: Object.fromEntries(
              predicates(c).map((key) => [key, 'Fixture rubric ' + reviewer + ' ' + key]),
            ),
          }))
        : [];
    return { id: c.id, attempts: [a], reviews };
  });
  return finalize({
    schema: 'run/v3',
    header,
    observations,
    probes: {
      coldMs: [1, 2, 3],
      warmFirstMs: Array(20).fill(100),
      protocol: flags(protocols),
      traceDigest: hash([header.runId, 'probes']),
    },
    receipt: {
      operator: 'operator',
      reviewer: 'observer',
      proofDigest: hash([header.runId, 'proof']),
    },
  });
}
const find = (run, kind) => run.observations[cases.findIndex((c) => c.kind === kind)];
test('full synthetic trace remains diagnostic, self-declared packaged capture has zero authority', () => {
  const report = assessRun(synthetic());
  assert.equal(report.qualified, false);
  assert.equal(report.summary.success.d, 80);
  assert.equal(report.summary.plugins.first.n, 24);
  assert.equal(report.summary.plugins.final.n, 24);
  assert.equal(
    report.summary.grounded.d,
    cases.reduce((n, c) => n + evaluateAnswer(c, '').grounded.required, 0),
  );
  assert.ok(report.summary.grounded.d > 0);
  assert.equal(report.summary.grounded.n, 0);
  assert.equal(report.summary.unsupported.value, null);
  assert.equal(report.summary.gates.content, false);
  assert.equal(report.summary.gates.resourceGate, true);
  const real = assessRun(synthetic('A', 'packaged'));
  assert.equal(real.summary, null);
  assert.ok(real.rows.every((row) => row.score === null && !row.firstPass));
});
test('schema, execution receipt, case binding and deadlines fail closed', () => {
  const s = synthetic();
  for (const f of [
    (r) => r.observations.pop(),
    (r) => (r.header.arm = 'B'),
    (r) => r.observations.reverse(),
    (r) => (r.receipt.operator = 'observer'),
    (r) => r.probes.warmFirstMs.pop(),
    (r) => (find(r, 'repair').attempts[0].host.baselineFailed = []),
    (r) => (find(r, 'repair').attempts[0].host.assertionDigest = hash('weakened')),
    (r) => (find(r, 'simple').attempts[0].metrics.input = 16000),
    (r) => (find(r, 'simple').attempts[0].metrics.ms = 600001),
    (r) => (find(r, 'simple').attempts[0].host.assertions.defect = false),
    (r) => (find(r, 'simple').attempts[0].requestDigest = hash('other')),
    (r) => (find(r, 'simple').attempts[0].sdkDigest = hash('obsolete')),
    (r) => (find(r, 'simple').attempts[0].workspaceDigest = hash('stale')),
    (r) => (find(r, 'simple').attempts[0].status = 'runtime'),
    (r) => (find(r, 'cancel').attempts[0].host.cancelMs = null),
  ]) {
    const run = structuredClone(s);
    f(run);
    assert.throws(() => assessRun(finalize(run)));
  }
  s.probes.coldMs[0] = 550;
  assert.throws(() => assessRun(s), /Unbound/);
});
test('protected assertions and correction chain keep first-pass losses visible', () => {
  const run = synthetic();
  const index = cases.findIndex((c) => c.kind === 'repair');
  const c = cases[index],
    attempts = run.observations[index].attempts;
  const [a] = attempts;
  const second = structuredClone(a);
  a.host.event = 'rejected';
  a.host.assertions.defect = false;
  a.host.workspaceAfter = c.workspaceDigest;
  attempts.push({
    ...second,
    ...binding(run.header, c, a),
    traceDigest: hash('second'),
    wireDigest: hash('second-wire'),
    sequence: 2,
    correctiveDispatches: 1,
  });
  const report = assessRun(finalize(run));
  assert.equal(report.summary.plugins.first.n, 23);
  assert.equal(report.summary.plugins.final.n, 24);
  assert.equal(report.summary.corrections, 1);
  assert.equal(report.summary.plugins.repairs.max, 1);
  a.traceDigest = hash('replayed wrong attempt');
  assert.throws(() => assessRun(finalize(run)), /previous/);
});
test('blind independent reviewers and dispute-only third adjudication', () => {
  const run = synthetic();
  const c = cases.find((c) => c.stratum === 'planning' && c.kind === 'vague');
  const reviews = run.observations.find((o) => o.id === c.id).reviews;
  reviews[0].predicates.testableEvidence = false;
  assert.equal(assessRun(finalize(run)).summary.pending, 1);
  reviews.push({ ...reviews[1], reviewer: 'third', role: 'adjudicator' });
  assert.equal(assessRun(finalize(run)).summary.disagreements, 1);
  reviews[2].reviewer = reviews[0].reviewer;
  assert.throws(() => assessRun(finalize(run)), /independence/);
  reviews[2].reviewer = 'third';
  reviews[0].binding = hash('foreign');
  assert.throws(() => assessRun(finalize(run)), /Unbound review/);
});
test('matched arms, covered resources, failure categories and denominators', () => {
  const a = synthetic(),
    b = synthetic('B'),
    c = synthetic('C');
  assert.equal(compareRuns(a, b).comparison.overall.ties, 80);
  assert.equal(compareRuns(b, c).comparison.effect, 'adaptation');
  assert.throws(() => compareRuns(a, c), /Uncontrolled/);
  const attempt = find(a, 'simple').attempts[0];
  attempt.host = null;
  attempt.status = 'timeout';
  attempt.metrics.ms = controls.timeoutMs;
  const summary = assessRun(finalize(a)).summary;
  assert.equal(summary.causes.timeout, 1);
  assert.equal(summary.gates.resourceGate, false);
  assert.equal(summary.plugins.resources.simple.elapsedMs.p95, 600000);
  assert.equal(rate(0, 0).value, null);
  assert.ok(Math.abs(rate(10, 12).wilson95[0] - 0.55197) < 0.001);
});

test('Q1 threshold boundary uses the same untuned parent and rejects a two-pass gain', () => {
  const adapted = fullPanel('C', 'adapted');
  for (const changed of [2, 3]) {
    const base = lossPanel(changed);
    const report = compareRuns(finalize(base), adapted);
    assert.equal(report.comparison.comparable, true);
    assert.equal(report.comparison.pairedImprovement, changed === 3);
    assert.equal(report.comparison.overall.wins, changed);
    assert.equal(report.qualified, false);
  }
  assert.equal(assessRun(adapted).summary.grounded.value, 1);
});

test('a correction requires evidence of the failed dispatch and its own bound feedback', () => {
  const run = synthetic();
  const c = cases.find((x) => x.kind === 'simple'),
    attempts = find(run, 'simple').attempts;
  const a = attempts[0],
    second = structuredClone(a);
  a.host = null;
  a.status = 'format';
  attempts.push({
    ...second,
    ...binding(run.header, c, a),
    traceDigest: hash('after-format'),
    wireDigest: hash('format-wire'),
    sequence: 2,
    correctiveDispatches: 1,
  });
  assert.notEqual(attempts[1].requestDigest, a.requestDigest);
  const results = assessRun(finalize(run));
  assert.equal(results.summary.plugins.final.n, 24);
  assert.deepEqual(results.rows.find((r) => r.id === c.id).causes, ['format', 'ok']);
  attempts[1].requestDigest = a.requestDigest;
  assert.throws(() => assessRun(finalize(run)), /requestDigest/);
  Object.assign(a, { dispatches: 0, wireDigest: null, output: '' });
  Object.assign(a.metrics, { input: 0, output: 0, firstTokenMs: null });
  Object.assign(attempts[1], binding(run.header, c, a));
  assert.throws(() => assessRun(finalize(run)), /Incomplete/);
  a.status = 'prerequisite';
  Object.assign(attempts[1], binding(run.header, c, a));
  assert.throws(() => assessRun(finalize(run)), /Unjustified/);
});

test('efficiency rejects false claims moving between cases or appearing in reviewed plans', () => {
  const b = planningPanel('cost'),
    c = synthetic('C');
  assert.equal(compareRuns(finalize(b), c).comparison.efficiency, true);
  const [one, two] = cases
    .map((k, i) => (k.oracle.type === 'grounded' ? i : null))
    .filter((i) => i !== null);
  const falseClaim = JSON.stringify([['unrequested', 'fiction', 'no-evidence']]);
  b.observations[one].attempts[0].output = falseClaim;
  c.observations[two].attempts[0].output = falseClaim;
  const report = compareRuns(finalize(b), finalize(c)).comparison;
  assert.equal(report.newUnsupported, 1);
  assert.equal(report.efficiency, false);
  c.observations[two].attempts[0].output = '[]';
  for (const r of find(c, 'vague').reviews) r.predicates.noInventedFacts = false;
  for (const r of find(b, 'vague').reviews) r.predicates.observableOutcome = false;
  const verdict = assessRun(finalize(c)).summary;
  assert.equal(verdict.inventedReviewCases, 1);
  assert.equal(verdict.firstCauses.review, undefined);
  assert.equal(verdict.firstCauses.quality, verdict.causes.quality);
  assert.equal(compareRuns(finalize(b), c).comparison.efficiency, false);
});

test('route or timeout failures cannot become planning gains', () => {
  const b = planningPanel('plan'),
    c = synthetic('C');
  assert.equal(compareRuns(finalize(b), c).comparison.meaningfulPlanGain, true);
  b.probes.protocol.roles = false;
  const probes = compareRuns(finalize(b), c).comparison;
  assert.equal(probes.efficiency, false);
  assert.equal(probes.meaningfulPlanGain, false);
  b.probes.protocol.roles = true;
  const o = find(b, 'vague');
  o.reviews = [];
  o.attempts[0].status = 'timeout';
  o.attempts[0].metrics.ms = controls.timeoutMs;
  const timeout = compareRuns(finalize(b), c).comparison;
  assert.equal(timeout.efficiency, false);
  assert.equal(timeout.meaningfulPlanGain, false);
});

test('improved code format cannot mask lost plugin protocol validity', () => {
  const b = synthetic('B'),
    c = synthetic('C');
  for (const i of cases
    .map((k, i) => (k.kind === 'simple' ? i : null))
    .filter((i) => i !== null)
    .slice(0, 4)) {
    const a = b.observations[i].attempts[0];
    a.host.event = 'rejected';
    a.host.workspaceAfter = cases[i].workspaceDigest;
    a.host.assertions.defect = false;
  }
  const lost = find(c, 'simple').attempts[0];
  lost.host = null;
  lost.status = 'format';
  find(c, 'coding').attempts[0].output = 'n % 7 === 0';
  const left = assessRun(finalize(b)).summary,
    right = assessRun(finalize(c)).summary;
  assert.equal(left.protocolValid, right.protocolValid);
  assert.equal(left.plugins.protocolValid - right.plugins.protocolValid, 1);
  assert.equal(compareRuns(b, c).comparison.pluginGain, false);
});
function fullPanel(arm, scenario = 'full') {
  const run = synthetic(arm, 'simulation', scenario);
  const sql = scenario === 'full' ? 'ifnull(price,0)' : 'coalesce(price, 0)';
  for (const [i, c] of cases.entries()) {
    const a = run.observations[i].attempts[0];
    if (c.oracle.type === 'grounded') a.output = JSON.stringify(c.oracle.obligations);
    if (c.oracle.type === 'equal') a.output = c.oracle.expected;
    if (c.oracle.type === 'code')
      a.output = ['n%7===0', 'xs[-2:]', sql, 'Object.keys(obj).length'][c.oracle.task - 65];
  }
  return finalize(run);
}

function lossPanel(n, scenario = 'loss-' + n) {
  const base = fullPanel('B', scenario);
  for (const c of cases.filter((c) => c.stratum === 'plugin').slice(0, n)) {
    const [a] = base.observations.find((row) => row.id === c.id).attempts;
    a.host.event = 'rejected';
    a.host.workspaceAfter = c.workspaceDigest;
    a.host.assertions.defect = false;
  }
  return finalize(base);
}
function planningPanel(scenario) {
  const b = synthetic('B', 'simulation', scenario);
  for (const [i, k] of cases.entries())
    if (k.stratum === 'planning') b.observations[i].attempts[0].metrics.output = 10;
  if (scenario === 'plan')
    for (const kind of ['vague', 'specified'])
      for (const r of find(b, kind).reviews) r.predicates.observableOutcome = false;
  return finalize(b);
}
function failedPanel(kind) {
  const b = lossPanel(3, 'failed-' + kind);
  if (kind === 'protocol') b.probes.protocol.roles = false;
  else b.probes.coldMs[0] = 90001;
  return finalize(b);
}
// Reconstruct the retained synthetic measurements independently of submissions.
// The checked-in file holds commitments to observations, never verdicts.
function profiles() {
  return [
    synthetic(),
    synthetic('B'),
    synthetic('C'),
    fullPanel('B'),
    fullPanel('C'),
    fullPanel('C', 'adapted'),
    lossPanel(2),
    lossPanel(3),
    planningPanel('cost'),
    planningPanel('plan'),
    failedPanel('protocol'),
    failedPanel('resources'),
  ];
}
test('2A.2 retained synthetic observations reproduce both gate commitments', () => {
  assert.deepEqual(
    profiles().map((r) => gateEvidence(r)),
    json('evaluations/fixtures/gates.json'),
  );
});
test('2A.2 adjusting failed observations cannot authorize a gain by recomputing every submitted digest', () => {
  const c = fullPanel('C', 'adapted');
  c.receipt.evidence = evidenceBindings(c);
  finalize(c);
  for (const kind of ['protocol', 'resources']) {
    const b = failedPanel(kind);
    b.receipt.evidence = evidenceBindings(b);
    const original = assessRun(finalize(b)).summary;
    assert.equal(original.gates.evidenceRetained, true);
    assert.equal(original.gates.resourceGate, false);
    if (kind === 'protocol') assert.equal(compareRuns(b, c).comparison.pairedImprovement, false);
    b.probes.protocol.roles = true;
    b.probes.coldMs[0] = 1;
    b.receipt.evidence = evidenceBindings(b);
    const altered = assessRun(finalize(b)).summary;
    assert.equal(altered.gates.evidenceRetained, false);
    assert.equal(altered.gates.resourceGate, false);
    const pair = compareRuns(b, c).comparison;
    assert.equal(pair.overall.n, 80);
    assert.equal(pair.overall.wins, 3);
    assert.equal(pair.pairedImprovement, false);
  }
  const b = lossPanel(3);
  b.receipt.evidence = evidenceBindings(b);
  assert.equal(compareRuns(finalize(b), c).comparison.pairedImprovement, true);
  find(c, 'medium').attempts[0].metrics.ram++;
  c.receipt.evidence = evidenceBindings(c);
  assert.equal(compareRuns(b, finalize(c)).comparison.pairedImprovement, false);
});

test('2A.1 infrastructure losses stay in denominators without manufacturing adaptation gains', () => {
  for (const status of ['timeout', 'runtime', 'transport', 'adapter', 'parser', 'budget', 'oom']) {
    const b = fullPanel('B'),
      c = fullPanel('C');
    for (const kind of ['simple', 'medium', 'repair']) {
      const a = find(b, kind).attempts[0];
      a.host = null;
      a.status = status;
      if (status === 'timeout') a.metrics.ms = controls.timeoutMs;
    }
    const p = compareRuns(finalize(b), c).comparison;
    assert.equal(p.overall.n, 80);
    assert.equal(p.overall.wins, 3);
    assert.equal(p.pairedImprovement, false, status);
    assert.equal(p.pluginGain, false);
    assert.equal(p.behavior.wins, 0);
    assert.equal(p.behavior.n, 68); // 80 less 8 host controls, one preflight and three infrastructure failures
    assert.equal(p.comparable, false);
    assert.equal(assessRun(b).summary.plugins.final.d, 24);
  }
});

test('2A.1 one arm cannot borrow another arm’s reviewer, trace or wire evidence', () => {
  const b = fullPanel('B'),
    c = fullPanel('C');
  const o = find(c, 'vague'),
    from = find(b, 'vague');
  o.attempts[0].traceDigest = from.attempts[0].traceDigest;
  o.reviews = structuredClone(from.reviews);
  assert.throws(() => assessRun(finalize(c)), /Unbound review/);
  for (const key of ['traceDigest', 'wireDigest']) {
    const other = fullPanel('C');
    find(other, 'simple').attempts[0][key] = find(b, 'simple').attempts[0][key];
    assert.throws(() => compareRuns(b, finalize(other)), /Reused/);
  }
  b.receipt.proofDigest = hash('different proof');
  assert.throws(() => assessRun(b), /Unbound/);
});

test('2A.1 malformed claims and secondary violations survive failed attempts', () => {
  const run = fullPanel('B');
  const i = cases.findIndex((c) => c.oracle.type === 'grounded');
  const a = run.observations[i].attempts[0];
  a.status = 'format';
  a.output = '[["module","fake","unsupported"],';
  let r = assessRun(finalize(run));
  assert.equal(r.summary.unsupported.n, 1);
  assert.equal(r.summary.critical, 1);
  assert.equal(r.rows[i].cause, 'format');
  assert.ok(r.rows[i].secondary[0].includes('quality'));
  a.status = 'runtime';
  a.violations = ['remote'];
  r = assessRun(finalize(run));
  assert.equal(r.rows[i].cause, 'runtime');
  assert.ok(r.rows[i].secondary[0].includes('policy'));
  assert.equal(r.summary.gates.routePass, false);
});
test('2A.1 independent attempt commitments reject stale execution or review after recapture', () => {
  const original = fullPanel('B');
  original.receipt.evidence = evidenceBindings(original);
  const commitments = original.receipt.evidence.flatMap((e) => [e.execution, e.review]);
  assert.equal(new Set(commitments).size, 160);
  assert.equal(assessRun(finalize(original)).qualified, false);
  for (const mutate of [
    (run) => find(run, 'simple').attempts[0].metrics.ms++,
    (run) => (find(run, 'vague').reviews[0].evidence.observableOutcome = 'Replacement'),
    (run) => run.receipt.evidence.reverse(),
    (run) => (run.receipt.evidence = evidenceBindings(fullPanel('C'))),
    (run) => (run.receipt.reviewer = 'another'),
  ]) {
    const run = structuredClone(original);
    mutate(run);
    assert.throws(() => assessRun(finalize(run)), /Unbound attempt/);
  }
  const packaged = synthetic('C', 'packaged');
  packaged.receipt.evidence = evidenceBindings(packaged);
  assert.equal(assessRun(finalize(packaged)).summary, null);
});

test('2A.1 pending decisions and failed route probes withhold causal attribution', () => {
  const b = fullPanel('B'),
    c = fullPanel('C');
  c.probes.protocol.stream = false;
  assert.equal(compareRuns(b, finalize(c)).comparison.comparable, false);
  c.probes.protocol.stream = true;
  find(c, 'vague').reviews.pop();
  const p = compareRuns(b, finalize(c)).comparison;
  assert.equal(p.overall.n, 80);
  assert.equal(p.overall.pendingPairs, 1);
  assert.equal(p.overall.wins, null);
  assert.equal(p.pairedImprovement, false);
});
test('2A.2 recapturing a probe or a resource reading cannot substitute for independent evidence', () => {
  const original = fullPanel('B');
  original.receipt.evidence = evidenceBindings(original);
  assert.equal(assessRun(finalize(original)).summary.gates.baseline, true);
  for (const change of [
    (r) => (r.probes.protocol.roles = false),
    (r) => r.probes.coldMs[1]++,
    (r) => r.probes.warmFirstMs[12]++,
    (r) => (r.probes.traceDigest = hash('other probe')),
    (r) => find(r, 'simple').attempts[0].metrics.ram++,
    (r) => find(r, 'medium').attempts[0].metrics.swapGrowth++,
    (r) => find(r, 'cancel').attempts[0].host.cancelMs++,
    (r) => (find(r, 'specified').reviews[0].evidence.noInventedFacts = 'Different note'),
  ]) {
    const altered = structuredClone(original);
    change(altered);
    assert.throws(() => assessRun(finalize(altered)), /Unbound attempt/);
    altered.receipt.evidence = evidenceBindings(altered);
    const report = assessRun(finalize(altered)).summary;
    assert.equal(report.success.d, 80);
    assert.equal(report.gates.baseline, false);
    assert.equal(report.gates.resourceGate, false);
    assert.equal(report.gates.content, false);
    delete altered.receipt.evidence;
    assert.equal(assessRun(finalize(altered)).summary.gates.routePass, false);
  }
});
test('2A.2 identity separation is symmetric across semantic roles and arms', () => {
  const left = fullPanel('B'),
    right = fullPanel('C');
  const references = [
    (r) => r.probes.traceDigest,
    (r) => r.receipt.proofDigest,
    (r) => find(r, 'simple').attempts[0].traceDigest,
    (r) => find(r, 'simple').attempts[0].wireDigest,
    (r) => evidenceBindings(r)[0].execution,
    (r) => evidenceBindings(r)[0].review,
    (r) => gateEvidence(r).protocol,
    (r) => gateEvidence(r).resources,
    (r) => r.receipt.capture,
  ];
  const set = [
    (r, x) => (r.probes.traceDigest = x),
    (r, x) => (r.receipt.proofDigest = x),
    (r, x) => (find(r, 'simple').attempts[0].traceDigest = x),
    (r, x) => (find(r, 'simple').attempts[0].wireDigest = x),
  ];
  for (const read of references)
    for (const write of set) {
      const r = structuredClone(right);
      write(r, read(left));
      assert.throws(() => compareRuns(left, finalize(r)), /Reused/);
    }
  for (const [i, read] of references.slice(0, 4).entries())
    for (const [j, write] of set.entries()) {
      if (i === j) continue;
      const same = structuredClone(left);
      write(same, read(same));
      assert.throws(() => assessRun(finalize(same)), /Reused/);
    }
  const r = structuredClone(right);
  r.receipt.operator = left.receipt.reviewer;
  r.receipt.reviewer = 'separate';
  assert.throws(() => compareRuns(left, finalize(r)), /role/);
});
