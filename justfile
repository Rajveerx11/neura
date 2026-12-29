# Neura task runner. Run `just` to list recipes.
# Recipes call the repo's own npm scripts and scripts/ so they never drift from CI.
# Nothing here commits, pushes, tags, publishes or installs into the live harness
# unless the recipe name says so and you confirm (see AGENTS.md "Change rules").

set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# Prefer the CI version for these recipes only. Leave other terminals and agents alone.
node_bin := env("NVM_DIR", home_directory() / ".nvm") / "versions/node/v" + trim(read(justfile_directory() / ".nvmrc")) + "/bin"
export PATH := if os_family() == "windows" { env("PATH") } else if path_exists(node_bin / "node") == "true" { node_bin + ":" + env("PATH") } else { env("PATH") }

# PowerShell host: Windows PowerShell on Windows, pwsh elsewhere.
ps := if os_family() == "windows" { "powershell -NoProfile -NonInteractive -File" } else { "pwsh -NoProfile -NonInteractive -File" }

# List all recipes
default:
    @just --list --unsorted

# ── Setup ──────────────────────────────────────────────

# Install both lockfiles exactly as CI does (no install scripts)
setup:
    npm ci --ignore-scripts
    npm ci --prefix agent/neura --ignore-scripts

# Check the Node version against package.json engines (>=24.15.0; CI uses 24.16.0)
doctor:
    node -e "const [a,b]=process.versions.node.split('.').map(Number); const ok=a>24||(a===24&&b>=15); console.log('node', process.version, ok?'ok':'TOO OLD (need >=24.15.0)'); process.exit(ok?0:1)"
    npm --version
    git --version

# ── Run ────────────────────────────────────────────────

# Start Neura (pass CLI flags through, e.g. `just run --ascii`)
run *args:
    node src/cli.ts {{args}}

# Show CLI help
help:
    node src/cli.ts --help

# Source prerequisite check (same as install.ps1 runs first)
cli-check:
    node src/cli.ts --check

# Offline terminal UI preview: `just preview learn --format text` (scenarios: empty work learn error approval help models status)
preview scenario="work" *args:
    node scripts/preview-terminal-ui.mjs --scenario {{scenario}} {{args}}

# ── Checks (AGENTS.md required checks) ─────────────────

# Harness verification: tracked test-file policy
harness:
    node scripts/verify-harness.mjs

# TypeScript typecheck (tsconfig.v1.json)
typecheck:
    npx --no-install tsc -p tsconfig.v1.json

# Fail if Pi or Mastra packages come back
pi-free:
    node scripts/check-pi-free.mjs

# Documentation consistency checks
docs:
    node scripts/check-docs.mjs

# Parity matrix gate (needs full git history for baseline commits)
parity:
    node scripts/check-parity-matrix.mjs

# Whitespace / conflict-marker check on uncommitted changes
diff-check:
    git diff --check

# Agent quality gate: run before saying a change is done
check: harness typecheck pi-free docs diff-check
    @echo "✓ just check passed (portable checks only; external runtime checks were not run)"

# Run pinned external checks against a clean checkout. Use --paths-only instead of a baseline for the portable subset.
evals $EVALS_DIR $EVALS_BASELINE $EVALS_CANDIDATE=".":
    node scripts/run-external-checks.mjs

# Same as CI portable-proof job: clean install, then npm run verify
ci: setup
    npm run verify

# ── Security & dependencies ────────────────────────────

# npm audit (high+) for root and Learn runtime
audit:
    npm run audit:dependencies

# npm registry signature verification for both lockfiles
audit-signatures:
    npm run audit:signatures

# Full git-history secret scan (needs gitleaks; same script CI runs)
secrets:
    {{ps}} scripts/verify-secrets.ps1

# All security checks
security: audit audit-signatures secrets

# Human Away proof sandbox readiness (WSL2 sandbox; Windows-oriented)
proof-runtime:
    node scripts/check-proof-runtime.mjs

# ── Release verification (verify only; never bumps, tags or publishes) ─

# Release policy check, optionally for a tag: `just release-check v2.6.0-rc.3`
release-check tag="":
    node scripts/check-pi-free.mjs --distribution {{ if tag != "" { "--tag " + tag } else { "" } }}

# Print the current version
version:
    @cat VERSION

# ── Install (source-linked development launcher) ──────

# Compare the installed dev launcher with this checkout (read-only)
install-check:
    {{if os_family() == "windows" { ps + " install.ps1 -Check" } else { "node scripts/install-posix.mjs --check" }}}

# Install the development launcher into ~/.local/bin (writes outside the repo)
[confirm("Install the Neura development launcher outside the repo? [y/N]")]
install-dev:
    {{if os_family() == "windows" { ps + " install.ps1 -Development" } else { "node scripts/install-posix.mjs --development" }}}

# ── Housekeeping ───────────────────────────────────────

# Show branch, changes and recent commits
status:
    git status -sb
    git log --oneline -5

# Remove node_modules in root and agent/neura (reinstall with `just setup`)
[confirm("Delete node_modules in root and agent/neura? [y/N]")]
clean:
    node -e "for (const d of ['node_modules','agent/neura/node_modules']) require('fs').rmSync(d,{recursive:true,force:true})"
