# Repository instructions

## Active application (Pi removal owner-authorized 2026-10-24; Mastra removal 2026-11-14)

- The active application is `src/cli.ts` with Work and Learn, plus the owner-selected YOLO mode (2026-11-10).
- The agent loop is Neura's own: `src/runtime.ts` calls models through the AI SDK provider contract (v4).
  The owner chose on 2026-11-14 to drop Mastra, whose bundled EE code is not licensed for production use or
  redistribution. Do not reintroduce `@mastra/*`; `scripts/check-pi-free.mjs` fails on it. Documents and
  identifiers that still say "Mastra v1" name the implementation generation, not a dependency.
- The owner explicitly selected full Pi removal. Do not reintroduce Pi packages,
  the Pi TUI, acquired Pi extensions, or implicit reads from the legacy Pi profile.
- The latest-Pi policy below applies only to retained historical Pi source, not
  the new application. Legacy extension/release fixtures do not establish v1 parity.
- Reuse the Neura-owned Learn/policy/sandbox modules; test the active import graph.
- Preserve legacy credentials, memory, approvals, sessions, vaults and other agents'
  worktrees. Retire only receipt-matched managed files, reversibly, after Pi exits.
- Source-linked installation is development-only while dependency licensing and
  distribution approval remain unresolved. Never imply production readiness.
- No release/version bump, commit, push or remote mutation is authorized by migration.

## Source and scope

- Repository checkout is source of truth. `~/.pi/agent/` is a generated live install.
- Read `docs/STATUS.md` before changing policy, modes, proof, autogit, Gmail, or approvals.
- Keep current release status honest. Human Away is preview-only.
- Preserve the launch contract: approved logo (`src/brand.ts`), then
  prompt-adjacent status and the prompt (`src/terminal-ui.ts`, `src/cli.ts`). No
  banner or readiness claim. Keep `--ascii`, `TERM=dumb`, `NO_COLOR` and
  narrow-terminal fallbacks.

## Change rules

- Make scoped changes. Preserve unrelated user work.
- Never store or print credentials, private memory, approval logs, or session data.
- Do not install into the live harness, commit, tag, push, publish, or mutate remote
  systems unless the user explicitly authorizes that action.
- Neura must track the latest stable Pi after every upstream update. Treat lag or
  breakage as a Neura compatibility defect: review upstream changes, adapt Neura,
  update exact pins/contracts/lockfiles/CI together, and validate before claiming
  support. Never downgrade the user's Pi to satisfy a stale Neura pin, bypass
  runtime checks, or use floating dependency ranges. See docs/DEPENDENCIES.md.
- New runtime dependencies require an exact pin, source review, documentation, and tests.
- Security-boundary changes require positive and negative regression tests.

## Task runner

- For Linux development use the Node version in `.nvmrc`. Run `just doctor`
  and check the version before interpreting CI results. Only the portable
  checks apply on Linux. Run the Windows harness in Windows CI.
- Before editing, compare HEAD to the live upstream ref and inspect local changes.
  Never reset an active checkout. Use a separate clone for sandbox commands
  because the sandbox refuses Git worktree pointer files.

- Use the `justfile` recipes instead of hand-written commands. Run `just` to list them.
- Run `just check` before reporting a change as done. It runs the required checks below.
- `just setup` installs both lockfiles as CI does. `just ci` mirrors the portable CI job.
- `install-dev` and `clean` ask for confirmation. Run them only when the user asks.

## Required checks

```sh
node scripts/verify-harness.mjs
node scripts/check-docs.mjs
git diff --check
```

Run `powershell -File .\install.ps1 -Check` when live drift matters. A failing
drift check is not permission to install.

## Key invariants

- Neura-specific extensions gate on `NEURA`; plain Pi stays stock.
- Plan is read-only except for `publish_plan` under `plans/`.
- Filesystem authorization uses canonical junction-aware containment.
- Deterministic policy outranks Headmaster or model output.
- Widgets fit Pi's ten-line cap and supported terminal widths.
- Plans are historical design evidence. Current requirements live in source,
  `README.md`, `docs/STATUS.md`, and `SECURITY.md`.
