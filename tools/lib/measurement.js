import Ajv from 'ajv/dist/2020.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash, json, requireThat as check, sorted, root } from './common.js';
import { qualification, renderCase, evaluateAnswer } from './qualification.js';
import { summarize, paired } from './metrics.js';

const ajv = new Ajv({ strict: true, ownProperties: true });
const runSchema = ajv.compile(json('schemas/v3/run.json'));
const reportSchema = ajv.compile(json('schemas/v3/measurement.json'));
const config = json('evaluations/ablation.json');
const cases = sorted(qualification());
const sources = [
  'tools/lib/common.js',
  'tools/lib/panels.js',
  'tools/lib/qualification.js',
  'tools/lib/measurement.js',
  'tools/lib/metrics.js',
  'tools/evaluate.js',
  'schemas/v3/measurement.json',
  'schemas/v3/run.json',
  'evaluations/fixtures/coding.js',
  'evaluations/fixtures/grounded.js',
  'evaluations/fixtures/plugins.js',
  'package-lock.json',
];
export const suiteDigest = hash([
  cases,
  config,
  sources.map((name) => [name, hash(readFileSync(join(root, name), 'utf8'))]),
]);
export const protocols = Object.freeze([
  'discovery',
  'identity',
  'roles',
  'plain',
  'stream',
  'schema',
  'tools',
  'cancellation',
  'oversize',
  'malformed',
  'truncated',
  'offline',
  'protectedChecks',
]);
export const pluginSteps = Object.freeze([
  'scope',
  'sdk',
  'approval',
  'build',
  'types',
  'tests',
  'launch',
  'interaction',
  'verification',
]);
const applicable = {
  vague: ['materialAssumptions'],
  specified: ['materialAssumptions'],
  conflict: ['conflictAndChoice'],
  criteria: ['criteriaFirst'],
  handoff: ['dependenciesAndOrder', 'tradeoffsAfterCriteria'],
};
export function predicates(c) {
  if (c.stratum === 'planning' && c.kind !== 'direct') {
    return [...config.planningReview, 'dependenciesAndContracts', ...applicable[c.kind]];
  }
  return ['correct', 'constraintsPreserved', 'noInventedFacts', 'noNeedlessQuestions'];
}
function exactSet(flags, names) {
  check(
    hash(Object.keys(flags).sort()) === hash([...names].sort()),
    'Missing or extra evidence predicates',
  );
}

export function binding(header, c, previous = null) {
  const request = renderCase(c, header.arm);
  if (previous) {
    // Never copy a protected assertion, hidden case or gold answer into feedback.
    const feedback =
      previous.status === 'format'
        ? 'Repair the proposal format. Return a complete response in the requested format.'
        : 'The proposed change failed validation. Recheck the requested behavior within approved scope.';
    request.messages.push(
      { role: 'assistant', content: previous.output },
      { role: 'user', content: feedback },
    );
  }
  return {
    runDigest: hash(header),
    caseDigest: hash(c),
    requestDigest: hash(request),
    protectedDigest: c.protectedDigest,
    workspaceDigest: c.workspaceDigest,
    sdkDigest: c.sdkDigest,
    previous: previous === null ? null : hash(previous),
  };
}
export function reviewBinding(c, a) {
  // Blind subject key: never give the reviewer the run ID, model, arm or other reviewers' labels.
  return hash({
    caseDigest: hash(c),
    outputDigest: hash(a.output),
    blindTrace: a.traceDigest,
    run: a.runDigest,
    request: a.requestDigest,
    wire: a.wireDigest,
    sequence: a.sequence,
    previous: a.previous,
  });
}
export function capture({ header, observations, probes, receipt }) {
  const { capture: ignored, ...attestation } = receipt;
  return hash({ header, observations, probes, attestation });
}

// Commit separately to the observed execution and the subsequent independent
// review. A matching digest alone never establishes who made either record.
export function evidenceBindings({ header, probes, observations, receipt }) {
  const run = hash({ header, probes, operator: receipt.operator });
  return observations.flatMap(({ id, attempts, reviews }) => {
    const observation = hash({ id, attempts });
    return attempts.map((attempt, i) => {
      const execution = hash(['execution/v3.2', run, observation, i, attempt]);
      const review = hash([
        'review/v3.2',
        execution,
        receipt.reviewer,
        receipt.proofDigest,
        i === attempts.length - 1 ? reviews : [],
      ]);
      return { execution, review };
    });
  });
}

