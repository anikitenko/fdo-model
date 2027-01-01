import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, hash, json, requireThat as check } from './common.js';
import { parsePilot } from './pilot.js';
import { validation } from './panels.js';

import { protectedControllers } from '../../evaluations/fixtures/plugins.js';

const history = 'datasets/history/8a72a93';
const raw = (path) => readFileSync(join(root, path), 'utf8');
const lines = (text) =>
  text
    .trimEnd()
    .split('\n')
    .map((line) => JSON.parse(line));
const archivedManifest = '4f280163d25c108c256afa38ea2f0adbbfb2b390f8bf7a25299c0aaf6d5f1f5e';

export function archive() {
  check(hash(raw(history + '/manifest.json')) === archivedManifest, 'Changed historical manifest');
  const m = json(history + '/manifest.json');
  const get = (file, digest = m.files[file]) => {
    const data = raw(history + '/' + file);
    check(hash(data) === digest, 'Changed archive ' + file);
    return data;
  };
  get('freeze.json', m.inputs['evaluations/freeze.json']);
  get('card.json');
  const drafts = lines(get('drafts.jsonl'));
  const assignment = JSON.parse(get('assignment.json'));
  const inventory = JSON.parse(get('inventory.json'));
  check(
    hash(json('datasets/pilot/inventory.json')) === hash(inventory),
    'Historical inventory is read-only',
  );
  const inputs = {};
  for (const s of inventory.sources) {
    const text = raw('datasets/pilot/' + s.file);
    check(hash(text) === s.sha256, 'Changed historical source');
    inputs[s.file] = text;
  }
  parsePilot(inputs); // Validate keyed inputs, never expand or re-label the historical drafts.
  return { inventory, drafts, assignment };
}

function strings(x) {
  if (Array.isArray(x)) return x.flatMap(strings);
  if (x && typeof x === 'object') return Object.values(x).flatMap(strings);
  return typeof x === 'string' || typeof x === 'number' ? [String(x)] : [];
}

// Only public controls and commitments. No final prompts, answers or reviewer notes.
export function boundaries(pilot, cases, packs) {
  const reservations = [],
    protectedEntries = [];
  const add = (name, text) => protectedEntries.push([name, text]);
  const reserve = (item, split) => {
    for (const key of ['family', 'lineage', 'intent', 'source', 'id'])
      if (item[key]) reservations.push([(key === 'id' ? 'record' : key) + ':' + item[key], split]);
  };
  const source = (s, split) => {
    reserve({ source: s.id }, split);
    reservations.push(['digest:' + s.sha256, split]);
  };
  for (const s of pilot.inventory.sources) source(s, 'archive');
  for (const [family, split] of Object.entries(pilot.assignment)) {
    reservations.push(['family:' + family, split === 'train' ? 'archive' : split]);
  }
  for (const r of pilot.drafts) {
    reserve(r, 'archive');
    add('historical-prompt', r.prompt);
    add('historical-target', r.target);
    for (const e of r.evidence ?? []) add('historical-evidence', e);
  }
  for (const s of json('datasets/example/manifest.json').sources) {
    source(s, 'example');
    add('example-source', s.text);
  }
  for (const r of lines(raw('datasets/example/records.jsonl'))) {
    reserve(r, 'example');
    for (const t of r.prompt) add('example-prompt', t.content);
    add('example-target', r.target);
    for (const c of r.oracle) add('example-check', c.expected);
  }
  for (const text of protectedControllers()) add('evaluation-code', text);
  for (const c of [...validation(), ...cases, ...json('evaluations/development/tasks.json')]) {
    reserve(c, c.split);
    add('evaluation-prompt', c.prompt);
    if (c.oracle?.type === 'code') add('bounded-code', String(c.oracle.task));
    for (const text of strings([c.oracle, c.checks, c.context, c.sdk, c.sdkReceipt])) {
      add('evaluation-material', text);
      if (text.includes('\n'))
        for (const line of text.split('\n')) add('evaluation-material', line);
    }
  }
  for (const item of json('evaluations/development/observations.json'))
    add('development-output', item.observation.text);
  for (const e of Object.values(json('knowledge/fixtures/sdk.json'))) {
    for (const d of [e.mandatory, e.optional]) if (d) add('runtime-contract', d.declaration);
  }
  for (const pack of [...packs, json('knowledge/fixtures/pack.json')]) {
    for (const claim of pack.claims) {
      add('product-claim', claim.text);
      if (claim.source) reserve({ source: claim.source }, 'runtime');
    }
  }
  for (const text of strings(json('evaluations/ablation.json').instructions))
    add('evaluation-instruction', text);
  return { reservations, protectedEntries };
}

// The Unicode regex flag changed the catalog function's source, its digest
// and the oracle digest. Reconstruct the original registry binding while
// retaining both revisions for contamination checks. Match entire entries.
export function catalogHistory(boundary) {
  const revisions = json('evaluations/history/phase-2a-3-catalog.json');
  const prior = new Map(revisions.map(({ current, previous }) => [current, previous]));
  const entries = boundary.protectedEntries;
  const original = entries.map((entry) => {
    if (!['evaluation-code', 'evaluation-material'].includes(entry[0])) return entry;
    const key = hash(entry);
    const previous = prior.get(key);
    if (!previous) return entry;
    prior.delete(key);
    return previous;
  });
  check(prior.size === 0, 'Missing current catalog exclusions');
  return {
    genesis: hash({ ...boundary, protectedEntries: original }),
    boundary: { ...boundary, protectedEntries: [...entries, ...revisions.map((r) => r.previous)] },
  };
}
