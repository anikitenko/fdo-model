import { requireThat, id } from './common.js';

function keyed(text) {
  const entries = new Map();
  for (const line of text.trim().split('\n')) {
    const [key, value, ...extra] = line.split('|');
    requireThat(
      id(key) && value?.trim() && !extra.length && !entries.has(key),
      'Duplicate or invalid pilot key',
    );
    entries.set(key, value);
  }
  return entries;
}

// Each source family is assigned before expanding its independent tasks.
export function parsePilot(inputs) {
  const families = [];
  const answers = keyed(inputs['uncertainty.txt']);
  const decisions = keyed(inputs['decisions.txt']);
  for (const line of inputs['domain.txt'].trim().split('\n')) {
    const data = line.split('|');
    const family = data.shift();
    requireThat(id(family) && data.length === 12 && answers.has(family), 'Bad scenario ' + family);
    requireThat(decisions.has(family), 'Missing design choice');
    families.push({
      family,
      bucket: 'domain',
      parents: ['domain', 'uncertainty', 'decisions'],
      data: [...data, answers.get(family), decisions.get(family)],
    });
    decisions.delete(family);
    answers.delete(family);
  }
  requireThat(!answers.size && !decisions.size, 'Unused decision or uncertainty answer');
  for (const block of inputs['general.txt'].trim().split(/^#/m).filter(Boolean)) {
    const [family, ...rows] = block.trim().split('\n');
    requireThat(
      id(family) && !families.some((f) => f.family === family),
      'Duplicate or invalid general family',
    );
    const data = rows.map((row) => row.split('|'));
    requireThat(
      data.every((r) => r.length === 3),
      'Bad general draft',
    );
    families.push({ family, bucket: 'general', parents: ['general'], data });
  }
  return families;
}