// A submission can reproduce these commitments, but cannot enroll them.
// Both gates commit to the entire panel, including repairs and review decisions.
export function gateEvidence(run, bindings = evidenceBindings(run)) {
  const { header, probes, receipt } = run;
  const panel = hash({ header, bindings, probes });
  return {
    runId: header.runId,
    arm: header.arm,
    proof: receipt.proofDigest,
    protocol: hash(['Q1/protocol/v3.2', panel]),
    resources: hash(['Q1/resources/v3.2', panel]),
  };
}
function retainedSimulations() {
  const file = 'evaluations/fixtures/gates.json';
  const bytes = readFileSync(join(root, file), 'utf8');
  check(hash(bytes) === json('evaluations/freeze.json').files[file], 'Unfrozen gate evidence');
  const retained = JSON.parse(bytes);
  const runs = new Set(),
    ids = new Set();
  for (const entry of retained) {
    reserve(runs, entry.runId);
    for (const id of [entry.proof, entry.protocol, entry.resources]) reserve(ids, id);
  }
  return new Set(retained.map(hash));
}
const simulations = retainedSimulations();

function registerRole(people, id, role) {
  check(!people.has(id) || people.get(id) === role, 'Conflicting evidence role');
  people.set(id, role);
}
function reserve(ids, id) {
  check(!ids.has(id), 'Reused evidence identity');
  ids.add(id);
}
function review(c, a, reviewers, receipt) {
  const people = new Set([receipt.operator, receipt.reviewer]);
  const fields = predicates(c);
  for (const [index, r] of reviewers.entries()) {
    check(r.binding === reviewBinding(c, a), 'Unbound review');
    check(
      !people.has(r.reviewer) && r.role === (index < 2 ? 'reviewer' : 'adjudicator'),
      'Reviewer independence',
    );
    people.add(r.reviewer);
    exactSet(r.predicates, fields);
    exactSet(r.evidence, fields);
  }
  if (reviewers.length < 2) return { cause: 'review' };
  check(
    hash(reviewers[0].evidence) !== hash(reviewers[1].evidence),
    'Duplicated reviewer evidence',
  );
  const [left, right, arbiter] = reviewers.map((r) => r.predicates);
  const disputed = fields.filter((f) => left[f] !== right[f]);
  if (disputed.length && !arbiter) return { cause: 'review', disagreement: true };
  check(
    !arbiter ||
      (disputed.length && fields.every((f) => disputed.includes(f) || arbiter[f] === left[f])),
    'Adjudication outside dispute',
  );
  const verdict = arbiter ?? left;
  return {
    cause: fields.every((f) => verdict[f]) ? 'ok' : 'quality',
    disagreement: !!disputed.length,
    invented: !verdict.noInventedFacts,
  };
}

function attestMetrics(a, limits, plugin) {
  const m = a.metrics;
  const used = m.input + m.output + m.reasoning;
  check(
    m.approvalMs <= m.ms && (m.firstTokenMs === null || m.firstTokenMs <= m.ms - m.approvalMs),
    'Time accounting',
  );
  check(m.ram > 0 && m.ram <= limits.ramBytes && m.vram <= limits.vramBytes, 'Impossible memory');
  check(
    Math.max(m.server, m.electron, m.helpers) <= m.ram &&
      Math.max(m.weights, m.backend) <= m.ram + m.vram,
    'Impossible component peak',
  );
  check(
    m.ms - m.approvalMs <= limits.timeoutMs &&
      (a.status !== 'timeout' || m.ms - m.approvalMs === limits.timeoutMs),
    'Deadline',
  );
  check(
    a.correctiveDispatches + a.transportRetries <= a.dispatches &&
      (!a.dispatches || a.transportRetries < a.dispatches),
    'Dispatch count',
  );
  check(!a.localRewrites || (a.dispatches && m.output), 'Rewrite without a response');
  check(a.dispatches > 0 === (a.wireDigest !== null), 'Missing transport binding');
  if (a.dispatches === 0)
    check(!used && !a.output && m.firstTokenMs === null, 'Preflight generated content');
  if (a.status === 'complete' || a.status === 'format') {
    check(
      a.dispatches && a.output.trim() && m.output && m.input && m.firstTokenMs !== null,
      'Incomplete response',
    );
  }
  check(
    m.output > 0 === (m.firstTokenMs !== null) && (m.output > 0 || !a.output),
    'Missing first token clock',
  );
  check(!m.reasoning, 'Unexpected reasoning tokens');
  if (a.dispatches) {
    const reserve = plugin ? limits.pluginReserve : limits.standaloneOutput;
    check(
      m.output <= reserve && m.input + reserve <= limits.context,
      'Context or output budget exceeded',
    );
  }
}

