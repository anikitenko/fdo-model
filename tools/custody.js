// For use on the independent custodian's machine only. Never persist the input.
import { readFileSync } from 'node:fs';
import { canonical, json, requireThat } from './lib/common.js';
import { receipt, validation } from './lib/panels.js';
import { build } from './lib/factory.js';

try {
  const panel = JSON.parse(readFileSync(0, 'utf8'));
  const summary = receipt(panel);
  const all = [...validation(), ...json('evaluations/development/tasks.json'), ...panel];
  const { review } = build({ panels: all });
  const ids = new Set(panel.map((c) => c.id));
  requireThat(!review.some(([a, b]) => ids.has(a) || ids.has(b)), 'Review required');
  console.log(canonical(summary));
} catch {
  console.error(
    'Final panel withheld. Resolve schema, coverage or contamination problems under independent custody.',
  );
  process.exitCode = 1;
}
