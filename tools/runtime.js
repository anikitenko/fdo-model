import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

// Direct Node entry points also run outside npm's devEngines checks.
const pin = readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim();
if (process.versions.node !== pin) {
  throw new Error(
    `fdo-model requires Node.js ${pin}, found ${process.version}. Run nvm install and nvm use.`,
  );
}
export function toolchain() {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  // Query the executable. npm_config_user_agent is caller-controlled.
  const npm = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
  if (pkg.packageManager !== 'npm@' + npm) {
    throw new Error(`Expected ${pkg.packageManager}, found npm@${npm}`);
  }
  if (process.env.npm_execpath) {
    const cli = realpathSync(process.env.npm_execpath);
    const parent = JSON.parse(readFileSync(resolve(dirname(cli), '../package.json'), 'utf8'));
    if (parent.name !== 'npm' || parent.version !== npm)
      throw new Error('Parent npm version differs from PATH');
  }
  return { node: process.versions.node, npm };
}
if (import.meta.main) console.log(toolchain());
