import { hash, requireThat, id } from './common.js';

export const normalize = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
function fingerprint(text) {
  const words = normalize(text).match(/[\p{L}\d]+/gu) ?? [];
  return new Set(words.slice(4).map((_, i) => words.slice(i, i + 5).join(' ')));
}
function codeKey(s) {
  if (!/=>|\b(?:def|function|return|const|let|SELECT)\b/.test(s)) return '';
  const ids = new Map();
  return s
    .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
    .replace(/[A-Za-z_$][\w$]*/g, (word, offset) => {
      if (s[offset - 1] === '.' || /^(return|function|const|let|def|true|false|null)$/.test(word))
        return word;
      if (!ids.has(word)) ids.set(word, 'v' + ids.size);
      return ids.get(word);
    })
    .replace(/\s/g, '');
}

// Small, inspectable bilingual review vocabulary. A match is a review hint, never a verdict.
const concepts = [
  /rollback|revert|відкат/u,
  /deploy|rollout|розгортан/u,
  /restart|reboot|перезапуск/u,
  /backup|snapshot|знімок|резервн.{0,5}коп/u,
  /restore|recover|віднов/u,
  /outage|downtime|простою|недоступн/u,
  /without network|offline|без мережі|без зв’язку/u,
  /duplicate|repeated|дублі|повторн/u,
  /booking|reservation|бронюван/u,
  /approved|approval|погоджен|затверджен/u,
  /cancel|скасув/u,
  /retry|повторити/u,
];
export function topics(prompt) {
  const words = normalize(prompt);
  return concepts.flatMap((pattern, i) => (pattern.test(words) ? [i] : []));
}

// Pinned assignments win. Each connected component gets one namespace even across revisions.
export function partition(groups, seed) {
  const owners = new Map();
  const roots = new Map();
  function root(x) {
    if (roots.get(x) !== x) roots.set(x, root(roots.get(x)));
    return roots.get(x);
  }
  for (const g of groups) {
    requireThat(id(g.family) && !roots.has(g.family), 'Duplicate family ' + g.family);
    roots.set(g.family, g.family);
    for (const key of g.links) {
      if (owners.has(key)) {
        const a = root(g.family),
          b = root(owners.get(key));
        roots.set(a, a < b ? a : b);
        roots.set(b, a < b ? a : b);
      }
      owners.set(key, g.family);
    }
  }
  const claims = new Map();
  for (const g of groups.filter((g) => g.split)) {
    const k = root(g.family);
    requireThat(['train', 'validation', 'final', 'development'].includes(g.split), 'Invalid namespace');
    requireThat(!claims.has(k) || claims.get(k) === g.split, 'Cross-split lineage or source');
    claims.set(k, g.split);
  }
  return Object.fromEntries(
    groups.map((g) => {
      const key = root(g.family);
      const n = parseInt(hash([seed, key]).slice(0, 8), 16) % 10;
      return [g.family, claims.get(key) ?? (n < 8 ? 'train' : n === 8 ? 'validation' : 'final')];
    }),
  );
}

export function contamination(rows) {
  const seen = new Map(),
    review = [];
  const indexed = rows.map((r) => {
    function bind(key, unique = false) {
      const prev = seen.get(key);
      if (prev) {
        requireThat(prev.split === r.split, 'Cross-split duplicate ' + r.id);
        requireThat(!unique, 'Duplicate prompt ' + r.id);
        if (prev.family !== r.family) review.push([prev.id, r.id, 'clone']);
      }
      seen.set(key, r);
    }
    bind('id:' + r.id, true);
    bind('prompt:' + normalize(r.prompt), true);
    if (r.target?.length >= 40) bind('answer:' + normalize(r.target));
    for (const s of [r.prompt, r.target].filter(Boolean)) {
      const key = codeKey(s);
      if (key.length >= 18) bind('code:' + key);
    }
    if (r.intent) bind('intent:' + r.intent);
    return { ...r, topics: topics(r.prompt), grams: fingerprint(r.prompt + ' ' + (r.target ?? '')) };
  });
  for (const [i, a] of indexed.entries()) {
    for (let j = 0; j < i; j++) {
      const b = indexed[j];
      if (
        a.family !== b.family &&
        a.topics.length >= 2 &&
        a.topics.filter((x) => b.topics.includes(x)).length >= 2
      ) {
        review.push([b.id, a.id, 'semantic-review']);
      }
      if (
        !a.grams.size ||
        Math.min(a.grams.size, b.grams.size) < 0.8 * Math.max(a.grams.size, b.grams.size)
      )
        continue;
      let shared = 0;
      for (const g of a.grams) if (b.grams.has(g)) shared++;
      if (shared / (a.grams.size + b.grams.size - shared) >= 0.8) {
        requireThat(a.split === b.split, 'Cross-split near duplicate');
        review.push([b.id, a.id, 'shingle']);
      }
    }
  }
  return review;
}
