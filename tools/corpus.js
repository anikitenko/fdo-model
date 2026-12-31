import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';

const ajv = new Ajv2020({ strict: true, ownProperties: true });
function schema(name) {
  const url = new URL(`../schemas/v1/${name}.schema.json`, import.meta.url);
  const check = ajv.compile(JSON.parse(readFileSync(url, 'utf8')));
  return (data, label) => {
    if (!check(data)) throw new Error(`${label}: ${ajv.errorsText(check.errors)}`);
  };
}
const manifestSchema = schema('manifest');
const recordSchema = schema('record');
const normalize = text => text.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
const digest = text => createHash('sha256').update(text, 'utf8').digest('hex');

export function loadExample() {
  const read = file => readFileSync(new URL(`../datasets/example/${file}`, import.meta.url), 'utf8');
  const manifest = JSON.parse(read('manifest.json'));
  const records = read('records.jsonl').replace(/\r?\n$/, '').split(/\r?\n/).map((line, i) => {
    try { return JSON.parse(line); }
    catch { throw new Error(`Invalid JSON on line ${i + 1}`); }
  });
  if (manifest.purpose !== 'example') throw new Error('Example corpus cannot be promoted');
  return { manifest, records };
}

// Validate a complete assignment together, before projecting any split.
export function validateCorpus({ manifest, records }) {
  manifestSchema(manifest, 'manifest');
  if (!Array.isArray(records) || !records.length) throw new Error('Empty corpus');
  const example = manifest.purpose === 'example';
  const partitions = new Map();
  function bind(kind, value, split) {
    const key = JSON.stringify([kind, value]);
    if (partitions.has(key) && partitions.get(key) !== split) {
      throw new Error(`Cross-split ${kind}`);
    }
    partitions.set(key, split);
  }

  const sources = new Map();
  for (const source of manifest.sources) {
    if (sources.has(source.id)) throw new Error('Duplicate source ID');
    if (digest(source.text) !== source.sha256) throw new Error(`Digest mismatch: ${source.id}`);
    if (example) {
      if (source.origin !== 'synthetic' || source.permission !== 'example-only') {
        throw new Error('Examples must be synthetic and example-only');
      }
    } else if (source.permission === 'example-only' || source.license === 'LicenseRef-ExampleOnly') {
      throw new Error('Example material in curated corpus');
    }
    if (source.split === 'train') {
      if (!example && source.permission !== 'adapt-and-distribute') throw new Error('Training rights missing');
      if (source.status !== 'stable' || source.sdk) throw new Error('Dynamic evidence in training');
    }
    bind('source revision', [normalize(source.locator), normalize(source.version)], source.split);
    bind('source text', normalize(source.text), source.split);
    sources.set(source.id, source);
  }

  const ids = new Set();
  const prompts = new Set();
  const used = new Set();
  const counts = Object.fromEntries(['train', 'validation', 'held-out'].map(s => [s, { domain: 0, general: 0 }]));
  for (const [i, record] of records.entries()) {
    recordSchema(record, `line ${i + 1}`);
    const { id, split, family, lineage, prompt, bucket, quality } = record;
    if (ids.has(id)) throw new Error('Duplicate record ID');
    ids.add(id);
    if (quality.disposition !== (example ? 'example' : 'accepted')) throw new Error(`Ineligible record: ${id}`);
    bind('family', family, split);
    bind('lineage', lineage, split);
    for (const check of record.oracle) {
      if (check.kind === 'fixture') bind('oracle fixture', normalize(check.expected), split);
    }
    let expected = 'user';
    for (const [index, turn] of prompt.entries()) {
      if (index === 0 && turn.role === 'system') continue;
      if (turn.role !== expected) throw new Error(`Invalid role order: ${id}`);
      expected = expected === 'user' ? 'assistant' : 'user';
    }
    if (expected !== 'assistant') throw new Error(`Prompt must end with user: ${id}`);
    const key = JSON.stringify(prompt.filter(t => t.role === 'user').map(t => normalize(t.content)));
    if (prompts.has(key)) throw new Error(`Duplicate user prompt: ${id}`);
    prompts.add(key);
    let sdk = false;
    for (const ref of record.evidence) {
      const source = sources.get(ref.source);
      if (!source || source.version !== ref.version || !source.text.includes(ref.ref)) {
        throw new Error(`Unresolved evidence: ${id}`);
      }
      if (source.split !== split) throw new Error(`Cross-split evidence: ${id}`);
      if (source.sdk) sdk = true;
      used.add(source.id);
    }
    if (record.task === 'sdk' && !sdk) throw new Error(`Missing SDK identity: ${id}`);
    counts[split][bucket]++;
  }
  if (used.size !== sources.size) throw new Error('Unreferenced source');
  const total = counts.train.domain + counts.train.general;
  return {
    version: manifest.version, purpose: manifest.purpose, splitPlan: manifest.splitPlan, counts,
    trainDomainFraction: total ? counts.train.domain / total : null,
    domainTarget: manifest.domainTarget
  };
}
