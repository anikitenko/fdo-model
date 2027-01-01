// Phase 2 simulation for historical tests only. No production command uses this projection.
// All real builds go through snapshot.js and the retained authority.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  root,
  exact,
  requireThat,
  clean,
  hash,
  id,
  sorted,
  supplied,
  canonical,
  json,
  schema,
} from './common.js';
import { partition, contamination, normalize } from './split.js';
import { archive } from './history.js';
import { validation } from './panels.js';
import { findings, reserve } from './exclusion.js';
import { inputs } from './snapshot.js';

const pilot = join(root, 'datasets/pilot');
const inventorySchema = schema('inventory');
export const countBy = (rows, key) =>
  rows.reduce((out, r) => {
    out[r[key]] = (out[r[key]] ?? 0) + 1;
    return out;
  }, {});

function intake(dir, inventory) {
  inventorySchema(inventory);
  const files = {},
    sources = new Map();
  for (const s of inventory.sources) {
    requireThat(
      id(s.id) && !sources.has(s.id) && s.file.startsWith(s.id + '.') && id(s.revision),
      'Bad source identity',
    );
    requireThat(
      Array.isArray(s.parents) && s.parents.every((parent) => sources.has(parent)),
      'Missing parent or cycle',
    );
    clean(s.notice);
    const draft =
      s.scope === 'review-only' &&
      s.review === 'pending' &&
      s.origin === 'synthetic' &&
      s.license === 'NOASSERTION';
    const cleared =
      s.scope === 'public-stable-training' &&
      s.origin === 'synthetic' &&
      ['MIT', 'ISC', 'Apache-2.0', 'CC0-1.0'].includes(s.license) &&
      s.review === 'approved-test' &&
      s.notice === 'Test-only simulated rights';
    requireThat(draft || cleared, 'Ineligible source scope');
    requireThat(
      !s.file.endsWith('.txt') ||
        (dir === pilot &&
          draft &&
          ['domain', 'general', 'uncertainty', 'decisions'].includes(s.id)),
      'Pilot is permanently draft-only',
    );
    files[s.file] = supplied(dir, s.file, s.sha256);
    sources.set(s.id, s);
  }
  for (const e of inventory.exclusions) {
    exact(e, 'id reason count');
    requireThat(
      id(e.id) &&
        id(e.reason) &&
        Number.isSafeInteger(e.count) &&
        e.count > 0 &&
        !sources.has(e.id),
      'Invalid exclusion',
    );
  }
  return { files, sources };
}

function localFamilies(s, text) {
  const data = JSON.parse(text);
  requireThat(Array.isArray(data) && data.length > 0, 'Missing tasks');
  return data.map((g) => {
    exact(g, 'family bucket tasks lineage');
    requireThat(
      id(g.lineage) && ['domain', 'general'].includes(g.bucket) && g.tasks.length,
      'Invalid family',
    );
    for (const row of g.tasks) exact(row, 'task language prompt target intent');
    return { ...g, parents: [s.id] };
  });
}

