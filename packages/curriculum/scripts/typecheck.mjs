import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pkgRoot = resolve(__dirname, '..');
const binName = process.platform === 'win32' ? 'tsc.cmd' : 'tsc';
const desktopTsc = resolve(pkgRoot, '..', '..', 'apps', 'desktop', 'node_modules', '.bin', binName);
const tscBin = existsSync(desktopTsc) ? desktopTsc : binName;

const result = spawnSync(tscBin, ['-p', resolve(pkgRoot, 'tsconfig.json'), '--noEmit'], {
  cwd: pkgRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) {
  console.error(
    `Failed to run TypeScript compiler (${tscBin}): ${result.error.message}\n` +
      `Install desktop devDependencies (npm --prefix apps/desktop install) or install typescript globally.`
  );
  process.exit(1);
}

process.exit(result.status ?? 0);