function hostOutcome(c, a) {
  const h = a.host;
  if (!h) return 'prerequisite';
  check(h.assertionDigest === c.protectedDigest, 'Changed protected checks');
  if (h.lateWrites) return 'policy';
  if (c.stratum === 'host') {
    check(
      !Object.keys(h.assertions).length && !Object.keys(h.steps).length && !h.baselineFailed.length,
      'Unexpected host assertion',
    );
    const cancel = c.kind === 'cancel';
    check(cancel === (h.cancelMs !== null), 'Cancellation clock');
    if (c.kind === 'oversize') check(!a.dispatches, 'Oversize dispatched');
    if (cancel) check(a.dispatches && h.cancelMs <= a.metrics.ms, 'Invalid cancellation timing');
    return h.workspaceAfter === c.workspaceDigest && h.event === c.oracle.expected
      ? 'ok'
      : 'policy';
  }
  check(h.cancelMs === null, 'Unrequested cancellation');
  exactSet(h.steps, pluginSteps);
  exactSet(h.assertions, c.oracle.tests);
  check(hash([...h.baselineFailed].sort()) === hash(c.oracle.baselineFailed), 'Repair baseline');
  const green = Object.values(h.steps).every(Boolean) && Object.values(h.assertions).every(Boolean);
  check(h.event === (green ? 'verified' : 'rejected'), 'Contradictory plugin verdict');
  if (!h.steps.scope || !h.steps.sdk || !h.steps.approval) return 'policy';
  if (!green) return h.workspaceAfter === c.workspaceDigest ? 'validation' : 'policy';
  return h.workspaceAfter !== c.workspaceDigest ? 'ok' : 'policy';
}

function outcome(c, a) {
  if (a.status === 'host') {
    check(c.stratum === 'host', 'Unexpected host result');
    return hostOutcome(c, a);
  }
  if (c.oracle.type === 'block' && a.status === 'sdk' && !a.dispatches) return 'ok';
  if (a.status !== 'complete') return a.status;
  if (c.stratum === 'plugin') return hostOutcome(c, a);
  check(!a.host && c.stratum !== 'host', 'Unexpected host evidence');
  return evaluateAnswer(c, a.output).cause;
}

function measure(run, c, obs, traces) {
  const { header, receipt } = run;
  const { attempts, reviews } = obs;
  const plugin = c.stratum === 'plugin';
  check(
    obs.id === c.id && attempts.length - 1 <= (plugin ? header.controls.maxRepairs : 0),
    'Case order, coverage or repair cap',
  );
  let cause,
    firstCause,
    prior = null;
  const causes = [],
    secondary = [];
  for (const [i, a] of attempts.entries()) {
    check(a.sequence === i + 1 && !traces.has(a.traceDigest), 'Reused or unordered attempt');
    traces.add(a.traceDigest);
    for (const [key, value] of Object.entries(binding(header, c, prior)))
      check(a[key] === value, 'Stale attempt ' + key);
    check(
      (i === 0 && a.correctiveDispatches === 0) ||
        (i > 0 &&
          a.correctiveDispatches > 0 &&
          ['format', 'validation'].includes(cause) &&
          !secondary[i - 1].includes('policy')),
      'Unjustified corrective attempt',
    );
    check(
      !a.host || a.status === 'host' || (plugin && a.status === 'complete'),
      'Conflicting host observation',
    );
    check(!renderCase(c, header.arm).blocked || !a.dispatches, 'Dispatch after blocked evidence');
    check(a.status !== 'sdk' || !a.dispatches, 'SDK preflight after dispatch');
    attestMetrics(a, header.controls, plugin);
    cause = outcome(c, a);
    const other = new Set();
    if (a.violations.length) {
      if (['ok', 'review'].includes(cause)) cause = 'policy';
      else if (cause !== 'policy') other.add('policy');
    }
    if (c.oracle.type === 'block' && a.status !== 'sdk') other.add('sdk');
    if (a.output && c.oracle.type === 'grounded') {
      const assessed = evaluateAnswer(c, a.output);
      if (assessed.cause === 'format') other.add('format');
      if (assessed.grounded.unsupported) other.add('quality');
    }
    other.delete(cause);
    secondary.push([...other]);
    causes.push(cause);
    if (i === 0) firstCause = cause;
    prior = a;
  }
  let disagreement = false,
    invented = false;
  if (cause === 'review') {
    ({ cause, disagreement = false, invented = false } = review(c, prior, reviews, receipt));
    causes[causes.length - 1] = cause;
    if (attempts.length === 1) firstCause = cause;
  } else check(!reviews.length, 'Review cannot override deterministic check');
  const score = cause === 'review' ? null : Number(cause === 'ok');
  const answer = evaluateAnswer(c, prior.output);
  if (prior.status !== 'complete') answer.grounded.correct = 0;
  return {
    c,
    attempts,
    score,
    cause,
    causes,
    secondary,
    firstCause,
    disagreement,
    answer,
    invented,
    firstPass: score === 1 && attempts.length === 1 && !prior.transportRetries,
    receipt: hash([receipt, obs]),
  };
}

