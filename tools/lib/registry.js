import { verify, createPublicKey } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import {
  canonical,
  clean,
  exact,
  hash,
  id,
  requireThat as check,
  sorted,
  supplied,
} from './common.js';
import { findings, reserve, segments } from './exclusion.js';

const digest = (x) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const day = (x) =>
  typeof x === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x;

// One canonical encoding also rejects repeated JSON members (including escaped keys).
export function readCanonical(text) {
  const data = JSON.parse(text);
  check(canonical(data) + '\n' === text, 'Noncanonical or duplicate JSON keys');
  return data;
}
export function append(registry, at, change) {
  const event = { at, previous: registry.head, change };
  return { ...registry, head: hash(event), events: [...registry.events, event] };
}

function retainTip(directory, chain) {
  // One exclusive file per generation makes competing forks and truncation fail closed.
  mkdirSync(directory, { recursive: true });
  const path = (n) => join(directory, String(n));
  check(!existsSync(path(chain.length)), 'Registry rollback');
  for (const [i, tip] of chain.entries()) {
    try {
      writeFileSync(path(i), tip, { flag: 'wx' });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    check(readFileSync(path(i), 'utf8') === tip, 'Registry fork');
  }
}

function importSource(dir, change, state) {
  exact(change, 'kind key aliases revision file digest parents origin license scope');
  const { key, aliases, revision, file, digest: sha, parents, origin, license, scope } = change;
  check(
    id(key) &&
      id(revision) &&
      digest(sha) &&
      Array.isArray(parents) &&
      Array.isArray(aliases) &&
      file === key + '-' + revision + '.json' &&
      scope === 'public-stable' &&
      ['original', 'licensed', 'generated'].includes(origin) &&
      ['MIT', 'Apache-2.0', 'CC0-1.0', 'ISC'].includes(license),
    'Ineligible source identity or scope',
  );
  const { names, sources, records, locks } = state;
  const old = sources.get(key);
  check(
    !old?.revisions.includes(revision) && !locks.has('digest:' + sha),
    'Repeated source revision or bytes',
  );
  for (const name of [key, ...aliases]) {
    check(
      id(name) && (!names.has(name) || names.get(name) === key),
      'Source identity or alias conflict',
    );
    names.set(name, key);
    locks.set('source:' + name, 'train');
  }
  check(new Set([key, ...aliases]).size === aliases.length + 1, 'Duplicate source key');
  // New versions retain every ancestor. Inputs list parents before descendants.
  const dependencies = parents.map((p) => sources.get(names.get(p)));
  check(
    dependencies.every((s) => s && !s.ancestors.includes(key)),
    'Missing or cyclic source parent',
  );
  check(new Set(dependencies).size === parents.length, 'Duplicate source parent');
  const ancestors = [
    ...new Set([key, ...(old?.ancestors ?? []), ...dependencies.flatMap((s) => s.ancestors)]),
  ].sort();
  const parentBindings = ancestors.filter((p) => p !== key).map((p) => [p, sources.get(p).basis]);
  check(!old || old.origin === origin, 'Origin changed');
  const source = {
    key,
    ancestors,
    parentBindings,
    basis: hash([change, parentBindings]),
    origin,
    license,
    revisions: [...(old?.revisions ?? []), revision],
  };
  sources.set(key, source);
  locks.set('digest:' + sha, 'train');
  const rows = readCanonical(supplied(dir, file, sha));
  check(Array.isArray(rows) && rows.length > 0, 'Empty authority source');
  for (const row of rows) {
    exact(row, 'id family lineage intent task language bucket prompt target code evidence');
    check(
      [row.id, row.family, row.lineage, row.intent].every(id) &&
        ['en', 'uk'].includes(row.language) &&
        ['general', 'domain'].includes(row.bucket) &&
        [
          'plan',
          'author',
          'sdk',
          'repair',
          'design',
          'reasoning',
          'coding',
          'abstain',
          'conversation',
        ].includes(row.task),
      'Invalid training record',
    );
    check(Array.isArray(row.evidence) && typeof row.code === 'string', 'Invalid evidence');
    for (const field of [row.prompt, row.target, ...row.evidence, ...(row.code ? [row.code] : [])])
      clean(field);
    const previous = records.get(row.id);
    check(
      !previous ||
        (previous.source === key &&
          previous.revision !== revision &&
          previous.family === row.family &&
          previous.lineage === row.lineage &&
          previous.intent === row.intent),
      'Duplicate or rebound record',
    );
    const priorIntent = state.intents.get(row.intent);
    check(!priorIntent || priorIntent === row.id, 'Duplicate intent');
    state.intents.set(row.intent, row.id);
    for (const link of [
      'family:' + row.family,
      'lineage:' + row.lineage,
      'intent:' + row.intent,
      'record:' + row.id,
    ]) {
      check(!locks.has(link) || locks.get(link) === 'train', 'Cross-version split conflict');
      const owner = state.owners.get(link);
      check(!owner || ancestors.includes(owner), 'Undeclared family or lineage parent');
      if (!owner) state.owners.set(link, key);
      locks.set(link, 'train');
    }
    const record = { ...row, source: key, revision, digest: hash([row, source.basis]) };
    records.set(row.id, record);
    state.history.push(record);
  }
}

// The signing identity comes from the pinned authority, never from a submitted decision.
// A declaration, embedded certificate or signature alone is insufficient.
function decision(dir, event, state) {
  const { change, previous, at } = event;
  exact(
    change,
    'kind subject basis reviewer decision replaces expires scope rationale documents signature',
  );
  const {
    subject,
    basis,
    reviewer,
    decision: verdict,
    replaces,
    expires,
    scope,
    rationale,
    documents,
    signature,
  } = change;
  const prior = state.decisions.get(subject);
  const [type, key, ...extra] = subject.split(':');
  if (type === 'conflict') {
    const match = project(state, at, state.bank).review.find((f) => f.key === key);
    check(match && !match.hard, 'Unreviewable contamination decision');
  }
  const source = state.sources.get(key);
  const expected = { source: source?.basis, record: state.records.get(key)?.digest, conflict: key };
  check(
    Object.hasOwn(expected, type) && !extra.length && digest(basis) && expected[type] === basis,
    'Unresolved or stale review',
  );
  check(
    id(reviewer) &&
      day(expires) &&
      expires > at &&
      clean(rationale) &&
      Array.isArray(documents) &&
      ['accept', 'reject', 'revoke'].includes(verdict) &&
      replaces === (prior?.digest ?? null),
    'Invalid decision history',
  );
  const role = {
    source: 'adapt-and-redistribute',
    record: 'train-only',
    conflict: 'false-positive',
  }[type];
  check(scope === role, 'Review scope mismatch');
  const anchor = state.reviewers.get(reviewer);
  const { signature: ignored, ...body } = change;
  const authenticated = Boolean(
    anchor &&
    anchor.scopes.includes(scope) &&
    typeof signature === 'string' &&
    verify(
      null,
      Buffer.from(canonical({ at, previous, change: body })),
      anchor.publicKey,
      Buffer.from(signature, 'base64'),
    ),
  );
  if (verdict === 'accept') {
    check(authenticated, 'Unauthenticated approval');
    const required =
      type === 'source'
        ? ['rights', 'notice', ...(source.origin === 'generated' ? ['generator-terms'] : [])]
        : ['evidence'];
    check(documents.length === required.length, 'Missing retained evidence');
    for (const [i, d] of documents.entries()) {
      exact(d, 'kind file digest');
      check(
        d.kind === required[i] && d.file.endsWith('.txt') && digest(d.digest),
        'Invalid evidence reference',
      );
      supplied(dir, d.file, d.digest);
    }
    check(new Set(documents.map((d) => d.digest)).size === documents.length, 'Reused evidence');
  }
  if (verdict !== 'accept') {
    for (const d of documents) {
      exact(d, 'kind file digest');
      check(
        d.kind === 'evidence' && d.file.endsWith('.txt') && digest(d.digest),
        'Invalid adverse evidence',
      );
      supplied(dir, d.file, d.digest);
    }
  }
  state.decisions.set(subject, {
    digest: hash(event),
    basis,
    verdict,
    expires,
    authenticated,
    reviewer,
    scope,
  });
}

// Only simulation fixtures can exercise a one-key grant. Real intake needs
// separate people for rights, technical review and any overlap adjudication.
// The independent review pin commits to the exact decisions, not just IDs.
function intake(state, subjects, conflicts) {
  const decisions = subjects.map((key) => state.decisions.get(key));
  const keys = decisions.map((d) =>
    state.reviewers.get(d.reviewer).publicKey.export({ type: 'spki', format: 'pem' }),
  );
  const [technical, ...rights] = keys;
  const overlap = rights.splice(rights.length - conflicts);
  const separate =
    !rights.includes(technical) && overlap.every((k) => k !== technical && !rights.includes(k));
  const pin = hash(decisions.map((d) => d.digest));
  return {
    pin,
    separate,
    allowed: !state.independent || (separate && state.intakePins.includes(pin)),
  };
}

function project(state, asOf, protectedBank) {
  const { sources, records, withdrawn, decisions, history } = state;
  const passes = (subject, basis) => {
    const d = decisions.get(subject);
    return d?.basis === basis && d.authenticated && d.verdict === 'accept' && asOf < d.expires;
  };
  const review = [],
    training = [],
    exportIds = [],
    reverse = {},
    bindings = {};
  const historical = history.map((r) => [r, segments(r)]);
  for (const s of sources.values()) {
    bindings['source:' + s.key] = s.basis;
    reverse[s.key] = [];
  }
  const rows = sorted([...records.values()]).map((r) => {
    const src = sources.get(r.source);
    for (const p of src.ancestors) reverse[p].push(r.id);
    const subject = 'record:' + r.id;
    bindings[subject] = r.digest;
    let disposition = 'pending',
      clearance = null;
    const matches = findings(r, protectedBank);
    for (const [other, parts] of historical) {
      if (other.id !== r.id) matches.push(...findings(r, parts));
    }
    const unique = [...new Map(matches.map((x) => [x.key, x])).values()];
    review.push(...unique.map((x) => ({ ...x, record: r.id })));
    const affected = src.ancestors.some((p) => withdrawn.has(p)) || state.excluded.has(r.id);
    const current =
      src.revisions.at(-1) === r.revision &&
      src.ancestors.every((p) =>
        sources.get(p).parentBindings.every(([name, d]) => sources.get(name).basis === d),
      );
    if (affected) disposition = 'withdrawn';
    else if (!current) disposition = 'stale';
    else if (unique.some((f) => f.hard || !passes('conflict:' + f.key, f.key)))
      disposition = 'quarantine';
    else if (
      [subject, ...src.ancestors.map((p) => 'source:' + p)].some(
        (k) => decisions.has(k) && decisions.get(k).verdict !== 'accept',
      )
    )
      disposition = 'blocked';
    else if (
      passes(subject, r.digest) &&
      src.ancestors.every((p) => passes('source:' + p, sources.get(p).basis))
    ) {
      clearance = intake(
        state,
        [
          subject,
          ...src.ancestors.map((p) => 'source:' + p),
          ...unique.map((f) => 'conflict:' + f.key),
        ],
        unique.length,
      );
      if (clearance.allowed) {
        disposition = 'accepted';
        exportIds.push(r.id);
        training.push({
          messages: [
            { role: 'user', content: r.prompt },
            { role: 'assistant', content: r.target },
          ],
        });
      }
    }
    return {
      clearance,
      id: r.id,
      source: src.key,
      digest: r.digest,
      disposition,
      family: r.family,
      lineage: r.lineage,
      bucket: r.bucket,
      task: r.task,
      language: r.language,
    };
  });
  return { rows, review, reverse, bindings, training, exportIds };
}

export function reconcile({
  dir,
  registry,
  genesisDigest,
  independent = true,
  intakePins = [],
  enrollmentPins = [],
  reservations,
  protectedEntries,
  checkpoint,
  today = new Date().toISOString().slice(0, 10),
}) {
  exact(registry, 'schema genesis events head');
  const { genesis, events } = registry;
  check(
    Array.isArray(events) && day(genesis.asOf) && Array.isArray(genesis.reviewers),
    'Invalid authority metadata',
  );
  check(
    registry.schema === 'authority/v3' && hash(genesis) === genesisDigest,
    'Untrusted registry root',
  );
  const state = {
    independent,
    intakePins,
    bank: reserve(protectedEntries),
    owners: new Map(),
    intents: new Map(),
    names: new Map(),
    locks: new Map(),
    reviewers: new Map(),
    sources: new Map(),
    records: new Map(),
    withdrawn: new Set(),
    excluded: new Set(),
    knowledge: new Set(),
    decisions: new Map(),
    history: [],
  };
  function enroll(r) {
    exact(r, 'id publicKey scopes');
    check(
      typeof r.publicKey === 'string' && r.publicKey.startsWith('-----BEGIN PUBLIC KEY-----'),
      'Public key required',
    );
    const publicKey = createPublicKey(r.publicKey);
    check(
      id(r.id) &&
        !state.reviewers.has(r.id) &&
        publicKey.asymmetricKeyType === 'ed25519' &&
        publicKey.export({ type: 'spki', format: 'pem' }) === r.publicKey &&
        Array.isArray(r.scopes) &&
        r.scopes.every((s) =>
          ['train-only', 'adapt-and-redistribute', 'false-positive'].includes(s),
        ),
      'Invalid reviewer',
    );
    state.reviewers.set(r.id, { ...r, publicKey });
  }
  genesis.reviewers.forEach(enroll);
  const pendingPins = new Set(enrollmentPins);
  for (const [key, split] of reservations) {
    check(!state.locks.has(key) || state.locks.get(key) === split, 'Conflicting reservation');
    state.locks.set(key, split);
    if (key.startsWith('source:')) state.names.set(key.slice(7), null);
  }
  let asOf = genesis.asOf;
  const chain = [genesisDigest];
  for (const event of events) {
    exact(event, 'at previous change');
    const { at, previous, change } = event;
    check(day(at) && at >= asOf && previous === chain.at(-1), 'Broken authority history');
    asOf = at;
    if (change.kind === 'enroll') {
      exact(change, 'kind reviewer documents');
      check(
        pendingPins.delete(hash(event)) &&
          Array.isArray(change.documents) &&
          change.documents.length === 1,
        'Untrusted reviewer enrollment',
      );
      const [doc] = change.documents;
      exact(doc, 'kind file digest');
      check(
        doc.kind === 'authority' && doc.file.endsWith('.txt') && digest(doc.digest),
        'Invalid enrollment',
      );
      supplied(dir, doc.file, doc.digest);
      enroll(change.reviewer);
    } else if (change.kind === 'source') importSource(dir, change, state);
    else if (change.kind === 'review') decision(dir, event, state);
    else if (change.kind === 'reserve') {
      exact(change, 'kind split identity');
      check(
        ['validation', 'development', 'final', 'runtime'].includes(change.split) &&
          /^(family|lineage|intent|source|record):[a-z][a-z0-9-]*$/.test(change.identity) &&
          !state.locks.has(change.identity),
        'Invalid prior split',
      );
      state.locks.set(change.identity, change.split);
      if (change.identity.startsWith('source:')) {
        const key = change.identity.slice(7);
        check(!state.names.has(key), 'Source already assigned');
        state.names.set(key, null);
      }
    } else {
      exact(change, 'kind key');
      const { key, kind } = change;
      check(id(key), 'Invalid withdrawal ID');
      if (kind === 'withdraw') {
        check(state.names.has(key), 'Unknown source withdrawal');
        state.withdrawn.add(state.names.get(key) ?? key);
      } else if (kind === 'exclude') {
        check(state.locks.has('record:' + key), 'Unknown record exclusion');
        state.excluded.add(key);
      } else if (kind === 'withdraw-knowledge') state.knowledge.add(key);
      else throw new Error('Unknown registry event');
    }
    chain.push(hash(event));
  }
  check(
    registry.head === chain.at(-1) && day(asOf) && day(today) && asOf <= today,
    'Registry head or date mismatch',
  );
  check(!pendingPins.size, 'Missing retained enrollment');
  // An expired positive grant may never be revived by backdating a snapshot.
  const result = project(state, today, state.bank);
  check(checkpoint, 'Missing prior authority checkpoint');
  retainTip(checkpoint, chain);
  return {
    ...result,
    asOf,
    head: registry.head,
    assignments: Object.fromEntries(state.locks),
    excluded: [...state.excluded].sort(),
    withdrawn: [...state.withdrawn].sort(),
    knowledge: [...state.knowledge].sort(),
    decisions: Object.fromEntries(state.decisions),
  };
}

export function loadRegistry(dir) {
  return readCanonical(readFileSync(join(dir, 'registry.json'), 'utf8'));
}
export function saveRegistry(dir, registry) {
  const temp = join(dir, 'registry-' + process.pid + '.tmp');
  writeFileSync(temp, canonical(registry) + '\n', { flag: 'wx' });
  renameSync(temp, join(dir, 'registry.json'));
}
