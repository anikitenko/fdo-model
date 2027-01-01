// Development v2 is a replay diagnostic. All validation measurements go through the v3 receipt path.
import { readFileSync } from 'node:fs';
import { canonical, json, requireThat as check, sorted } from './lib/common.js';
import { render, score } from './lib/runner.js';
import { qualification, renderCase } from './lib/qualification.js';
import { assessRun, compareRuns } from './lib/measurement.js';

import { frozen } from './lib/snapshot.js';
frozen();
const [action, split, arm] = process.argv.slice(2);
const development = split === 'development';
check(development || split === 'validation', 'Unknown or reserved split');
const read = () => JSON.parse(readFileSync(0, 'utf8'));
const print = (value) => console.log(canonical(value));
const cases = development ? json('evaluations/development/tasks.json') : sorted(qualification());
if (action === 'compare') {
  check(!development && ['AB', 'BC'].includes(arm), 'Expected validation AB or BC');
  const pair = read();
  check(
    Array.isArray(pair) && pair.length === 2 && pair.map((run) => run.header.arm).join('') === arm,
    'Arm mismatch',
  );
  print(compareRuns(...pair));
} else {
  check(['A', 'B', 'C'].includes(arm), 'Expected A, B or C');
  if (action === 'render') {
    for (const c of cases)
      print({ id: c.id, request: (development ? render : renderCase)(c, arm) });
  } else {
    check(action === 'score', 'Expected render, score or compare');
    const data = read();
    if (development) {
      check(Array.isArray(data) && data.length === cases.length, 'Observation coverage');
      const observations = new Map(data.map((x) => [x.id, x.observation]));
      print(
        cases.map((c) => {
          check(observations.has(c.id), 'Missing development observation');
          return { ...score(c, observations.get(c.id), arm), diagnostic: true };
        }),
      );
    } else {
      check(data.header?.arm === arm, 'Validation requires an arm-bound run/v3');
      print(assessRun(data));
    }
  }
}
