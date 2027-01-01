import { isDeepStrictEqual } from 'node:util';

// Values and expected results are fixed independently of the tiny expression interpreters.
export const vectors = {
  65: [
    [0, true],
    [1, false],
    [7, true],
    [8, false],
    [-14, true],
    [-9, false],
    [49, true],
  ],
  66: [
    [[], []],
    [[4], [4]],
    [
      [5, 7],
      [5, 7],
    ],
    [
      [2, 4, 0],
      [4, 0],
    ],
    [
      [3, 1, 1, 5],
      [1, 5],
    ],
    [
      [1, 2, 3, 4, 5],
      [4, 5],
    ],
  ],
  67: [
    [null, 0],
    [0, 0],
    [1.2, 1.2],
    [-2, -2],
    [11, 11],
  ],
  68: [
    [{}, 0],
    [{ x: 0 }, 1],
    [{ a: null, b: false }, 2],
    [{ a: 1, b: 2, c: 3 }, 3],
  ],
};

// Preserve the original 22 commitments. Additional deterministic challenges are
// bound by the suite and by each revised case. Include a length past every legal
// literal slice endpoint in this grammar.
export const challenges = {
  65: [-49, -8, -7, -1, 6, 14, 21, 70, 98, 105, 1000].map((n) => [n, n % 7 === 0]),
  66: [6, 17, 100, 1002].map((length) => [
    Array.from({ length }, (_, i) => i),
    [length - 2, length - 1],
  ]),
  67: [
    [-0.25, -0.25],
    [2 ** 32, 2 ** 32],
  ],
  68: [
    [{ toString: null, constructor: [], ['__proto__']: 1 }, 3],
    [{ '': 0, 7: true }, 2],
  ],
};

// Only parse closed expression forms. Never execute a supplied program.
function unwrap(source) {
  while (source.startsWith('(') && source.endsWith(')') && balanced(source.slice(1, -1)))
    source = source.slice(1, -1).trim();
  return source;
}
function divisibility(source) {
  const integer = /^Number\s*\.\s*isInteger\s*\(\s*n\s*\/\s*([1-9]\d{0,2})\s*\)$/.exec(source);
  if (integer) return (n) => Number.isInteger(n / Number(integer[1]));
  if (!balanced(source)) return;
  const compare = /^(.+?)(===?|!==?)(.+)$/.exec(source);
  let expr = source;
  if (compare) {
    const a = unwrap(compare[1].trim()),
      b = unwrap(compare[3].trim());
    if (a !== '0' && b !== '0') return;
    expr = a === '0' ? b : a;
  }
  const negated = !compare && /^!\s*\(/.test(expr);
  if (negated) {
    const inner = expr.slice(1).trim();
    expr = unwrap(inner);
    if (expr === inner) return;
  }
  const match = /^\(?\s*n\s*\)?\s*%\s*\(?\s*([1-9]\d{0,2})\s*\)?$/.exec(expr);
  if (!match || !balanced(expr)) return;
  const divisor = Number(match[1]);
  if (negated) return (n) => !(n % divisor);
  if (compare) return (n) => (n % divisor === 0) === (compare[2][0] === '=');
  return (n) => n % divisor;
}
function balanced(text) {
  let depth = 0;
  for (const token of text) {
    if (token === '(') depth++;
    if (token === ')' && --depth < 0) return false;
  }
  return depth === 0;
}
function slice(source) {
  // Python disallows non-zero decimal integers with leading zeroes.
  if (/\b0\d*[1-9]/.test(source)) return;
  const text = source.replace(/len\s*\(\s*xs\s*\)/g, 'len(xs)');
  const m =
    /^xs\s*\[\s*(?:(len\(xs\))\s*)?(-?\s*\d{1,3})\s*:\s*(len\(xs\)|-?\d{1,3})?\s*(?::\s*1?)?\s*\]$/u.exec(
      text,
    );
  if (!m || (m[1] && !m[2].includes('-'))) return;
  return (xs) =>
    xs.slice(
      (m[1] ? xs.length : 0) + Number(m[2].replaceAll(' ', '')),
      !m[3] || m[3] === 'len(xs)' ? undefined : Number(m[3]),
    );
}
function coalesce(source) {
  const s = source.toLowerCase();
  const fn = /^(?:coalesce|ifnull)\s*\(\s*price\s*,\s*(-?\d{1,3}(?:\.0)?)\s*\)$/.exec(s);
  const branch = /^case when price is null then (-?\d{1,3}) else price end$/.exec(s);
  if (/^case when price is not null then price else 0(?:\.0)? end$/.test(s))
    return (price) => price ?? 0;
  if (fn || branch) return (price) => price ?? Number((fn ?? branch)[1]);
  if (s === 'price') return (price) => price;
}
function count(source) {
  if (/^Reflect\s*\.\s*ownKeys\s*\(\s*obj\s*\)\s*\.\s*length$/.test(source))
    return (obj) => Reflect.ownKeys(obj).length;
  const m =
    /^Object\s*\.\s*(keys|values|entries|getOwnPropertyNames)\s*\(\s*obj\s*\)\s*\.\s*length(?:\s*([+-])\s*([0-9]))?$/.exec(
      source,
    );
  if (!m) return;
  return (obj) => Object[m[1]](obj).length + (m[2] ? Number(m[2] + m[3]) : 0);
}

export function assessCode({ task }, text) {
  if (typeof text !== 'string' || text.length > 160) return 'format';
  let source = text.trim().replace(/\s+/g, ' ').replace(/;$/, '').trim();
  source = unwrap(source);
  const parse = { 65: divisibility, 66: slice, 67: coalesce, 68: count }[task];
  const rule = parse(source);
  if (!rule) return 'format';
  return [...vectors[task], ...challenges[task]].every(([input, expected]) =>
    isDeepStrictEqual(rule(input), expected),
  )
    ? 'ok'
    : 'quality';
}
