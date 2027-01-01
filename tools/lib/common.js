import '../runtime.js';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, lstatSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import Ajv from 'ajv/dist/2020.js';

export const root = realpathSync(new URL('../../', import.meta.url));
export const json = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
export const sorted = (xs) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
export function canonical(value) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export const hash = (value) =>
  createHash('sha256')
    .update(typeof value === 'string' ? value : canonical(value))
    .digest('hex');
export function requireThat(ok, reason) {
  if (!ok) throw new Error(reason);
}
export const id = (x) =>
  typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(x) && !Object.hasOwn(Object.prototype, x);
export function exact(obj, fields) {
  requireThat(
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      canonical(Object.keys(obj).sort()) === canonical(fields.split(' ').sort()),
    'Unexpected fields',
  );
}
export function clean(text) {
  requireThat(
    typeof text === 'string' &&
      text.trim() &&
      !/[\u0000-\u0008]|-----BEGIN .*PRIVATE KEY|(?:password|api[_-]?key|secret)\s*[:=]\s*\S+|Bearer\s+\S+|AKIA[A-Z0-9]{16}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\/Users\/|\/home\/|sk-[a-z0-9]{20,}/i.test(
        text,
      ),
    'Empty or sensitive input',
  );
  return text;
}
export function supplied(dir, name, digest) {
  requireThat(/^[a-z0-9-]+\.(txt|json)$/.test(name), 'Invalid source path');
  const path = resolve(dir, name);
  const stat = lstatSync(path);
  requireThat(
    stat.isFile() && stat.size <= 2 ** 20 && realpathSync(path) === realpathSync(dir) + sep + name,
    'Unsafe source',
  );
  const text = readFileSync(path, 'utf8');
  requireThat(!text.includes('\uFFFD') && hash(text) === digest, 'Source digest mismatch');
  return clean(text);
}
export function schema(name) {
  const check = new Ajv({ strict: true, ownProperties: true }).compile(
    json('schemas/v2/' + name + '.json'),
  );
  return (data) => {
    requireThat(check(data), name + ' ' + JSON.stringify(check.errors));
    return data;
  };
}
