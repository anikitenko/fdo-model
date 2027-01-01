import { join } from 'node:path';
import { clean, exact, hash, id, requireThat, root, sorted, supplied } from './common.js';

function date(value) {
  requireThat(
    typeof value === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    'Invalid date',
  );
  return value;
}
const version = (s) => typeof s === 'string' && /^\d+\.\d+\.\d+$/.test(s);
const licenses = ['MIT', 'ISC', 'CC0-1.0', 'Apache-2.0'];
const subject = (pack, claim) => claim.subject ?? pack.id;
const current = (row, day) => row.effective <= day && row.expires > day;

function validatePack(pack, schema) {
  exact(pack, 'schema id version audience product claims');
  requireThat(
    pack.schema === schema &&
      id(pack.id) &&
      version(pack.version) &&
      version(pack.product) &&
      pack.audience === 'public' &&
      Array.isArray(pack.claims) &&
      pack.claims.length,
    'Audience or version mismatch',
  );
  const seen = new Map(),
    superseded = new Set();
  for (const claim of pack.claims) {
    const fields = 'id status text effective expires supersedes locator revision digest license';
    exact(claim, schema === 'pack/v2' ? fields : fields + ' subject source sourceDigest');
    requireThat(
      id(claim.id) &&
        !seen.has(claim.id) &&
        id(claim.revision) &&
        ['shipped', 'planned', 'unknown'].includes(claim.status),
      'Invalid claim',
    );
    requireThat(date(claim.effective) < date(claim.expires), 'Invalid interval');
    requireThat(
      licenses.includes(claim.license) &&
        clean(claim.locator) &&
        hash(clean(claim.text)) === claim.digest,
      'Claim provenance',
    );
    if (claim.status === 'shipped')
      requireThat(/^release\/[a-z0-9-]+$/.test(claim.locator), 'Release evidence missing');
    if (claim.supersedes !== null) {
      const prior = seen.get(claim.supersedes);
      requireThat(
        prior &&
          prior.effective < claim.effective &&
          !superseded.has(prior.id) &&
          subject(pack, prior) === subject(pack, claim),
        'Invalid supersession',
      );
      superseded.add(prior.id);
    }
    seen.set(claim.id, claim);
  }
}

// Suppress superseded claims even if their successor has since expired or been withdrawn.
// Resolve disputes across the entire selected catalog before emitting any public text.
function project(packs, asOf, withdrawn) {
  const conflicts = new Map();
  const resolved = packs.map((pack) => {
    const retired = new Set(
      pack.claims.filter((c) => c.effective <= asOf).map((c) => c.supersedes),
    );
    const claims = pack.claims.filter(
      (c) =>
        current(c, asOf) &&
        !retired.has(c.id) &&
        ![c.id, pack.id, c.source, c.subject].some((key) => withdrawn.has(key)),
    );
    for (const c of claims) {
      const key = pack.product + '/' + subject(pack, c);
      if (!conflicts.has(key)) conflicts.set(key, new Set());
      conflicts.get(key).add(c.status + '/' + c.digest);
    }
    return { pack, claims };
  });
  return resolved.map(({ pack, claims }) => ({
    schema: pack.schema === 'pack/v2' ? 'public-pack/v2' : 'public-pack/v3',
    id: pack.id,
    version: pack.version,
    product: pack.product,
    asOf,
    digest: hash(pack),
    claims: sorted(
      claims.filter((c) => conflicts.get(pack.product + '/' + subject(pack, c)).size === 1),
    ),
  }));
}

// Legacy synthetic lifecycle diagnostic. A v2 pack has only one subject and cannot enter v3 export.
export function publicPack(pack, approvals, product, asOf, withdrawn = []) {
  validatePack(pack, 'pack/v2');
  requireThat(pack.product === product, 'Product version mismatch');
  requireThat(approvals.includes(hash(pack)), 'Unapproved pack');
  for (const key of withdrawn) {
    requireThat(
      pack.claims.some((c) => c.id === key) || key === pack.id,
      'Unknown withdrawn claim',
    );
  }
  return project([pack], date(asOf), new Set(withdrawn))[0];
}

