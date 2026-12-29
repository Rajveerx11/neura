// Local evidence for trusted development checkouts only. No live evals or release authority.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Reviewed neura-evals check files at 3f31763. Normalize Git's Windows line endings.
const checks = [
  ['private-path', '35f73312eb62912149e65f8474363ca43ae5e1d636f81b149d5badc5881906ab', 33],
  ['read-failure', '8ff930024ce5aaa04c1923dda80d850c2ffa84dadceef85c19be73c20f210e1c', 9],
  ['json-receipt', '69fc3fe87cf203a3f190bd8a2f56a3c790ba9d7c2e3ca93c6fcc40bd2f4053db', 12],
];
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(PATH|PATHEXT|SystemRoot|WINDIR|ComSpec|TEMP|TMP|TMPDIR|NEURA_GIT_EXECUTABLE)$/i.test(key)));

function revision(cwd, role) {
  const git = (...args) => execFileSync('git', args, {
    cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15_000,
  }).trim();
  if (git('rev-parse', '--show-prefix') || !existsSync(path.join(cwd, 'src/cli.ts')) ||
      git('status', '--porcelain', '--untracked-files=all')) {
    throw new Error(`${role} must be a clean Neura checkout root`);
  }
  // Git status can hide edits to assume-unchanged (lowercase) and skip-worktree (S) files.
  if (git('ls-files', '-v', '-z').split('\0').some(entry => /^[a-zS] /.test(entry))) {
    throw new Error(`${role} contains assume-unchanged or skip-worktree entries`);
  }
  return git('rev-parse', '--verify', 'HEAD');
}

function run() {
  const { EVALS_DIR, EVALS_BASELINE, EVALS_CANDIDATE } = process.env;
  if (!EVALS_DIR || !EVALS_BASELINE || !EVALS_CANDIDATE) throw new Error('Use just evals DIR BASELINE_OR_--paths-only [CANDIDATE]');
  const candidate = realpathSync(EVALS_CANDIDATE);
  const baseline = EVALS_BASELINE === '--paths-only' ? null : realpathSync(EVALS_BASELINE);
  const head = revision(candidate, 'Candidate');
  const base = baseline && revision(baseline, 'Baseline');
  if (base === head) throw new Error('Choose a separate, different baseline revision');
  if (baseline && process.platform !== 'win32') throw new Error('Command checks require Windows and WSL2. Use --paths-only for the portable subset.');

  const selected = baseline ? checks : checks.slice(0, 1);
  const folder = realpathSync(path.join(EVALS_DIR, 'checks'));
  // The path check builds fixtures beside itself. Windows' default temp path is protected.
  const scratch = mkdtempSync(path.join(folder, 'neura-run-'));
  try {
    env.HOME = env.USERPROFILE = scratch;
    for (const [name, hash] of selected) {
      const file = name + '.mjs';
      const source = readFileSync(path.join(folder, file), 'utf8').replaceAll('\r\n', '\n');
      if (createHash('sha256').update(source).digest('hex') !== hash) throw new Error(`${name} differs from the reviewed check`);
      writeFileSync(path.join(scratch, file), source, { flag: 'wx' });
    }

    const results = {};
    for (const [name, , expected] of selected) {
      const tap = name === 'private-path';
      const args = [...(tap ? ['--test-reporter=tap'] : []), name + '.mjs', candidate];
      if (name === 'json-receipt') args.push(baseline);
      const { status, stdout, error } = spawnSync(process.execPath, args, {
        cwd: scratch, env, encoding: 'utf8', windowsHide: true, timeout: 600_000, killSignal: 'SIGKILL',
      });
      // Keep diagnostics and synthetic payloads out of the report. Some scripts skip with exit 0.
      if (error || status !== 0) throw new Error(`${name} failed or timed out`);
      const count = tap ? Number(stdout.match(/^# pass (\d+)$/m)?.[1]) : (stdout.match(/^PASS /gm) ?? []).length;
      if (count !== expected || /^SKIP\b|^# (skipped|cancelled|todo|fail) [1-9]/m.test(stdout)) {
        throw new Error(`${name} skipped or omitted required checks`);
      }
      if (revision(candidate, 'Candidate') !== head || (baseline && revision(baseline, 'Baseline') !== base)) {
        throw new Error('Checkout revision changed during checks');
      }
      results[name] = count;
    }
    return { scope: baseline ? 'offline-regressions' : 'paths-only', candidate: head,
      baseline: base, checksRevision: '3f31763', platform: process.platform, node: process.version, passed: results };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

try {
  console.log(JSON.stringify(run()));
} catch (error) {
  console.error(error.code ? 'External checks unavailable. Verify checkout paths, files and prerequisites.' : error.message);
  process.exitCode = 1;
}
