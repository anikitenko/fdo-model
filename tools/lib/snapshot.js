import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonical, hash, id, json, root, requireThat as check, supplied } from './common.js';
import { archive, boundaries, catalogHistory } from './history.js';
import { append, loadRegistry, reconcile, saveRegistry, readCanonical } from './registry.js';
import { publicPacks } from './knowledge.js';
import { finalPlan } from './panels.js';
import { qualification } from './qualification.js';
import { score } from './runner.js';
import { suiteDigest } from './measurement.js';
import { toolchain } from '../runtime.js';

const local = join(root, '.local');
const directory = join(root, 'datasets/authority');
const today = () => new Date().toISOString().slice(0, 10);
const bytes = (name) => readFileSync(join(root, name), 'utf8');
const lines = (rows) => rows.map((r) => canonical(r) + '\n').join('');
const counts = (rows, key) =>
  Object.fromEntries(
    Object.entries(Object.groupBy(rows, (r) => r[key])).map(([k, v]) => [k, v.length]),
  );

// Include withdrawn and expired texts in the exclusion bank. They never become training material.
export function inputs() {
  const pilot = archive(),
    cases = qualification();
  const approvals = json('knowledge/approvals.json');
  const packs = approvals.map((a) => {
    check(id(a.id), 'Invalid pack ID');
    return JSON.parse(supplied(join(root, 'knowledge/public'), a.id + '.json', a.fileDigest));
  });
  const { boundary, genesis } = catalogHistory(boundaries(pilot, cases, packs));
  const bindings = {
    history: hash(bytes('datasets/history/8a72a93/manifest.json')),
    boundary: genesis,
    approvals: hash(approvals),
    custody: hash(json('evaluations/final/retained.json')),
  };
  return { pilot, cases, approvals, boundary, bindings };
}

export function frozen() {
  const freeze = json('evaluations/freeze.json');
  for (const [file, digest] of Object.entries(freeze.files))
    check(hash(bytes(file)) === digest, 'Unfrozen input ' + file);
  check(
    freeze.protocol === 'Q1-offline-v3.2' && suiteDigest === freeze.validationV3,
    'Unexpected suite',
  );
  const runtime = toolchain();
  check(hash(freeze.runtime) === hash(runtime), 'Runtime changed');
  return { freeze, runtime };
}

