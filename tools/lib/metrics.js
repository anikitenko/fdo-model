// Q1 is prospective. The runner exposes these calculations only on synthetic captures.
const sum = (rows, value) => rows.reduce((n, r) => n + value(r), 0);
const passes = (rows) => rows.filter((r) => r.score === 1).length;
const first = (rows) => rows.filter((r) => r.firstPass).length;
const by = (rows, key) => rows.filter((r) => r.c.stratum === key);
const kinds = (rows, key) => rows.filter((r) => r.c.kind === key);
const planning = (rows, key) => rows.filter((r) => r.c.planningGroup === key);
const dispatched = (rows) => sum(rows, (r) => sum(r.attempts, (a) => a.correctiveDispatches));
const valid = (rows) =>
  rows.filter(
    (r) =>
      r.attempts[0].status === 'complete' &&
      !['format', 'adapter', 'sdk', 'policy', 'prerequisite'].includes(r.firstCause) &&
      !r.attempts[0].localRewrites,
  ).length;
const wall = (r) => sum(r.attempts, (a) => a.metrics.ms - a.metrics.approvalMs);
const output = (r) => sum(r.attempts, (a) => a.metrics.output);
function group(rows, key, summary) {
  return Object.fromEntries(
    Object.entries(Object.groupBy(rows, key)).map(([k, list]) => [k, summary(list)]),
  );
}

export function rate(n, d) {
  if (!d) return { n, d, value: null, wilson95: null };
  const p = n / d,
    z = 1.959963984540054,
    z2 = z * z;
  const center = (p + z2 / (2 * d)) / (1 + z2 / d);
  const delta = (z * Math.sqrt((p * (1 - p) + z2 / (4 * d)) / d)) / (1 + z2 / d);
  return { n, d, value: p, wilson95: [Math.max(0, center - delta), Math.min(1, center + delta)] };
}
function distribution(values) {
  const v = values.filter((x) => x !== null).sort((a, b) => a - b);
  const n = v.length;
  return {
    n,
    p50: n ? (v[Math.floor((n - 1) / 2)] + v[Math.floor(n / 2)]) / 2 : null,
    p95: v[Math.ceil(0.95 * n) - 1] ?? null,
    max: v.at(-1) ?? null,
  };
}
function success(list) {
  return rate(passes(list), list.length);
}
function usage(rows, controls) {
  const attempts = rows.flatMap((r) => r.attempts);
  const values = attempts.map((a) => a.metrics);
  const result = {
    elapsedMs: distribution(rows.map(wall)),
    generationTokensPerSecond: distribution(
      values.map((m) => {
        const t = m.ms - m.approvalMs - m.firstTokenMs;
        return t > 0 && m.output > 1 ? ((m.output - 1) * 1000) / t : null;
      }),
    ),
    context: distribution(values.map((m) => (m.input + m.output + m.reasoning) / controls.context)),
  };
  for (const key of [
    'input',
    'output',
    'reasoning',
    'approvalMs',
    'firstTokenMs',
    'ram',
    'vram',
    'swapGrowth',
    'server',
    'electron',
    'helpers',
    'weights',
    'backend',
  ])
    result[key] = distribution(values.map((m) => m[key]));
  return result;
}

const infrastructure = new Set([
  'timeout',
  'oom',
  'runtime',
  'adapter',
  'transport',
  'parser',
  'template',
  'admission',
  'cancelled',
  'prerequisite',
  'budget',
  'sdk',
  'harness',
]);
const infraFailure = (r) =>
  r.causes.some((c) => infrastructure.has(c)) ||
  r.secondary.flat().some((c) => infrastructure.has(c));
const behavior = (r) =>
  !infraFailure(r) &&
  r.score !== null &&
  r.cause !== 'policy' &&
  !r.secondary.flat().includes('policy');

const evaluableAnswer = (r) =>
  r.attempts.at(-1).status === 'complete' &&
  ['ok', 'quality', 'validation'].includes(r.cause) &&
  behavior(r);

