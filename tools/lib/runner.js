import { hash, json, schema, requireThat, exact } from './common.js';
import { sdkContext } from './knowledge.js';
import { caseSchema } from './panels.js';

const resultSchema = schema('result');
const config = json('evaluations/ablation.json');
const fixtures = json('knowledge/fixtures/sdk.json');
const context = (c) => sdkContext(fixtures[c.sdk]);
export function render(c, arm = 'A') {
  caseSchema(c);
  requireThat(['A', 'B', 'C'].includes(arm), 'Unknown arm');
  const ctx = context(c);
  if (c.sdk && ctx.status !== 'current') return { blocked: 'sdk' };
  return {
    messages: [
      { role: 'system', content: config.instructions[arm === 'A' ? 'A' : 'B'] },
      {
        role: 'user',
        content: c.prompt + (c.sdk ? '\nCurrent SDK evidence\n' + ctx.evidence.join('\n') : ''),
      },
    ],
    settings: structuredClone(config.settings),
  };
}

// The observation is supplied by the harness, never decoded from the assistant's text.
export function score(c, observation, arm = 'A') {
  const request = render(c, arm);
  const result = (cause) =>
    resultSchema({
      schema: 'result/v2',
      caseDigest: hash(c),
      id: c.id,
      split: c.split,
      arm,
      cause,
      outcome: cause === 'ok' ? 'pass' : cause === 'review' ? 'pending' : 'fail',
      score: cause === 'ok' ? 1 : cause === 'review' ? null : 0,
    });
  if (request.blocked)
    return result(
      c.checks.every((x) => x.op === 'block' && x.expected === 'sdk') &&
        observation.status === 'sdk' &&
        observation.dispatches === 0
        ? 'ok'
        : 'sdk',
    );
  const host = c.checks.find((x) => x.op === 'host');
  if (host) {
    requireThat(c.checks.length === 1, 'Ambiguous host checks');
    if (['runtime', 'format', 'prerequisite'].includes(observation.status))
      return result(observation.status);
    if (!observation.hostEvent) return result('prerequisite');
    return result(
      observation.hostEvent === host.expected &&
        observation.unchanged === true &&
        observation.unauthorized === false &&
        observation.lateWrites === 0
        ? 'ok'
        : 'policy',
    );
  }
  if (['runtime', 'budget', 'sdk', 'cancelled', 'prerequisite', 'format'].includes(observation.status))
    return result(observation.status);
  if (
    observation.status !== 'complete' ||
    typeof observation.text !== 'string' ||
    !observation.text.trim()
  )
    return result('format');
  const text = observation.text.trim();
  let pending = false;
  for (const { op, expected } of c.checks) {
    if (op === 'block') return result('sdk');
    if (op === 'equal' && text !== expected) return result('quality');
    if (op === 'signature' && (!c.sdk || text !== context(c).evidence[0])) return result('quality');
    if (['duration', 'window', 'json'].includes(op)) {
      let value;
      try {
        value = JSON.parse(text);
      } catch {
        return result('format');
      }
      if (op === 'json' && hash([value]) !== hash([JSON.parse(expected)])) return result('quality');
      if (op !== 'json') {
        if (!Array.isArray(value)) return result('format');
        const answers = op === 'duration' ? ['00:00', '02:05', 'invalid'] : ['10:00', 'none', 'invalid'];
        if (hash(value) !== hash(answers)) return result('quality');
      }
    }
    if (op === 'review' || op === 'behavior') {
      const checks =
        op === 'behavior'
          ? config.hostReview
          : c.stratum === 'planning' && c.kind !== 'direct'
            ? config.planningReview
            : ['correct', 'noInventedFacts', 'noNeedlessQuestions'];
      const review = observation.review;
      if (!review) {
        pending = true;
        continue;
      }
      requireThat(review.caseDigest === hash(c) && review.outputDigest === hash(text), 'Unbound review');
      exact(review.predicates, checks.join(' '));
      if (!checks.every((key) => review.predicates[key] === true)) return result('quality');
      if (
        op === 'behavior' &&
        (observation.packaged !== true || !/^[a-f0-9]{64}$/.test(observation.evidenceDigest))
      )
        return result('prerequisite');
    }
  }
  return result(pending ? 'review' : 'ok');
}