// Tests and drills use isolated directories and synthetic anchors with this same writer.
// Only the CLI chooses the production root, trusted genesis, UTC day and checkpoint.
export function snapshot({
  dir,
  checkpoint,
  genesisDigest,
  material,
  runtime,
  independent = false,
  intakePins = [],
  product = null,
  enrollmentPins = [],
  day = today(),
  withdraw = [],
}) {
  const { pilot, cases, approvals, boundary, bindings } = material;
  const prior = loadRegistry(dir);
  check(
    hash(prior.genesis.bindings) === hash(bindings),
    'Changed archive, exclusions, custody or knowledge',
  );
  const replay = (registry) =>
    reconcile({
      dir,
      registry,
      genesisDigest,
      enrollmentPins,
      independent: independent || dir === directory || !registry.genesis.reviewers.length,
      intakePins,
      ...boundary,
      checkpoint,
      today: day,
    });
  let registry = prior;
  if (withdraw.length) {
    replay(prior);
    for (const key of withdraw) registry = append(registry, day, { kind: 'withdraw', key });
  }
  const state = replay(registry);
  if (withdraw.length) saveRegistry(dir, registry);
  check(loadRegistry(dir).head === state.head, 'Concurrent authority change');
  const packs = publicPacks(approvals, { product, asOf: day, withdrawn: state.knowledge });
  const archived = pilot.drafts.filter(
    (r) => !r.parents.some((k) => state.withdrawn.includes(k)) && !state.excluded.includes(r.id),
  );
  const {
    reverse,
    training,
    rows,
    review,
    exportIds,
    assignments,
    decisions,
    bindings: subjects,
  } = state;
  for (const source of pilot.inventory.sources)
    reverse[source.id] = pilot.drafts.filter((r) => r.parents.includes(source.id)).map((r) => r.id);
  const card = {
    schema: 'card/v3',
    reviewOnly: {
      pending: archived.length,
      withdrawn: pilot.drafts.length - archived.length,
      language: counts(archived, 'language'),
      bucket: counts(archived, 'bucket'),
      category: counts(archived, 'task'),
      families: counts(archived, 'family'),
    },
    exclusions: pilot.inventory.exclusions,
    withdrawn: state.withdrawn,
    excluded: state.excluded,
    knowledgeWithdrawn: state.knowledge,
    disposition: counts(rows, 'disposition'),
    eligible: training.length,
    exportIds,
    eligibleBucket: counts(
      rows.filter((r) => r.disposition === 'accepted'),
      'bucket',
    ),
    eligibleLanguage: counts(
      rows.filter((r) => r.disposition === 'accepted'),
      'language',
    ),
    findings: review.length,
  };
  const dev = json('evaluations/development/tasks.json');
  const replayed = json('evaluations/development/observations.json').map((test) => {
    const c = dev.find((x) => x.id === test.id);
    const result = score(c, test.observation);
    check(test.expected === result.cause, 'Unexpected diagnostic ' + test.id);
    return { ...result, diagnostic: true };
  });
  mkdirSync(local, { recursive: true });
  const productionScope = dir === directory;
  const out = mkdtempSync(join(productionScope ? local : dir, 'snapshot-'));
  const checksums = {};
  function write(name, value) {
    const text = typeof value === 'string' ? value : canonical(value) + '\n';
    const file = join(out, name);
    writeFileSync(file, text, { flag: 'wx' });
    checksums[name] = hash(readFileSync(file, 'utf8'));
    check(checksums[name] === hash(text), 'Snapshot write mismatch');
  }
  write('review-only.jsonl', lines(archived));
  write('train.jsonl', lines(training));
  write('card.json', card);
  write('review.json', { subjects, decisions, rows, review });
  write('reverse.json', reverse);
  write('assignment.json', assignments);
  write('validation.jsonl', lines(cases));
  write('final-allocation.json', finalPlan());
  write('development-results.jsonl', lines(replayed));
  write('public-packs.json', packs);
  check(loadRegistry(dir).head === registry.head, 'Registry advanced during build');
  write('manifest.json', {
    schema: 'snapshot/v3',
    scope: productionScope ? 'production' : 'simulation',
    runtime,
    day,
    product,
    authority: {
      head: registry.head,
      revision: registry.events.length,
      digest: hash(registry),
      genesisDigest,
      ...bindings,
    },
    protocol: hash(bytes('evaluations/freeze.json')),
    validationV3: suiteDigest,
    files: { ...checksums },
  });
  return { out, checksums, card, state };
}

// A clean worktree may have no local tips. Once a registry is tracked, its committed
// prefix is the minimum accepted state, even if the local replay cache is lost.
function committedPrefix() {
  if (!existsSync(join(root, '.git'))) return;
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0' },
    });
  const file = 'datasets/authority/registry.json';
  if (!git('ls-tree', 'HEAD', '--', file)) return;
  const prior = readCanonical(git('show', 'HEAD:' + file));
  const next = loadRegistry(directory);
  check(
    hash(prior.genesis) === hash(next.genesis) &&
      hash(prior.events) === hash(next.events.slice(0, prior.events.length)),
    'Changed committed authority',
  );
}

export function production(drill = false) {
  committedPrefix();
  const { freeze, runtime } = frozen();
  const material = inputs();
  let dir = directory,
    checkpoint = join(local, 'authority-tips');
  mkdirSync(local, { recursive: true });
  if (drill) {
    // A withdrawal drill never edits the production registry or its anti-rollback checkpoint.
    dir = mkdtempSync(join(local, 'drill-'));
    const registry = loadRegistry(directory);
    reconcile({
      dir: directory,
      registry,
      genesisDigest: freeze.authorityRoot,
      enrollmentPins: freeze.enrollmentPins,
      ...material.boundary,
      checkpoint,
    });
    for (const { change } of registry.events) {
      for (const ref of change.kind === 'source' ? [change] : (change.documents ?? [])) {
        const data = supplied(directory, ref.file, ref.digest);
        writeFileSync(join(dir, ref.file), data);
      }
    }
    saveRegistry(dir, registry);
    checkpoint = join(dir, 'tips');
  }
  return {
    dir,
    checkpoint,
    genesisDigest: freeze.authorityRoot,
    enrollmentPins: freeze.enrollmentPins,
    runtime,
    independent: true,
    intakePins: freeze.intakePins,
    product: freeze.product,
    material,
  };
}
