// Development only. A single no-replace symlink points to this mutable checkout.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, lstatSync, mkdirSync, realpathSync, statSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const source = path.join(root, 'launcher', 'neura');
const lookup = file => lstatSync(file, { throwIfNoEntry: false });

function selectedLauncher() {
  for (const dir of (process.env.PATH ?? '').split(':')) {
    const file = path.resolve(dir, 'neura');
    try {
      accessSync(file, constants.X_OK);
      if (statSync(file).isFile()) return realpathSync(file);
    } catch { /* PATH search skips missing and inaccessible entries. */ }
  }
}

function main() {
  const mode = process.argv[2];
  if (process.argv.length !== 3 || !['--development', '--check'].includes(mode)) {
    throw new Error('Usage: node scripts/install-posix.mjs --development | --check');
  }
  const install = mode === '--development';
  if (!['linux', 'darwin'].includes(process.platform)) throw new Error('Use install.ps1 on Windows.');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 24 || (major === 24 && minor < 15)) throw new Error('Node.js 24.15 or later is required.');
  if (process.env.NEURA_SOURCE && (!path.isAbsolute(process.env.NEURA_SOURCE) || realpathSync(process.env.NEURA_SOURCE) !== root)) {
    throw new Error('NEURA_SOURCE overrides this checkout. Unset it before continuing.');
  }
  if (!lookup(source)?.isFile() || realpathSync(source) !== source) {
    throw new Error('A regular launcher/neura is required in this checkout.');
  }
  const home = process.env.HOME;
  if (!home || !path.isAbsolute(home) || !lookup(home)?.isDirectory() || realpathSync(home) === '/') {
    throw new Error('HOME must name an existing absolute home directory.');
  }
  const result = spawnSync(source, ['--check'], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', timeout: 30_000 });
  let report;
  try { report = JSON.parse(result.stdout); } catch { /* Reject empty or malformed preflight output. */ }
  if (result.status !== 0 || report?.platform !== process.platform || report.node !== process.version) {
    throw new Error('Source check failed. Check launcher permissions, matching Node on PATH and both locked dependency installs.');
  }

  let dir = realpathSync(home);
  for (const part of ['.local', 'bin']) {
    dir = path.join(dir, part);
    if (install && !lookup(dir)) mkdirSync(dir, { mode: 0o700 });
    if (!lookup(dir)?.isDirectory()) throw new Error('Expected real directories at ~/.local and ~/.local/bin. No links are followed.');
  }

  const destination = path.join(dir, 'neura');
  if (install && !lookup(destination)) symlinkSync(source, destination);
  // Never run the installed target, which might be a different program.
  if (!lookup(destination)?.isSymbolicLink() || realpathSync(destination) !== source) {
    throw new Error('~/.local/bin/neura is missing or differs from this checkout. Existing files are preserved.');
  }
  if (selectedLauncher() !== source) {
    const hint = 'PATH does not select this checkout. Run export PATH="$HOME/.local/bin:$PATH" and check again.';
    if (!install) throw new Error(hint);
    console.warn(hint);
  }
  console.log('~/.local/bin/neura links to this development checkout.');
}

try {
  main();
} catch (error) {
  console.error('neura:', error.code ? `Launcher check failed (${error.code}). Inspect HOME, source and destination links.` : error.message);
  process.exitCode = 1;
}