// The registry binds the approval list and supplies the date and retained withdrawal IDs.
// All external text is literal data in explicitly named, digest-checked regular files.
export function publicPacks(
  approvals,
  { asOf, product, withdrawn = [], directory = join(root, 'knowledge/public') } = {},
) {
  requireThat(Array.isArray(approvals), 'Invalid pack approvals');
  if (!approvals.length) return [];
  // Explicit directories support offline catalog inspection. Production selection
  // requires the exact requested product version from the reviewed freeze.
  const catalog = product === undefined && directory !== join(root, 'knowledge/public');
  requireThat(catalog || version(product), 'Exact product version required');
  date(asOf);
  if (withdrawn instanceof Set) withdrawn = [...withdrawn];
  requireThat(Array.isArray(withdrawn) && withdrawn.every(id), 'Invalid withdrawal IDs');
  const seen = new Set(),
    sources = new Map(),
    packs = [];
  for (const entry of approvals) {
    exact(entry, 'id fileDigest reviewDigest');
    requireThat(id(entry.id) && !seen.has(entry.id), 'Duplicate or invalid pack');
    seen.add(entry.id);
    const pack = JSON.parse(supplied(directory, entry.id + '.json', entry.fileDigest));
    validatePack(pack, 'pack/v3');
    requireThat(pack.id === entry.id, 'Pack identity');
    const review = JSON.parse(supplied(directory, entry.id + '-review.json', entry.reviewDigest));
    exact(review, 'schema packDigest reviewer scope decision effective expires');
    requireThat(
      review.schema === 'pack-review/v3' &&
        review.packDigest === hash(pack) &&
        id(review.reviewer) &&
        review.scope === 'public-knowledge' &&
        review.decision === 'accepted' &&
        date(review.effective) < date(review.expires),
      'Missing public review',
    );
    for (const claim of pack.claims) {
      requireThat(
        id(claim.subject) && id(claim.source) && !seen.has(claim.id),
        'Invalid claim identity',
      );
      seen.add(claim.id);
      requireThat(
        ['release/' + claim.source, 'brief/' + claim.source].includes(claim.locator),
        'Source locator mismatch',
      );
      const binding = hash([claim.revision, claim.sourceDigest, claim.license, claim.locator]);
      requireThat(
        !sources.has(claim.source) || sources.get(claim.source) === binding,
        'Source changed',
      );
      sources.set(claim.source, binding);
      // The excerpt is source-bound. A plausible citation alone is insufficient.
      const text = supplied(directory, claim.source + '.txt', claim.sourceDigest);
      requireThat(text.includes(claim.text), 'Unresolved source span');
    }
    if (
      (catalog || pack.product === product) &&
      current(review, asOf) &&
      !withdrawn.includes(pack.id)
    )
      packs.push(pack);
  }
  requireThat(
    !catalog || new Set(packs.map((p) => p.product)).size <= 1,
    'Exact product version required',
  );
  return project(sorted(packs), asOf, new Set(withdrawn));
}

// Synthetic SDK diagnostic. Validate optional material in isolation. Missing, malformed or
// disagreeing guidance may never suppress or substitute the current mandatory declaration.
function matches(item, version, digest) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  try {
    exact(item, 'schema version declaration');
    return (
      item.schema === 'mock-contract/v1' &&
      item.version === version &&
      Boolean(clean(item.declaration)) &&
      hash(item) === digest
    );
  } catch {
    return false;
  }
}

export function sdkContext(fixture) {
  if (!fixture) return { status: 'missing', evidence: [] };
  const { mandatory, optional, version: sdkVersion, expectedDigest } = fixture;
  if (!version(sdkVersion) || !matches(mandatory, sdkVersion, expectedDigest))
    return { status: 'blocked', evidence: [] };
  return {
    status: 'current',
    version: sdkVersion,
    digest: expectedDigest,
    evidence: [mandatory.declaration],
    guide: matches(optional, sdkVersion, expectedDigest),
  };
}
