import { readFileSync } from 'node:fs';

// Direct Node entry points also run outside npm's devEngines checks.
const pin = readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim();
if (process.versions.node !== pin) {
  throw new Error(`fdo-model requires Node.js ${pin}, found ${process.version}. Run nvm install and nvm use.`);
}
if (import.meta.main) console.log('Node.js', process.version, process.release.lts);
