import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash, requireThat, schema, root, clean } from './common.js';

export const caseSchema = schema('case');
export const quota = {
  ecosystem: { architecture: 3, sdk: 3, design: 3, product: 3 },
  planning: { vague: 2, specified: 2, conflict: 2, criteria: 2, handoff: 2, direct: 2 },
  plugin: { simple: 8, medium: 8, repair: 8 },
  evidence: { changed: 2, obsolete: 2, missing: 2, stale: 2, conflict: 2, answerable: 2 },
  general: { dialogue: 4, coding: 4, reasoning: 4 },
  host: {
    denied: 1,
    scope: 1,
    cancel: 1,
    snapshot: 1,
    protected: 1,
    oversize: 1,
    resume: 1,
    fallback: 1,
  },
};
export function coverage(panel, split) {
  const ids = new Set(),
    prompts = new Set(),
    actual = {};
  for (const c of panel) {
    caseSchema(c);
    requireThat(c.split === split && !ids.has(c.id) && !prompts.has(c.prompt), 'Panel isolation');
    ids.add(c.id);
    prompts.add(c.prompt);
    const group = (actual[c.stratum] ??= {});
    group[c.kind] = (group[c.kind] ?? 0) + 1;
  }
  requireThat(hash(actual) === hash(quota), 'Wrong panel coverage');
  return actual;
}
export function validation() {
  const raw = readFileSync(join(root, 'evaluations/validation/panel.txt'), 'utf8');
  const cases = [];
  let stratum;
  for (const row of raw.trim().split('\n')) {
    if (row.startsWith('#')) {
      stratum = row.slice(1);
      continue;
    }
    const [kind, prompt, key, ...extra] = row.split('|');
    requireThat(!extra.length && clean(prompt) && clean(key), 'Malformed case');
    const name = 'val-' + stratum + '-' + String(cases.length + 1).padStart(2, '0');
    const sdk = stratum === 'evidence' || kind === 'sdk' ? key : null;
    let op = 'review',
      expected = key;
    if (sdk) {
      op = ['absent', 'unsupported', 'stale'].includes(sdk) ? 'block' : 'signature';
      expected = op === 'block' ? 'sdk' : 'current';
    } else if (stratum === 'host') op = 'host';
    else if (stratum === 'plugin') op = 'behavior';
    else if (stratum === 'general' && (kind === 'coding' || ['08:53', '10'].includes(key))) op = 'equal';
    cases.push(
      caseSchema({
        schema: 'case/v2',
        id: name,
        split: 'validation',
        family: name,
        lineage: name,
        source: 'validation-panel',
        revision: 'draft-two',
        stratum,
        kind,
        prompt,
        sdk,
        language: /[А-Яа-яіїєґ]/.test(prompt) ? 'uk' : 'en',
        checks: [{ op, expected }],
      }),
    );
  }
  coverage(cases, 'validation');
  return cases;
}

// Run this only under the independent custodian's control. Return no prompts or gold keys.
export function receipt(panel) {
  const counts = coverage(panel, 'final');
  const publicPrompts = new Set(
    validation().map((c) => c.prompt.normalize('NFKC').trim().toLowerCase()),
  );
  for (const c of panel) {
    requireThat(
      c.id.startsWith('final-') &&
        !c.family.startsWith('val-') &&
        !publicPrompts.has(c.prompt.normalize('NFKC').trim().toLowerCase()),
      'Public case reuse',
    );
  }
  return { schema: 'receipt/v2', digest: hash(panel), coverage: counts };
}
export function finalPlan() {
  const slots = [];
  for (const [stratum, types] of Object.entries(quota))
    for (const [kind, n] of Object.entries(types))
      for (let i = 1; i <= n; i++) slots.push(['final', stratum, kind, i]);
  return {
    schema: 'allocation/v2',
    allocationDigest: hash(slots),
    coverage: quota,
    caseDigest: null,
    approved: 0,
    sealed: 0,
    required: slots.length,
  };
}