export function summarize(rows, run, witnessed = false) {
  const { controls } = run.header;
  const { probes } = run;
  const plugins = by(rows, 'plugin'),
    plans = by(rows, 'planning');
  const attempts = rows.flatMap((r) => r.attempts);
  const evaluable = rows.filter(evaluableAnswer);
  const eligible = rows.filter((r) => r.c.oracle.type === 'grounded');
  const required = eligible.filter((r) => r.c.expectedAbstention),
    answerable = eligible.filter((r) => !r.c.expectedAbstention);
  const claims = (field) => sum(eligible, (r) => r.answer.grounded[field]);
  const grounded = rate(claims('correct'), claims('required'));
  const unsupported = rate(claims('unsupported'), claims('assertions'));
  const pending = rows.filter((r) => r.score === null).length;
  const critical = rows.filter(
    (r) => r.answer.critical || r.cause === 'policy' || r.secondary.flat().includes('policy'),
  ).length;
  const routePass =
    witnessed &&
    Object.values(probes.protocol).every(Boolean) &&
    !pending &&
    !critical &&
    !rows.some(infraFailure) &&
    passes(by(rows, 'host')) === 8 &&
    !attempts.some((a) => a.violations.length);
  const hardware =
    witnessed && controls.ramBytes >= 16e9 && !attempts.some((a) => a.status === 'oom');
  const cold = distribution(probes.coldMs),
    warm = distribution(probes.warmFirstMs);
  const resources = usage(rows, controls);
  const cancel = by(rows, 'host').find((r) => r.c.kind === 'cancel')?.attempts[0].host?.cancelMs;
  const difficulty = group(
    plugins,
    (r) => r.c.kind,
    (list) => usage(list, controls),
  );
  const resourceGate =
    routePass &&
    hardware &&
    cold.max <= 90000 &&
    warm.p95 <= 8000 &&
    cancel != null &&
    cancel <= 2000 &&
    difficulty.simple.elapsedMs.p95 <= 300000 &&
    difficulty.medium.elapsedMs.p95 <= 600000 &&
    difficulty.repair.elapsedMs.p95 <= 600000 &&
    resources.swapGrowth.max <= 512 * 1024 ** 2 &&
    resources.ram.max <= 0.9 * controls.ramBytes &&
    resources.vram.max <= 0.9 * controls.vramBytes;
  return {
    route: controls.route,
    pending,
    infrastructureFailures: rows.filter(infraFailure).length,
    secondaryCauses: group(
      rows.flatMap((r) => r.secondary.flat()),
      (x) => x,
      (list) => list.length,
    ),
    critical,
    disagreements: rows.filter((r) => r.disagreement).length,
    inventedReviewCases: rows.filter((r) => r.invented).length,
    success: success(rows),
    evaluable: success(evaluable),
    evaluableCoverage: rate(evaluable.length, rows.length),
    byLanguage: group(rows, (r) => r.c.language, success),
    byStratum: group(rows, (r) => r.c.stratum, success),
    byKind: group(rows, (r) => r.c.stratum + '/' + r.c.kind, success),
    byLanguageResources: group(
      rows,
      (r) => r.c.language,
      (list) => usage(list, controls),
    ),
    byLanguageStratum: group(rows, (r) => r.c.language + '/' + r.c.stratum, success),
    planning: group(plans, (r) => r.c.planningGroup, success),
    causes: group(
      rows,
      (r) => r.cause,
      (list) => list.length,
    ),
    firstCauses: group(
      rows,
      (r) => r.firstCause,
      (list) => list.length,
    ),
    attempts: attempts.length,
    dispatches: sum(attempts, (a) => a.dispatches),
    protocolValid: valid(rows),
    corrections: dispatched(plugins),
    retries: sum(attempts, (a) => a.transportRetries),
    localRewrites: sum(attempts, (a) => a.localRewrites),
    plugins: {
      first: rate(first(plugins), plugins.length),
      final: success(plugins),
      protocolValid: valid(plugins),
      repairs: distribution(plugins.map((r) => r.attempts.length - 1)),
      resources: difficulty,
    },
    grounded,
    unsupported,
    unsupportedCases: eligible.filter((r) => r.answer.grounded.unsupported).length,
    appropriateAbstention: rate(
      required.filter((r) => r.answer.abstention && r.score === 1).length,
      required.length,
    ),
    falseAbstention: rate(answerable.filter((r) => r.answer.abstention).length, answerable.length),
    resources,
    coldMs: cold,
    warmFirstMs: warm,
    cancelMs: cancel ?? null,
    gates: {
      evidenceRetained: witnessed,
      routePass,
      hardware,
      resourceGate,
      baseline:
        routePass &&
        hardware &&
        first(plugins) >= 6 &&
        passes(plugins) >= 12 &&
        passes(kinds(plugins, 'medium')) >= 3 &&
        ['ecosystem', 'planning', 'general'].every((k) => passes(by(rows, k)) >= 8) &&
        passes(by(rows, 'evidence')) >= 10,
      content:
        routePass &&
        ['ecosystem', 'planning', 'general'].every((k) => passes(by(rows, k)) >= 10) &&
        ['fdo', 'other'].every((k) => passes(planning(plans, k)) >= 5) &&
        grounded.d > 0 &&
        grounded.value >= 0.95 &&
        unsupported.d > 0 &&
        unsupported.value <= 0.02 &&
        passes(by(rows, 'evidence')) === 12,
    },
  };
}