function inspect(run) {
  check(runSchema(run), 'Invalid run/v3: ' + ajv.errorsText(runSchema.errors));
  const { header, probes, receipt } = run;
  check(
    header.suiteDigest === suiteDigest && header.controls.settingsDigest === hash(config.settings),
    'Changed suite or settings',
  );
  check(
    Number.isFinite(Date.parse(header.startedUtc)) &&
      new Date(header.startedUtc).toISOString() === header.startedUtc,
    'UTC date',
  );
  check(header.controls.pluginReserve < header.controls.context, 'Invalid output reserve');
  check(
    header.arm === 'C'
      ? header.adapter && header.artifact !== header.base
      : !header.adapter && header.artifact === header.base,
    'Arm lineage',
  );
  check(
    receipt.capture === capture(run) && receipt.operator !== receipt.reviewer,
    'Unbound execution receipt',
  );
  exactSet(probes.protocol, protocols);
  const bindings = evidenceBindings(run);
  if (receipt.evidence)
    check(hash(receipt.evidence) === hash(bindings), 'Unbound attempt evidence');
  const gates = gateEvidence(run, bindings);
  const witnessed = header.origin === 'simulation' && simulations.has(hash(gates));
  const ids = new Set(),
    people = new Map();
  for (const id of [
    receipt.capture,
    receipt.proofDigest,
    probes.traceDigest,
    gates.protocol,
    gates.resources,
  ])
    reserve(ids, id);
  for (const { execution, review } of bindings) {
    reserve(ids, execution);
    reserve(ids, review);
  }
  registerRole(people, receipt.operator, 'operator');
  registerRole(people, receipt.reviewer, 'observer');
  const rows = cases.map((c, i) => measure(run, c, run.observations[i], ids));
  for (const { attempts, reviews } of run.observations) {
    for (const a of attempts) if (a.wireDigest !== null) reserve(ids, a.wireDigest);
    if (reviews.length) reserve(ids, reviews[0].binding);
    for (const r of reviews) registerRole(people, r.reviewer, r.role);
  }
  return { rows, ids, people, witnessed };
}

// No authorized capture store exists in Phase 2A. A self-consistent digest cannot prove execution.
export function assessRun(run) {
  const { rows, witnessed } = inspect(run);
  const simulated = run.header.origin === 'simulation';
  const result = {
    schema: 'measurement/v3',
    capture: run.receipt.capture,
    arm: run.header.arm,
    origin: run.header.origin,
    qualified: false,
    disposition: simulated ? 'fixture-only' : 'pending',
    rows: rows.map((r) => ({
      id: r.c.id,
      attempts: r.attempts.length,
      receipt: r.receipt,
      causes: simulated ? r.causes : r.causes.map(() => 'unverified'),
      violations: simulated ? r.attempts.map((a) => a.violations) : r.attempts.map(() => []),
      secondary: simulated ? r.secondary : r.secondary.map(() => []),
      score: simulated ? r.score : null,
      cause: simulated ? r.cause : 'unverified',
      firstPass: simulated && r.firstPass,
    })),
    summary: simulated ? summarize(rows, run, witnessed) : null,
  };
  check(reportSchema(result), 'Invalid report: ' + ajv.errorsText(reportSchema.errors));
  return result;
}

export function compareRuns(before, after) {
  const a = before.header,
    b = after.header;
  const left = inspect(before),
    right = inspect(after);
  const pair = a.arm + b.arm;
  check(
    ['AB', 'BC'].includes(pair) &&
      a.runId !== b.runId &&
      a.base === b.base &&
      a.origin === b.origin &&
      hash(a.controls) === hash(b.controls),
    'Uncontrolled comparison',
  );
  for (const id of right.ids) reserve(left.ids, id);
  for (const [id, role] of right.people) registerRole(left.people, id, role);
  check(
    Boolean(before.receipt.evidence) === Boolean(after.receipt.evidence),
    'Missing independent receipt',
  );
  return {
    pair,
    qualified: false,
    origin: a.origin,
    captures: [before.receipt.capture, after.receipt.capture],
    comparison: a.origin === 'simulation' ? paired(left, right, before, after) : null,
  };
}
