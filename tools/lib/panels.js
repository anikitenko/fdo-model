import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash, requireThat, schema, root, clean, exact, json } from './common.js';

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
  requireThat(
    split === 'validation',
    'Panel isolation: use digest-only custody for the final namespace',
  );
  const languages = new Set(),
    plans = new Set(),
    plugins = new Map();
  const ids = new Set(),
    prompts = new Set(),
    actual = {};
  for (const c of panel) {
    caseSchema(c);
    const prompt = clean(c.prompt).normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
    requireThat(c.split === split && !ids.has(c.id) && !prompts.has(prompt), 'Panel isolation');
    requireThat(Object.hasOwn(quota[c.stratum], c.kind), 'Unexpected subtype');
    requireThat(c.language === (/[а-яіїєґ]/.test(prompt) ? 'uk' : 'en'), 'Language mismatch');
    languages.add(c.stratum + '/' + c.language);
    if (c.stratum === 'planning') plans.add(c.kind + '/' + /\bfdo\b/.test(prompt));
    if (c.stratum === 'plugin') {
      if (!plugins.has(c.kind)) plugins.set(c.kind, new Set());
      plugins.get(c.kind).add(c.family);
      requireThat(
        c.checks.some((x) => x.op === 'behavior'),
        'Missing behavior check',
      );
    }
    ids.add(c.id);
    prompts.add(prompt);
    const group = (actual[c.stratum] ??= {});
    group[c.kind] = (group[c.kind] ?? 0) + 1;
  }
  requireThat(
    hash(actual) === hash(quota) &&
      plans.size === 12 &&
      languages.size === 12 &&
      [...plugins.values()].every((group) => group.size >= 4),
    'Wrong panel coverage',
  );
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
    else if (stratum === 'general' && (kind === 'coding' || ['08:53', '10'].includes(key)))
      op = 'equal';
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

const digest = (value) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

// Only opaque commitments and reviewed categorical labels cross the custody boundary.
// The custodian must review actual contents, aliases and independence outside this repository.
export function semanticCoverage(slots) {
  requireThat(Array.isArray(slots) && slots.length === 80, 'Invalid slot count');
  const counts = {},
    identities = new Set(),
    prompts = new Set();
  const plans = new Set(),
    languages = new Set();
  const families = new Map(),
    lineages = new Map();
  const modes = new Set();
  for (const c of slots) {
    exact(
      c,
      'stratum kind language group assessment caseDigest promptDigest familyDigest lineageDigest sourceDigest oracleDigest',
    );
    requireThat(
      [
        c.caseDigest,
        c.promptDigest,
        c.familyDigest,
        c.lineageDigest,
        c.sourceDigest,
        c.oracleDigest,
      ].every(digest) &&
        !identities.has(c.caseDigest) &&
        !prompts.has(c.promptDigest),
      'Missing or duplicate commitments',
    );
    identities.add(c.caseDigest);
    prompts.add(c.promptDigest);
    requireThat(
      Object.hasOwn(quota, c.stratum) &&
        Object.hasOwn(quota[c.stratum], c.kind) &&
        ['uk', 'en'].includes(c.language),
      'Invalid coverage slot',
    );
    languages.add(c.stratum + '/' + c.language);
    const kinds = (counts[c.stratum] ??= {});
    kinds[c.kind] = (kinds[c.kind] ?? 0) + 1;
    if (c.stratum === 'planning') {
      requireThat(['fdo', 'other'].includes(c.group), 'Missing planning scope');
      plans.add(c.kind + '/' + c.group);
    } else requireThat(c.group === null, 'Unexpected planning scope');
    if (c.stratum === 'plugin') {
      for (const [table, key] of [
        [families, c.familyDigest],
        [lineages, c.lineageDigest],
      ]) {
        if (!table.has(c.kind)) table.set(c.kind, new Set());
        table.get(c.kind).add(key);
      }
    }
    const allowed = {
      ecosystem: ['grounded'],
      planning: c.kind === 'direct' ? ['direct'] : ['planning'],
      plugin: [c.kind === 'repair' ? 'red-green' : 'behavior'],
      evidence: ['missing', 'stale'].includes(c.kind)
        ? ['block', 'abstention', 'grounded']
        : ['grounded'],
      general: c.kind === 'coding' ? ['behavior'] : ['review', 'reasoning', 'abstention'],
      host: ['host-event'],
    };
    requireThat(allowed[c.stratum].includes(c.assessment), 'Incorrect assessment for slot');
    modes.add(c.stratum + '/' + c.assessment);
  }
  requireThat(
    hash(counts) === hash(quota) && plans.size === 12 && languages.size === 12,
    'Incomplete bilingual, planning or subtype coverage',
  );
  for (const table of [families, lineages]) {
    for (const group of table.values())
      requireThat(group.size >= 4, 'Insufficient plugin diversity');
  }
  requireThat(
    modes.has('evidence/abstention') && modes.has('evidence/block'),
    'Missing evidence controls',
  );
  return counts;
}

export function receipt(manifest) {
  requireThat(
    !Array.isArray(manifest),
    'Panel isolation: Public case reuse and raw panels are forbidden',
  );
  exact(
    manifest,
    'schema allocationDigest caseDigest fixtureDigest auditDigest reviewDigest isolationDigest protocolDigest author reviewer custodian slots',
  );
  const roles = [manifest.author, manifest.reviewer, manifest.custodian];
  requireThat(
    manifest.schema === 'custody/v3' &&
      manifest.allocationDigest === finalPlan().allocationDigest &&
      manifest.protocolDigest === hash(readFileSync(join(root, 'evaluations/README.md'), 'utf8')) &&
      [
        ...roles,
        manifest.caseDigest,
        manifest.fixtureDigest,
        manifest.auditDigest,
        manifest.reviewDigest,
        manifest.isolationDigest,
      ].every(digest) &&
      new Set(roles).size === 3,
    'Unbound custody evidence or overlapping roles',
  );
  const counts = semanticCoverage(manifest.slots);
  const file = 'evaluations/final/retained.json';
  const bytes = readFileSync(join(root, file), 'utf8');
  const retained = JSON.parse(bytes);
  requireThat(
    hash(bytes) === json('evaluations/freeze.json').files[file] &&
      Array.isArray(retained) &&
      retained.length === 1 &&
      retained[0] === hash(manifest),
    'Independent custody approval missing',
  );
  return { schema: 'receipt/v3', digest: hash(manifest), coverage: counts };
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