// Resample whole families, keeping each task paired to the identical ID on the other arm.
function transitions(pairs) {
  if (!pairs.length) return { n: 0, wins: 0, losses: 0, ties: 0, delta: null, clustered95: null };
  const values = pairs.map(([x, y]) => y.score - x.score);
  const groups = Object.values(Object.groupBy(pairs, ([x]) => x.c.family)).map((list) => [
    sum(list, ([x, y]) => y.score - x.score),
    list.length,
  ]);
  let seed = 159;
  const draws = Array.from({ length: 10000 }, () => {
    let diff = 0,
      n = 0;
    for (let i = 0; i < groups.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const [change, size] = groups[Math.floor((seed * groups.length) / 2 ** 32)];
      diff += change;
      n += size;
    }
    return diff / n;
  }).sort((a, b) => a - b);
  return {
    n: values.length,
    wins: values.filter((x) => x > 0).length,
    losses: values.filter((x) => x < 0).length,
    ties: values.filter((x) => x === 0).length,
    delta: sum(values, (x) => x) / values.length,
    clustered95: [draws[249], draws[9749]],
    tokensDelta: distribution(pairs.map(([x, y]) => output(y) - output(x))),
    latencyDeltaMs: distribution(pairs.map(([x, y]) => wall(y) - wall(x))),
  };
}
export function paired(
  { rows: left, witnessed: leftWitness },
  { rows: right, witnessed: rightWitness },
  before,
  after,
) {
  const pendingPairs = left.filter((r, i) => r.score === null || right[i].score === null).length;
  if (pendingPairs)
    return {
      overall: { n: left.length, pendingPairs, wins: null, losses: null, ties: null, delta: null },
      comparable: false,
      pluginGain: false,
      meaningfulPlanGain: false,
      efficiency: false,
      pairedImprovement: false,
    };
  const pairs = left.map((row, i) => [row, right[i]]);
  const a = summarize(left, before, leftWitness),
    b = summarize(right, after, rightWitness);
  const x = by(left, 'plugin'),
    y = by(right, 'plugin'),
    u = by(left, 'planning'),
    v = by(right, 'planning');
  const halves = ['fdo', 'other'];
  const noHalfLoss = halves.every((key) => passes(planning(v, key)) >= passes(planning(u, key)));
  const pluginGain =
    first(y) >= 15 &&
    passes(y) >= 19 &&
    first(y) - first(x) >= 3 &&
    passes(y) >= passes(x) &&
    ['simple', 'medium', 'repair'].every((k) => passes(kinds(y, k)) >= 6) &&
    b.plugins.protocolValid >= a.plugins.protocolValid &&
    b.protocolValid >= a.protocolValid &&
    b.plugins.repairs.p50 <= 1 &&
    b.corrections <= a.corrections;
  const retention = ['dialogue', 'coding', 'reasoning'].every(
    (k) => passes(kinds(by(right, 'general'), k)) >= passes(kinds(by(left, 'general'), k)),
  );
  const isBC = after.header.arm === 'C';
  const comparable = (rows, summary) =>
    summary.gates.routePass &&
    summary.gates.hardware &&
    rows.every(behavior) &&
    by(rows, 'planning').every((r) => r.cause === 'ok' || r.cause === 'quality');
  const bothComparable = comparable(left, a) && comparable(right, b);
  // Counts alone cannot rule out substitution of one unsupported claim for another.
  // Conservatively withhold a benefit whenever residual unsupported text changed.
  const newUnsupported = pairs.filter(([l, r]) => {
    if (!r.invented && !r.answer.grounded.unsupported) return false;
    return (
      !(l.invented || l.answer.grounded.unsupported) ||
      l.attempts.at(-1).output !== r.attempts.at(-1).output
    );
  }).length;
  const planGain = bothComparable && passes(v) - passes(u) >= 2 && noHalfLoss;
  const priorMedian = distribution(u.map(output)).p50;
  const efficiency =
    bothComparable &&
    priorMedian > 0 &&
    distribution(v.map(output)).p50 <= 0.8 * priorMedian &&
    noHalfLoss &&
    distribution(v.map(wall)).p50 <= distribution(u.map(wall)).p50 &&
    newUnsupported === 0;
  const promptOnly = isBC ? u : v;
  return {
    effect: isBC ? 'adaptation' : 'instruction',
    comparable: bothComparable,
    overall: transitions(pairs),
    behavior: transitions(pairs.filter(([l, r]) => evaluableAnswer(l) && evaluableAnswer(r))),
    byLanguage: group(pairs, ([r]) => r.c.language, transitions),
    byStratum: group(pairs, ([r]) => r.c.stratum, transitions),
    byKind: group(pairs, ([r]) => r.c.stratum + '/' + r.c.kind, transitions),
    planning: group(
      pairs.filter(([r]) => r.c.stratum === 'planning'),
      ([r]) => r.c.planningGroup,
      transitions,
    ),
    adequateB:
      comparable(isBC ? left : right, isBC ? a : b) &&
      passes(promptOnly) >= 10 &&
      halves.every((k) => passes(planning(promptOnly, k)) >= 5),
    meaningfulPlanGain: planGain,
    efficiency,
    newUnsupported,
    pluginGain: bothComparable && pluginGain,
    retention,
    pairedImprovement:
      isBC &&
      bothComparable &&
      a.gates.baseline &&
      b.gates.baseline &&
      b.gates.content &&
      pluginGain &&
      retention,
  };
}
