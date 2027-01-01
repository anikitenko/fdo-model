import { canonical, requireThat as check } from './lib/common.js';
import { production, snapshot } from './lib/snapshot.js';

const [command = 'build', ...ids] = process.argv.slice(2);
check(
  ['withdraw', 'drill'].includes(command)
    ? ids.length
    : ['build', 'verify'].includes(command) && !ids.length,
  'Usage: build | verify | drill source-id ... | withdraw source-id ...',
);

function build(options, withdraw = []) {
  const { out, checksums, card } = snapshot({ ...options, withdraw });
  console.log(
    out,
    checksums['manifest.json'],
    'archive pending',
    card.reviewOnly.pending,
    'withdrawn',
    card.reviewOnly.withdrawn,
    'eligible',
    card.eligible,
  );
  return checksums;
}
const options = production(command === 'drill');
console.log('Build toolchain', options.runtime);
const first = build(options, ids);
if (['verify', 'drill'].includes(command)) {
  const second = build(command === 'drill' ? options : production());
  check(canonical(first) === canonical(second), 'Non-reproducible outputs');
  console.log('Identical file hashes', Object.keys(first).length);
}