export function build({
  dir = pilot,
  inventory = json('datasets/pilot/inventory.json'),
  panels = [...validation(), ...json('evaluations/development/tasks.json')],
  withdraw = [],
} = {}) {
  requireThat(process.env.NODE_TEST_CONTEXT, 'Retired v2 simulation');
  const { files, sources } = intake(dir, inventory);
  const families = [];
  if (dir === pilot) {
    const { drafts, inventory: prior } = archive();
    requireThat(hash(inventory.sources) === hash(prior.sources), 'Stale decision');
    requireThat(!inventory.decisions.length, 'Missing rights');
    const active = drafts.filter((r) => !r.parents.some((s) => withdraw.includes(s)));
    for (const s of withdraw) requireThat(sources.has(s), 'Unknown withdrawal');
    const candidates = drafts.map((r) =>
      active.includes(r) ? r : { ...r, disposition: 'withdrawn' },
    );
    return {
      candidates,
      training: [],
      split: Object.fromEntries(drafts.map((r) => [r.family, r.split])),
      reverse: Object.fromEntries(
        [...sources.keys()].map((s) => [
          s,
          drafts.filter((r) => r.parents.includes(s)).map((r) => r.id),
        ]),
      ),
      card: {
        drafts: {
          bucket: countBy(active, 'bucket'),
          language: countBy(active, 'language'),
          families: countBy(active, 'family'),
          domainShare: active.filter((r) => r.bucket === 'domain').length / active.length,
        },
        disposition: countBy(candidates, 'disposition'),
        eligible: { domainShare: null },
        exclusions: prior.exclusions,
      },
    };
  }
  for (const source of sources.values()) {
    if (source.file.endsWith('.json')) families.push(...localFamilies(source, files[source.file]));
  }
  const removed = new Set(withdraw);
  for (const key of removed) requireThat(sources.has(key), 'Unknown withdrawal');
  const lineage = new Map();
  for (const s of sources.values()) {
    const ancestors = [...new Set([s.id, ...s.parents.flatMap((p) => lineage.get(p))])].sort();
    lineage.set(s.id, ancestors);
    if (ancestors.some((p) => removed.has(p))) removed.add(s.id);
  }
  for (const f of families)
    f.parents = [...new Set(f.parents.flatMap((p) => lineage.get(p)))].sort();
  const groups = families.map((f) => ({
    family: f.family,
    split: 'train',
    links: [
      'lineage:' + (f.lineage ?? f.family),
      ...f.parents.flatMap((p) => ['source:' + p, 'digest:' + sources.get(p).sha256]),
    ],
  }));
  const split = partition(
    [
      ...groups,
      ...panels.map((c) => ({
        family: c.family,
        split: c.split,
        links: ['lineage:' + c.lineage, 'source:' + c.source],
      })),
    ],
    inventory.splitSeed,
  );

  const decisions = new Map();
  for (const d of inventory.decisions) {
    exact(d, 'id digest disposition review');
    requireThat(
      id(d.id) &&
        !decisions.has(d.id) &&
        id(d.review) &&
        ['accepted', 'rejected'].includes(d.disposition),
      'Invalid decision',
    );
    decisions.set(d.id, d);
  }
  const legacy = json('datasets/example/manifest.json');
  const reserved = new Set(legacy.sources.map((s) => normalize(s.text)));
  for (const line of readFileSync(join(root, 'datasets/example/records.jsonl'), 'utf8')
    .trim()
    .split('\n')) {
    const row = JSON.parse(line);
    reserved.add(normalize(row.target));
    for (const turn of row.prompt) reserved.add(normalize(turn.content));
  }
  for (const c of panels) {
    reserved.add(normalize(c.prompt));
    for (const check of c.checks) reserved.add(normalize(check.expected));
  }
  for (const fixture of Object.values(json('knowledge/fixtures/sdk.json'))) {
    for (const item of [fixture.mandatory, fixture.optional])
      if (item) reserved.add(normalize(item.declaration));
  }
  for (const claim of json('knowledge/fixtures/pack.json').claims)
    reserved.add(normalize(claim.text));
  for (const result of json('evaluations/development/observations.json')) {
    if (result.observation.text.length > 1) reserved.add(normalize(result.observation.text));
  }
  const protectedSpans = [...reserved].filter((x) => x.length >= 18);
  const rows = [];
  for (const f of families) {
    const tasks = f.tasks;
    for (const [i, t] of tasks.entries()) {
      requireThat(
        ['en', 'uk'].includes(t.language) &&
          [
            'plan',
            'author',
            'sdk',
            'repair',
            'design',
            'abstain',
            'reasoning',
            'conversation',
            'coding',
          ].includes(t.task),
        'Invalid task',
      );
      clean(t.prompt);
      clean(t.target);
      for (const content of [t.prompt, t.target].map(normalize)) {
        requireThat(
          !reserved.has(content) && !protectedSpans.some((span) => content.includes(span)),
          'Reserved example or oracle',
        );
      }
      const key = f.family + '-' + String(i + 1).padStart(2, '0');
      const row = {
        ...t,
        id: key,
        split: split[f.family],
        family: f.family,
        bucket: f.bucket,
        parents: f.parents,
        oracle:
          t.task === 'coding' && f.bucket === 'domain'
            ? { kind: 'exact', expected: t.target }
            : { kind: 'rubric', expected: 'review-' + t.task },
        lineage: f.lineage ?? f.family,
        intent: t.intent ?? key,
      };
      requireThat(id(row.intent), 'Invalid intent');
      const parents = f.parents.map((p) => sources.get(p));
      const digest = hash([row, parents]);
      const decision = decisions.get(key);
      if (decision) {
        requireThat(decision.digest === digest, 'Stale decision');
        decisions.delete(key);
      }
      let disposition = decision?.disposition ?? 'pending';
      if (disposition === 'accepted')
        requireThat(
          parents.every((p) => p.scope === 'public-stable-training'),
          'Missing rights',
        );
      if (f.parents.some((p) => removed.has(p))) disposition = 'withdrawn';
      rows.push({ ...row, digest, disposition });
    }
  }
  requireThat(!decisions.size, 'Unknown record decision');
  const candidates = sorted(rows);
  const review = contamination([...candidates, ...panels]);
  const flagged = new Set(review.flatMap(([a, b]) => [a, b]));
  for (const row of candidates)
    if (flagged.has(row.id) && row.disposition === 'accepted') row.disposition = 'pending';
  const bank = reserve(inputs().boundary.protectedEntries);
  for (const row of candidates)
    if (row.disposition === 'accepted' && findings(row, bank).length) row.disposition = 'pending';
  const eligible = candidates.filter((r) => r.disposition === 'accepted' && r.split === 'train');
  const training = eligible.map((r) => ({
    messages: [
      { role: 'user', content: r.prompt },
      { role: 'assistant', content: r.target },
    ],
  }));
  const active = candidates.filter((r) => r.disposition !== 'withdrawn');
  const stats = (rs) => ({
    count: rs.length,
    category: countBy(rs, 'task'),
    language: countBy(rs, 'language'),
    bucket: countBy(rs, 'bucket'),
    families: countBy(rs, 'family'),
    domainShare: rs.length ? rs.filter((r) => r.bucket === 'domain').length / rs.length : null,
  });
  const card = {
    schema: 'card/v2',
    drafts: stats(active.filter((r) => r.disposition !== 'rejected')),
    eligible: stats(eligible),
    disposition: countBy(candidates, 'disposition'),
    exclusions: inventory.exclusions,
    reviewPairs: review.length,
    withdrawnSources: [...removed].sort(),
    exportIds: eligible.map((r) => r.id),
    reviewRequired: [
      'rights',
      'provenance',
      'bilingual correctness',
      'semantic duplicates',
      'verified repair evidence',
    ],
  };
  const reverse = Object.fromEntries(
    [...sources.keys()].map((s) => [
      s,
      candidates.filter((r) => r.parents.includes(s)).map((r) => r.id),
    ]),
  );
  return { candidates, training, card, review, reverse, split, inventory };
}

export const lines = (rows) => rows.map((r) => canonical(r) + '\n').join('');
