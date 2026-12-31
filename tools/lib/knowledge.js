import { clean, exact, hash, id, requireThat, sorted } from './common.js';

function date(value) {
  requireThat(
    /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    'Invalid date',
  );
  return value;
}
const version = (s) => /^\d+\.\d+\.\d+$/.test(s);

export function publicPack(pack, approvals, product, asOf, withdrawn = []) {
  exact(pack, 'schema id version audience product claims');
  requireThat(
    pack.schema === 'pack/v2' &&
      id(pack.id) &&
      version(pack.version) &&
      pack.audience === 'public' &&
      version(product) &&
      pack.product === product,
    'Audience or version mismatch',
  );
  date(asOf);
  const seen = new Map(),
    retired = new Set();
  for (const claim of pack.claims) {
    exact(claim, 'id status text effective expires supersedes locator revision digest license');
    requireThat(
      id(claim.id) &&
        !seen.has(claim.id) &&
        id(claim.revision) &&
        ['shipped', 'planned', 'unknown'].includes(claim.status),
      'Invalid claim',
    );
    requireThat(date(claim.effective) < date(claim.expires), 'Invalid interval');
    requireThat(
      ['MIT', 'ISC', 'CC0-1.0', 'Apache-2.0'].includes(claim.license) &&
        clean(claim.locator) &&
        hash(clean(claim.text)) === claim.digest,
      'Claim provenance',
    );
    if (claim.status === 'shipped')
      requireThat(claim.locator.startsWith('release/'), 'Release evidence missing');
    if (claim.supersedes !== null) {
      const prior = seen.get(claim.supersedes);
      requireThat(
        prior &&
          prior.effective < claim.effective &&
          ![...seen.values()].some((c) => c.supersedes === prior.id),
        'Invalid supersession',
      );
      if (claim.effective <= asOf) retired.add(prior.id);
    }
    seen.set(claim.id, claim);
  }
  const digest = hash(pack);
  requireThat(approvals.includes(digest), 'Unapproved pack');
  for (const key of withdrawn) requireThat(seen.has(key) || key === pack.id, 'Unknown withdrawn claim');
  const claims = sorted(
    [...seen.values()].filter(
      (c) =>
        c.effective <= asOf &&
        c.expires > asOf &&
        !retired.has(c.id) &&
        !withdrawn.includes(c.id) &&
        !withdrawn.includes(pack.id),
    ),
  );
  return { schema: 'public-pack/v2', id: pack.id, version: pack.version, product, asOf, digest, claims };
}

// Only synthetic fixture receipts. Real installed SDK validation stays with FDO.
export function sdkContext(fixture) {
  if (!fixture) return { status: 'missing', evidence: [] };
  exact(fixture, 'version expectedDigest mandatory optional');
  const { mandatory, optional, version, expectedDigest } = fixture;
  const valid = (item) => {
    if (!item) return false;
    exact(item, 'schema version declaration');
    return (
      item.schema === 'mock-contract/v1' && item.version === version && Boolean(clean(item.declaration))
    );
  };
  if (!valid(mandatory) || hash(mandatory) !== expectedDigest)
    return { status: 'blocked', evidence: [] };
  // Do not allow an optional claim to replace or extend a mandatory declaration.
  const guide = valid(optional) && optional.declaration === mandatory.declaration;
  return {
    status: 'current',
    version,
    digest: expectedDigest,
    evidence: [mandatory.declaration],
    guide,
  };
}
