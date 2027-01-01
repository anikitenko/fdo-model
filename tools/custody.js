// No stdin, prompt or answer reader. Inspect only an explicitly retained metadata commitment.
import { join } from 'node:path';
import { canonical, json, requireThat, root, supplied } from './lib/common.js';
import { receipt } from './lib/panels.js';

import { frozen } from './lib/snapshot.js';
frozen();
try {
  const retained = json('evaluations/final/retained.json');
  requireThat(
    Array.isArray(retained) && retained.length === 1 && /^[a-f0-9]{64}$/.test(retained[0]),
    'No current independent attestation',
  );
  const digest = retained[0];
  const summary = supplied(join(root, '.local/custody'), digest + '.json', digest);
  console.log(canonical(receipt(JSON.parse(summary))));
} catch {
  console.error(
    'Final panel withheld. An independent, reviewed commitment with complete coverage is required.',
  );
  process.exitCode = 1;
}
