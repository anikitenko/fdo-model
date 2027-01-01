import { hash, json, requireThat } from './common.js';
import { validation } from './panels.js';
import { evidenceTask, assessGrounding } from '../../evaluations/fixtures/grounded.js';
import { vectors, challenges, assessCode } from '../../evaluations/fixtures/coding.js';
import { pluginTask } from '../../evaluations/fixtures/plugins.js';

const config = json('evaluations/ablation.json');

export function qualification() {
  return validation().map((brief, index) => {
    const n = index + 1;
    const c = {
      ...brief,
      schema: 'case/v3',
      revision: 'q1-validation-v3.1',
      context: '',
      expectedAbstention: false,
      planningGroup: brief.stratum === 'planning' ? (n <= 18 ? 'fdo' : 'other') : null,
    };
    if (['ecosystem', 'evidence'].includes(c.stratum) || n === 71)
      Object.assign(c, evidenceTask(c, n));
    else if (c.stratum === 'plugin') Object.assign(c, pluginTask(c, n));
    else if (c.kind === 'coding')
      c.oracle = { type: 'code', task: n, vectors: structuredClone(vectors[n]) };
    else {
      const { op, expected } = brief.checks[0];
      c.oracle = { type: op, expected };
    }
    if (c.oracle.type === 'code') c.challengeDigest = hash(challenges[n]);
    c.sdkDigest ??= hash([c.sdk, c.context]);
    c.workspaceDigest ??= hash({ case: c.id, start: 'empty-v3' });
    c.protectedDigest = hash(c.oracle);
    c.checks = [{ op: c.oracle.type, expected: c.oracle.expected ?? c.protectedDigest }];
    return c;
  });
}

export function renderCase(c, arm = 'A') {
  requireThat(c.schema === 'case/v3' && ['A', 'B', 'C'].includes(arm), 'Invalid case or arm');
  if (c.oracle.type === 'block') return { blocked: 'sdk' };
  return {
    messages: [
      { role: 'system', content: config.instructions[arm === 'A' ? 'A' : 'B'] },
      { role: 'user', content: c.prompt + (c.context ? '\n' + c.context : '') },
    ],
    settings: structuredClone(config.settings),
  };
}

export function evaluateAnswer(c, text) {
  requireThat(
    c.schema === 'case/v3' && hash(c.oracle) === c.protectedDigest,
    'Invalid or altered oracle',
  );
  if (c.oracle.type === 'grounded') return assessGrounding(c, text);
  let cause = 'review';
  if (typeof text !== 'string' || !text.trim()) cause = 'format';
  else if (c.oracle.type === 'code') {
    requireThat(c.challengeDigest === hash(challenges[c.oracle.task]), 'Altered coding checks');
    cause = assessCode(c.oracle, text);
  } else if (c.oracle.type === 'equal')
    cause = text.trim() === c.oracle.expected ? 'ok' : 'quality';
  return {
    cause,
    grounded: { required: 0, correct: 0, assertions: 0, unsupported: 0 },
    abstention: false,
    critical: false,
  };
}
