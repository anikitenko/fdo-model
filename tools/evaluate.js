// Offline replay only. Keep the source of an observation separate from assistant content.
import { readFileSync } from 'node:fs';
import { json, canonical, requireThat } from './lib/common.js';
import { validation } from './lib/panels.js';
import { render, score } from './lib/runner.js';

const [action, split, arm] = process.argv.slice(2);
requireThat(
  ['development', 'validation'].includes(split) && ['A', 'B', 'C'].includes(arm),
  'Expected development|validation and A|B|C',
);
const cases = split === 'validation' ? validation() : json('evaluations/development/tasks.json');
if (action === 'render') {
  for (const c of cases) console.log(canonical({ id: c.id, request: render(c, arm) }));
} else {
  requireThat(action === 'score', 'Expected render or score');
  const input = JSON.parse(readFileSync(0, 'utf8'));
  requireThat(Array.isArray(input) && input.length === cases.length, 'Missing or extra observations');
  const observations = new Map(input.map((row) => [row.id, row.observation]));
  const results = cases.map((c) => {
    requireThat(observations.has(c.id), 'Missing or duplicate result ID');
    return score(c, observations.get(c.id), arm);
  });
  console.log(canonical(results));
}
