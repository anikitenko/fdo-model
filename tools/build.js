import { mkdirSync, writeFileSync, readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { canonical, hash, json, root, requireThat, id, supplied, exact } from './lib/common.js';
import { build, lines } from './lib/factory.js';
import { validation, finalPlan } from './lib/panels.js';
import { publicPack } from './lib/knowledge.js';
import { score } from './lib/runner.js';

const base = join(root, '.local');
// npm scripts expose their own version. Standalone withdrawal builds also need the active npm.
const npmVersion = process.env.npm_config_user_agent?.match(/^npm\/(\S+)/)?.[1]
  ?? execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
const runtime = { node: process.versions.node, npm: npmVersion };
console.log('Build toolchain', runtime);
mkdirSync(base, { recursive: true });
const [command = 'build', ...args] = process.argv.slice(2);
requireThat(
  ['build', 'verify', 'withdraw'].includes(command) &&
    (command === 'withdraw' ? args.length : !args.length),
  'Usage: build | verify | withdraw source-id ...',
);

function compile() {
  const out = mkdtempSync(join(base, 'snapshot-'));
  const checksums = {};
  function write(name, content) {
    const bytes = typeof content === 'string' ? content : canonical(content) + '\n';
    writeFileSync(join(out, name), bytes, { flag: 'wx' });
    checksums[name] = hash(readFileSync(join(out, name), 'utf8'));
  }
  const dev = json('evaluations/development/tasks.json');
  const smoke = json('evaluations/development/observations.json').map((test) => {
    const c = dev.find((x) => x.id === test.id);
    const result = score(c, test.observation);
    requireThat(test.expected === result.cause, 'Unexpected fixture result: ' + test.id);
    return result;
  });
  const cases = validation();
  const data = build({ panels: [...cases, ...dev], withdraw: args });
  const { candidates, training, card, review, reverse, split, inventory } = data;
  write(
    'drafts.jsonl',
    lines(candidates.filter((r) => r.disposition !== 'withdrawn' && r.disposition !== 'rejected')),
  );
  write('train.jsonl', lines(training));
  write('card.json', card);
  write('review.json', review);
  write('reverse.json', reverse);
  write('assignment.json', split);
  write('inventory.json', inventory);
  write('validation.jsonl', lines(cases));
  write('final-allocation.json', finalPlan());
  write('development-results.jsonl', lines(smoke));
  const approvals = json('knowledge/approvals.json');
  const packs = approvals.map((entry) => {
    exact(entry, 'id digest fileDigest product asOf withdrawn');
    requireThat(id(entry.id), 'Invalid public pack ID');
    const pack = JSON.parse(
      supplied(join(root, 'knowledge/public'), entry.id + '.json', entry.fileDigest),
    );
    requireThat(pack.id === entry.id, 'Mismatched pack');
    return publicPack(pack, [entry.digest], entry.product, entry.asOf, entry.withdrawn);
  });
  write('public-packs.json', packs);
  const inputs = [
    '.nvmrc',
    '.node-version',
    '.npmrc',
    'package.json',
    'tools/runtime.js',
    'evaluations/freeze.json',
    'tools/build.js',
    'tools/evaluate.js',
    'tools/custody.js',
    'evaluations/README.md',
    'evaluations/PHASE2.md',
    ...['common', 'factory', 'split', 'pilot', 'panels', 'knowledge', 'runner'].map(
      (n) => 'tools/lib/' + n + '.js',
    ),
    'schemas/v2/case.json',
    'schemas/v2/result.json',
    'schemas/v2/inventory.json',
    'package-lock.json',
    'evaluations/ablation.json',
    'evaluations/development/tasks.json',
    'evaluations/development/observations.json',
    'evaluations/validation/panel.txt',
    'datasets/example/manifest.json',
    'datasets/example/records.jsonl',
    'knowledge/fixtures/sdk.json',
    'knowledge/fixtures/pack.json',
    'knowledge/approvals.json',
  ];
  const manifest = {
    schema: 'snapshot/v2',
    runtime,
    inputs: Object.fromEntries(inputs.map((n) => [n, hash(readFileSync(join(root, n), 'utf8'))])),
    files: { ...checksums },
  };
  write('manifest.json', manifest);
  console.log(
    out,
    checksums['manifest.json'],
    card.disposition,
    'eligible',
    training.length,
    'validation',
    cases.length,
    'development',
    smoke.length,
  );
  return checksums;
}
const first = compile();
if (command === 'verify') {
  const second = compile();
  requireThat(canonical(first) === canonical(second), 'Non-reproducible outputs');
  console.log('Identical file hashes:', Object.keys(first).length);
}
