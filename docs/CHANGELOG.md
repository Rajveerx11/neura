# Changelog

## Unreleased

- [Smart routing](USAGE.md#smart-routing) (`--smart`, `/smart on|off`) suggests a profiled
  ChatGPT subscription model before each interactive Work or YOLO task, and you choose.
  It uses SmartModelRouter rules vendored from commit `d938039`, runs offline and adds no dependency.
- Changing models in a chat that is still empty keeps that chat instead of leaving an empty
  saved session behind. Gateway routes still start a new chat.
- `launcher/neura` runs Neura on Linux and macOS. Link it onto PATH; see [development](DEVELOPMENT.md#setup).
- A failed lookup no longer fails the turn on its own. In Work, a failed command check clears when the exact command passes later in the same request.
- `--prompt --json` writes a [one-line run receipt](USAGE.md#one-shot-json-receipt)
  to stdout. Human-readable output moves to stderr; exit codes stay the same.
- Work can read ordinary project `settings.json`, `models.json`, and
  `keybindings.json` files. Existing write rules still apply. Agent-profile
  copies remain private.

### Offline OpenUI visuals

Neura can add a visual when it makes an explanation clearer. Learn shows it on
teach cards in the existing lesson board. Work and YOLO show a local browser link alongside
the text answer. Visuals cannot run tools or change progress. See
[examples](USAGE.md#automatic-visuals). This change is not in a published release.

## v2.6.0-rc.3 prerelease: Neura agent loop with Work, Learn and YOLO

Current source is development/testing only, with synthetic, non-sensitive data.
`2.6.0-rc.3` was published on 2026-11-23 as a source prerelease, not a stable release.
Latest stable release remains historical Pi `2.5.1`. Mastra was removed on
2026-11-14; release packaging and distribution approval remain unresolved. See [status](STATUS.md) and
[release inventory](releases/README.md).

### 2026-11-25: resume saved chats

- `/resume` opens a picker for saved workspace chats. Use Up or Down and Enter.
  Resuming shows the saved messages. Up and Down at the prompt recall earlier inputs.
- Exiting with Ctrl+C prints the workspace and the `neura --resume UUID` command.

### 2026-11-24: context window in the status bar

- The status bar shows `ctx USED / WINDOW tokens`, for example `ctx 103.3k / 500k tokens`.
  The window comes from the provider's catalog (Codex, OpenRouter, AIRouter), a local
  llama.cpp server, or models.dev for the OpenAI and Anthropic APIs. Unlisted models stay
  unknown. `/status` adds the percentage used.

### 2026-11-24: paste images

- `Alt+V` (or a forwarded `Ctrl+V`) pastes a clipboard image or copied image file as
  `[Image #N]`, sent with the next task. Windows only. Saved history keeps a placeholder.

### 2026-11-24: self-learning vaults for every mode

- Self-learning is on by default. `/selflearn on|off` switches it; `/selflearn` shows
  each mode's vault.
- Learn, Work and YOLO each learn into their own Obsidian vault. Learn keeps its
  academic memory. Work and YOLO save short project lessons with `save_lesson` and
  recall them in later sessions of the same mode and project. Modes never share lessons.

### 2026-11-24: visible tool calls and safer Ctrl+C

- Tool rows now show what each call targets, such as the command and its folder for
  `exec` or the path for file tools. A failed call adds a second row with the exit code
  and last error line. Both are redacted and display-only; the model never sees them.
  This replaces the 2026-11-22 rule that rows hide arguments. ACP tool cards use the same text.
- Ctrl+C must be pressed three times within 2 seconds to cancel work or exit. A single
  press, such as a copy habit, only shows how many presses remain.

### 2026-11-23: status bar, your own shell commands and prereleases

- New launch logo: a three-line pixel "neura" wordmark, colored copper to bone, with the
  version beside it. `--ascii`, `TERM=dumb`, `NO_COLOR` and narrow fallbacks are unchanged.
- Published [v2.6.0-rc.2](releases/v2.6.0-rc.2.md), then [v2.6.0-rc.3](releases/v2.6.0-rc.3.md), as source prereleases.
- Submitting a pasted draft that wraps no longer leaves the prompt box's top border on
  screen. Interactive answers start after a blank row.

- A status bar under the prompt shows user, model, context tokens and branch, then the mode.
- Start a line with `!` to run your own command in the workspace, as you, outside the
  sandbox and approvals. Output joins the conversation. Interactive terminal only.
- While the line starts with `!`, the prompt box turns pink, the prompt reads `shell >`
  and the status row names shell mode.

### 2026-11-22: tool progress, task recovery and release metadata

- Terminal activity names the running tool and shows its outcome without exposing
  arguments or returned data. YOLO `exec` accepts a working directory for each call.
- Failed or blocked actions no longer leave Work or YOLO tasks marked complete.
- Release checks validate the supplied tag against version files and release notes.
  Runtime evidence is still required before publication.
- The [quick start](../README.md#quick-start-from-source) covers Windows setup.
  Commands, provider setup and schedules live in the [usage guide](USAGE.md).

### 2026-11-19: OpenRouter and AIRouter.in connections

- Browse gateway catalogs with `/model openrouter` and `/model airouter`, or
  specify a model ID directly. Each gateway uses its own API key and fixed endpoint.
- Gateway chat history requires the original gateway and model when resumed.
- [T3 setup](T3_CODE.md#accounts-and-models) covers gateway threads and the separate
  Google Antigravity agent for Gemini subscriptions.

### 2026-11-15: durable receipts and restart metadata (#169)

- Saved sessions retain one bounded detector receipt. `/verify status` reloads
  that session's receipt and checks currency against the current candidate.
  `--no-history` sessions are not saved. Receipts stay unverified and record no test runs.
- Work/YOLO retain the original task ID, commit and snapshot hashes across resume
  and continuation. Interrupted or uncertain outcomes require manual inspection
  and `/reconcile`. Effects are never replayed automatically.
  Snapshots over the metadata cap omit hashes, leaving historical review and
  manual verification unavailable after resume.
- Recovery metadata can still be saved after oversized result history fails to save.
  Mode changes wait for pending recovery saves, and POSIX filenames may contain
  literal backslashes. Windows separator restrictions remain enforced.
- Merged as `f331b09` after 24 local suites and required Windows/Linux CI passed
  at `81f72b5`. Checkpoints, undo, crash-lock recovery, budget continuity and
  authenticated full proof remain open. See [status](STATUS.md) and
  [verification](VERIFICATION.md).

### 2026-11-14: proof base is the task-start commit

- `/verify quick` compares the candidate against a full commit id, never the
  moving ref `HEAD`: the session baseline's commit when one exists, else the
  commit `HEAD` resolves to at that moment. A commit made mid-task stays in range.
- Anything that is not a 40 or 64 character hex id is refused before dispatch.
- Receipts gain `baseCommit`, and the approval prompt shows it.
- Still detector-only and never verified. Full verification remains #163.

### 2026-11-14: own agent loop, Mastra removed

- `src/runtime.ts` no longer uses Mastra's `Agent`. Neura runs its own loop on the
  AI SDK provider contract (v4), keeping the serialized tool queue, effect-boundary
  validation, payload-free tool events, step limit, cancellation and usage totals.
- Removed `@mastra/core`. The root lock fell from 156 to 38 packages. Mastra shipped
  EE-licensed code that barred production use and redistribution.
- `check-pi-free.mjs` rejects any `@mastra/*` package or import. `npm run verify:release`
  passes that licence gate; installer and readiness gates remain open.
- Sessions saved by the Mastra runtime still resume. `neura --check` reports
  `framework: "Neura agent loop"`.
- Not verified with a real account. Token streaming is not implemented.

### 2026-11-13: native terminal screenshots

- Replaced the README's generated logo/architecture images and fixture-based
  Learn preview with direct captures of the running Windows terminal CLI.
- Added command-menu, installed-skill picker and `/clear` views with capture
  provenance. No model response or private workspace data appears in them.
  Existing assets remain in the repository.

### 2026-11-13: clear context and installed skills

- `/clear` starts a new chat, keeping saved chats and the selected mode/model.
- `$` browses installed skills; `$NAME TASK` applies selected guidance without
  changing tools, approvals or sandbox policy. Skill content is not saved in
  conversation history. Neura reads no Pi profile and runs no skill scripts automatically.

### 2026-11-13: Markdown answers, activity row and slash-command menu

- Interactive answers render Markdown: headings, emphasis, inline code, links,
  lists, quotes, rules, GFM tables and bordered code blocks. Piped, `--prompt`
  and ACP output stay unrendered.
- An erasable `Thinking… Ns · Ctrl+C to cancel` row replaces the static waiting
  line in ANSI terminals. `TERM=dumb` keeps `[thinking]`.
- Typing `/` opens a live command menu with argument completion. Up/Down select,
  Tab completes, Enter runs, Esc closes. No new dependencies.

### 2026-11-13: new prompt-to-result mark

- Replaced the context-into-action arrow with a prompt chevron and a lowercase n
  whose path jumps a gap to land on a node. The vector, lockups, PNGs and the
  five-line half-block terminal mark are generated from one SVG and checked by
  the existing raster test. Rendering is unchanged: `▀▄█` only, no color, and
  `>_ neura` for `--ascii`, `TERM=dumb` and narrow terminals.

### 2026-11-13: T3 threads opened in YOLO

- Fixed T3 threads with YOLO preselected failing to open. T3 applies the mode
  before it can answer permission requests. Neura now asks for confirmation
  before the next task instead, and runs no task unless you allow YOLO.

### 2026-11-08: active pedagogy and proposition graph (#154)

- Integrated active pedagogy into Learn mode: Socratic guidance, progressive
  scaffolding, challenge exercises, and active practice steps.
- Added curriculum DAG engine: directional topic dependencies, prerequisite
  resolution, cycle detection, and progressive lesson plan generation.
- Implemented proposition graph vault with typed bidirectional wikilinks:
  atomic proposition notes, typed relations (supports, refines, contradicts,
  prerequisite_for), and wikilink graph navigation.
- Hardened proposition and curriculum identity bounds: bounded node counts,
  title constraints, link validation, and isolated file-based proposition storage.

### 2026-11-07: documentation and repository cleanup

- Rebuilt the official README around current Work/Learn behavior, source setup,
  providers and commands, with review/proof limits and data ownership.
- Reconciled current user guides and maintainer references. Updated design and
  release guidance. Marked retained Pi references as
  historical instead of advertising unavailable modes, tools or npm scripts.
- Updated GitHub About/topics and existing release descriptions: the candidate remains
  withheld, published Pi notes keep their original body with a historical notice,
  and no version, tag or package publication is created.
- Removed 16 obsolete exports: old LinkedIn graphics and standalone HTML plans,
  totaling 2,639,392 bytes. Frozen-history links preserve access. Shared runtime
  modules, fixtures, authored plans/drafts, migration reference, private state
  and other worktrees are preserved. Git history is unchanged.

### 2026-11-07: Learn continuity and vault hardening (#153)

- Bound vault topic metadata to 120 characters without shortening accepted lesson
  titles up to 160 characters or weakening vault validation.
- Added synthetic configured-vault and fresh-process save/resume regressions:
  actual-answer events omit raw answers, restored citations stay historical until
  reimport, and delayed operations cannot publish stale state or warnings.
- Completed artifacts/events can remain after cancellation. No autosave or browser
  synchronization was added. #123 remains open.

### 2026-11-06: real-project Work (#152)

- Increased builder turns to 60 model steps. Learn/reviewers keep eight. Step-limit
  stops retain the task baseline for continuation and skip premature review.
- Added Work/reviewer `grep`/`find`, parent-folder creation, a bounded dotfile
  allowlist and root project instructions as ephemeral untrusted user context.
- Let policy-allowed commands run directly inside offline WSL isolation when a
  `.git` directory exists. Protected Git/configuration paths remain read-only.
  new protected paths are cleaned up, incomplete cleanup fails and gitfiles are refused.
- Retained exact approval for other permitted commands and every `.github/` write.
  Added real configured-host sandbox evidence and recorded live same-family Work
  review runs in [Mastra evidence](MASTRA_V1.md#real-project-work-2026-11-06).
- Quieted chat to answer-only output. Startup status and explicit `/status`
  preserve details. Meaningful tool, approval and review output remains visible.

### 2026-11-04 to 2026-11-06: terminal and migration gates

- Integrated approved context-into-action branding and width-aware terminal UX,
  including ASCII/plain/headless fallbacks and reported last-turn usage.
- Added the frozen Pi parity inventory (#150) and exact package-closure gate
  (#151). Local Mastra EE acceptance covers development/testing only and does
  not resolve distribution approval.
- Grouped coupled Mastra/AI SDK dependency proposals. Current root source/imports
  remain Pi-free. Neither retained tests nor the framework change close original
  hardening or full-proof gates.

### Since 2026-10-24: initial Mastra development application

Replaced the active Pi loop/launcher with Mastra Work/Learn, separate provider
transports, explicit subscription authorization, Neura-owned workspace history,
dedicated Learn tools and a source-linked development installer. Added manual
detector-only `/verify`, default read-only Work review and bounded repair. Legacy
profile retirement is a separately authorized receipt-matched reversible operation.
See [dated implementation evidence](MASTRA_V1.md) for exact results and limits.

## 2.6.0-rc.1 (historical Pi candidate; withheld)

The record below predates the Mastra application. It retains original dated
evidence and does not certify current features or release readiness. The draft
has been superseded. Use [current candidate status](releases/v2.6.0-rc.1.md).

Prepared on 2026-10-15. Publication remains gated; latest published release is
`2.5.1`. See [candidate notes](releases/v2.6.0-rc.1.md) for scope, migration,
verification, and rollback. Entries below preserve their original dated evidence;
they do not independently certify this combined release candidate.

- Aligned the release version, package/lock identity, runtime contract, managed
  release manifest, and launch identity for `2.6.0-rc.1`. The compact launch
  status preserves the complete RC version and READY indicator at 30 columns.
  Both npm manifests
  remain private; the Learn runtime retains its independent package version.
  No production claim, live installation, or automatic stable promotion is made.
- Enabled strict Neura prerelease identities in the managed installer while
  retaining stable Pi/Node prerequisite checks. Real staging rejects malformed
  numeric prereleases before mutation; synthetic activation, upgrade, and
  recovery exercise the current candidate identity.

- Advanced coordinated Pi pins, runtime identity and immutable guidance `1.0.3`
  to exact `1.3.0` after the latest-stable gate rejected `1.2.0`. Added real
  resumed-session loadout, restricted-mode denial/reload, explicit-selection and
  YOLO positive controls. Existing startup/cancellation and stock-Pi checks
  remain required. This is source-only: no live installation or release claim.
  Rollback restores coupled pins, locks, contracts, guidance and managed hashes;
  never downgrade a newer global Pi.

- Advanced the coupled Pi runtime, AI, and TUI target to exact `1.2.0` after
  fresh dependency-update CI rejected the stale `1.1.0` target. Updated runtime
  identity and immutable guidance `1.0.2` together. Required compatibility,
  audit, browser, and installer checks remain enforced. This source update does
  not install a live harness or establish production readiness. Rollback restores
  the coupled dependency graph, contracts, guidance manifest, and release hashes;
  it never downgrades the user's global Pi.

- Advanced coordinated Pi runtime, AI, TUI, lockfile and runtime/managed identity
  to exact `1.1.0` after the latest-stable gate rejected `1.0.4`. Reviewed the
  official source and published lifecycle/dependency delta; external resolutions
  and Learn pins remain unchanged. Real session tests cover additive/subtractive
  tool selection, mixed-list rejection, reload, restricted-mode denial, nested
  duration linkage, aborted settlement, and YOLO/stock-Pi controls. Cancellation
  no longer starts automatic quick proof. Process fixtures now pass marker paths
  and exit values as argv data to static child code, retaining all timing/final-write
  fences and adding a script-looking argv regression. No alert suppression,
  physical/tree-exit guarantee, live update, release or production-readiness claim.
  Restore the coupled pins, lock, contract and managed hashes together for rollback;
  never downgrade a newer global Pi to satisfy stale Neura source.
- Coordinated the Pi runtime, AI, and TUI upgrade to exact `1.0.4`, replacing
  the incompatible independent 1.0.0 proposals. Removed the vulnerable
  shrinkwrapped `brace-expansion` graph in favor of the upstream 5.0.12 fix.
  Added all-three-package pin/contract, missing-package, junction, actual loader
  resolution, root AI API, and built-in MCP replacement regressions. The MCP
  wrapper returns before importing upstream code when `NEURA` is absent, so
  identical installed resources no longer replace plain Pi's stock MCP.
  Neura's launcher combines `--no-mcp` with regular TUI mode, preventing native
  startup connections even after overrides, reload, or legacy wrapper failures.
  `codemode` and `tool_search` are YOLO-only; real-session nested deferred calls
  retain deterministic policy hooks. Shared Node-first prerequisite checks fail
  closed and never advise a newer-Pi downgrade. Latest-Pi CI/release/daily
  checks and source ZIP/checksum packaging are prepared; dependency bootstrap,
  WSL provisioning, and cross-component recovery remain unfinished. Plain Pi retains its own
  defaults and the logo-only launch implementation is unchanged. Grouped future
  Pi dependency proposals and made CI/release audits stop on the first failure.
  This is a source-only upgrade: no live harness, credentials, or user settings
  were modified. Rollback restores the coordinated pins, lockfile, contract,
  launcher, and release-manifest hashes together.
- Updated exact Pi runtime, AI, and TUI pins, CI, and runtime contract to
  `0.87.1` without downgrading the installed Pi. Validated the changed
  session/context and footer APIs on the pinned graph. The cockpit now labels
  response activity RESPONDING (independent of Work/YOLO mode), displays
  used/total context tokens and percent, and updates cached session cost at
  message completion within a running response. Only the cockpit and runtime
  contract were synced to the PC; unrelated live drift remains.
- Hardened public-repository CI with explicit Windows 2025 and Ubuntu 24.04
  runners, event-correct whitespace ranges, dependency review, an additive
  aggregate check, CodeQL, and weekly Dependabot coverage for both npm graphs
  and GitHub Actions. Added guarded tag automation that can create only draft
  prereleases after annotated-tag, main-containment, version, status, release-
  note, test, audit, browser, secret, and installer gates; it publishes no npm
  package and produces a deterministic source archive plus SPDX SBOM snapshots
  for both lockfiles and checksums. Documented current GitHub controls without
  treating them as production evidence and retained private package manifests.
  Replaced the unlicensed launch image with the owner-supplied Neura logo,
  recorded its provenance and hash, and added fresh synthetic-data Plan and
  Learn screenshots generated by the real browser verification suites.
- Previously updated Neura's exact Pi runtime, AI, and TUI pins and runtime
  contract to `0.85.1`. Reviewed the published package manifests (no consumer
  install hooks), regenerated the lockfile with scripts disabled, and reran the
  full harness before that historical live installation.
- Added an optional global Herdr usage plugin. It shows compact remaining quota
  tokens for active Claude Code, Codex, Cursor CLI, and subscription-backed Pi
  panes; refreshes on startup and pane activity; caches no credentials; and
  only reads existing current access tokens without refreshing, rotating, or
  writing them.
- Added opt-in automatic Learn-to-Obsidian knowledge capture. Configured local
  vaults receive bounded append-only concept, practice, finding, and structured
  preference events plus safe Markdown projections under a Neura-owned subtree.
  Model-extracted preferences remain candidates until two distinct exact learner
  messages agree, and current instructions always outrank stored preferences. Raw
  answers/transcripts, unrelated vault notes, `.obsidian/`,
  and original learning files remain untouched. `/learn save` keeps its existing
  workspace snapshot semantics. Lock-free exclusive numbered event slots serialize
  concurrent capacity without pathname lock recovery. UNC vault paths are rejected;
  mapped or otherwise network-backed volumes are unsupported because they cannot be
  identified reliably. No runtime dependency was added.
- Added the image-backed centred launch tracked by #53 and #54. A generated,
  isolated Windows Terminal profile renders the bundled local artwork while Pi
  renders a centred wordmark around its real task editor; regular terminals retain a
  logo-only fallback. A direct Start-menu shortcut opens the image profile without
  the unreliable two-window handoff; terminal `neura` stays in place. The profile
  suppresses its update card, and duplicate auto-discovered skill roots are excluded
  so the first viewport stays clean. No runtime dependency or network fetch was added.
- Pinned and hash-verified uv, CPython, Git, and the proof runner's complete runtime
  closure; mounted the WSL proof binaries/wheelhouse read-only with a fresh
  sandbox-local cache; and routed Work/YOLO proof through bubblewrap with no
  host fallback. Hardened automatic Git against repository hooks, filters,
  text conversion, external diff, prompts, and fs monitors.
- Replaced Git filter-capable checkpoint staging/restoration with bounded raw-byte,
  rollback-safe temp snapshots, removed floating and user-local MCP commands from the default
  configuration, and scoped automatic child environments. Missing optional
  integrations now remove only that capability. Addresses #22.
- Kept MCP discovery off Learn, Plan, Work, and Human Away prompt paths. MCP
  servers now connect explicitly through `/mcp connect` in YOLO and reconnect
  on demand only when a connected MCP tool is selected. Closed #49.
- Updated checkout and Node setup actions to their Node 24-native releases using
  immutable commit pins, and refreshed the CI-only uv pin to `0.12.11`.
- Increased the fail-closed approval writer-lock deadline from two to ten seconds
  so valid concurrent writers do not intermittently time out on loaded CI runners.
- Reworked `/health` around explicit required and optional capabilities. Core
  readiness no longer fails because optional MCP, skills, memory, or local Qwen
  are absent. MCP and provider probes now distinguish missing, disabled,
  unhealthy, degraded, and ready states; validate bounded initialization
  responses; support timeout and cancellation; redact structured failures; and
  report Neura version, runtime-contract hash, install identity, and remediation.
- Made Work the default supervised mode, with contained workspace operations,
  WSL2/bubblewrap command execution, explicit approval boundaries, and no host
  fallback for unavailable Work proof. Closed #23.
- Replaced the monolithic verifier with isolated suites, seeded adversarial cases,
  content-bound worktree fingerprints, and full/quick proof receipts. `/ship`
  remains verification only. Closed #27; strict typing remains a separate gate.
- Merged Learn Mode in [PR #44](https://github.com/Rajveerx11/neura/pull/44):
  short practical lessons, flow/ER/sequence diagrams, local PDF/PPTX references,
  page previews and offline English OCR, choice/short/open-ended/SQL practice,
  and explicit save/resume. Browser progress uses a revision-bound terminal
  handoff; resumed sources are unverified until reimported.
- Added a separately locked and reviewed Learn runtime, Node 24.15+ requirement,
  bounded document workers, and controlled `.neura-learning/` storage. First store
  creation requires native Windows. PPTX full layouts/charts require PDF export;
  parser process limits are not OS security isolation.
- Restricted host checkpoints, health, memory, skill scans, and October to YOLO;
  held restored sessions in paused Work until older operations drained. Added
  Learn private-read, storage-race, stale-answer, and existing-mode regressions.
- Hardened approval writer locking, including bounded Windows `EPERM` contention
  retries, without bypassing ownership or automatically repairing crash state.
  PR #44 passed Windows/Linux CI and Greptile review on its final head.
- Reconciled README and current architecture, security, setup, verification,
  dependency, design, support, and release guidance with merged source. Added a
  documentation index; preserved historical releases and local publication edits.
- Current evidence is recorded in [STATUS.md](STATUS.md). Dated live-install and
  dependency results below describe their original verification, not a new sync.

- Prepared repository documentation and GitHub community files for a future
  public release: public-facing README, support and governance policies, code of
  conduct, CODEOWNERS, structured issue forms, portable development guidance,
  package/repository metadata, and an explicit open-source publication
  checklist. Adopted Apache-2.0 with project NOTICE and SPDX package metadata.
  Public defaults now avoid personal skill roots, concrete Composio routes, and
  automatic provider-credential import in the launcher. Added a narrow Gitleaks
  allowlist for two historical SHA-256 manifest false positives; public visibility
  remains blocked on final clean-checkout audit and GitHub repository settings.
- Added a complete-history secret scan to push and pull-request CI using the
  exact Gitleaks `8.30.1` Windows archive and its published SHA-256. Scanner
  output is fully redacted, the checkout includes every ref, and the dependency
  review and local verification command are documented. Positive and negative
  tests prove clean history passes while a tampered scanner archive and a
  committed synthetic token fail.
- Removed the historical plaintext GitHub-token field from the documented local
  Claude configuration while preserving working GitHub CLI keyring access. Added
  a value-free incident record. Owner-confirmed revocation, replacement, and
  absence from known logs or screenshots closed the incident on 2026-09-12.
- Required deliberate confirmation for every interactive transition into YOLO,
  rejected headless activation, and made the post-splash footer and transition
  use the shared danger treatment. Denial preserves the current mode, tools, and
  persisted state.
- Made generated Plan navigation derive from every rendered section with
  continuous numbering. Added table captions and scoped headers, visible focus,
  44-pixel link targets, shared terminal/HTML color tokens, and corrected small-
  text contrast. Exact-pinned Playwright Core and axe-core now verify WCAG AA,
  focus, target size, navigation, and overflow at narrow and desktop widths in
  real Edge; CI retains screenshots for seven days.
- Updated the Pi runtime, development APIs, runtime contract, CI install, and
  live harness from `0.84.1`/`0.84.2` drift to exact `0.84.4` alignment.
  The offline Neura startup smoke test, typecheck, 16-extension harness,
  dependency/signature audits, live drift check, and WSL2 sandbox replay pass.
- Created the GitHub
  [Production readiness milestone](https://github.com/Rajveerx11/neura/milestone/1)
  and expanded roadmap
  [#31](https://github.com/Rajveerx11/neura/issues/31) with prioritized,
  testable acceptance criteria for every audit finding.
- Added `docs/PRODUCTION_READINESS.md` as the durable production-claim gate.
  Updated status, security, development, dependency, release, and README
  documentation to distinguish covered private use from production readiness.
- Added a versioned runtime contract for the required Pi version. The installer
  and `/health` now consume the same contract; an installed-version mismatch
  degrades harness health and reports the exact pinned install command.
- Added positive and negative regression coverage for matching, mismatched, and
  missing runtime contracts, plus contract alignment with the development pin.

## 2026-08-09 - v2.5.1 (private stable release)

- Bound one-use Human Away approval retries to canonical target identity,
  target content/state, exact input, workspace state, `HEAD`, index state, and
  120-second expiry. Legacy approvals fail closed, changed state invalidates a
  grant, and audit corruption remains blocking.
- Added one central redaction module for action summaries, approval text,
  cockpit notices, reviewer dossiers, Gmail summaries, and sandbox output. It
  covers URL queries, sensitive headers and CLI/env fields, provider tokens,
  JWTs, credential-bearing connection strings, and high-entropy values.
- Replaced Gmail's named-mutation policy with an explicit read-only allowlist.
  Every other known or unknown action confirms interactively or blocks
  headless; YOLO retains its documented bypass.
- Added Human Away's WSL2 bubblewrap executor and removed every normal/MCP tool
  from that mode. The boundary clears host environment variables, hides Windows
  drives and WSL home, unshares network, exposes read-only system runtime, and
  makes only the active workspace writable. Workspace links fail closed.
- Added adversarial replay across sandbox mounts/network/environment, linked
  paths, shell and remote-mutation policy, provider tool filtering, secret
  shapes, approval reuse/state changes, and audit failure. Human Away remains
  preview-labelled for field validation.
- Upgraded Pi from `0.83.0` to `0.84.1` after npm audit found vulnerable locked
  `undici` and `brace-expansion` versions. Exact-pinned every runtime package,
  documented source/lifecycle review, and taught the installer to merge pins
  without overwriting unrelated local choices.
- Added a locked development graph, TypeScript `7.0.2` typechecking, dependency
  vulnerability/signature audit, pinned GitHub Actions, Node `24.16.0`, and a
  Windows install/drift smoke test. Local audits report zero known npm
  vulnerabilities.

- Audited and synced the generated live harness through `install.ps1`. All nine
  semantically drifted tracked files matched older repository blobs, while local
  settings, keybindings, and unrelated local-only files were preserved. The
  installer removed retired `autogit.ts`, and `install.ps1 -Check` now passes.
- Extended Plan publication enforcement to TUI, print, JSON, and RPC input.
  Missing artifacts now queue one retry from Pi's continuation-safe `agent_end`
  hook without a UI dependency. Exhausted requests emit a versioned
  `neura-plan-contract` failure entry; waiting and published lifecycle states
  remain exempt, and successful publications emit a matching success entry.
- Restricted Plan-mode Git inspection to exact read-only command options with
  paging, optional locks, lazy fetching, configured filesystem monitors,
  repository hooks, signature display/format, external diff drivers, and
  text-conversion filters disabled. Disabled mailmap reads. Limited Git reads to
  objects, refs, and the index; unstaged diff requires one explicit revision
  range followed by `--`, while worktree status/diff and worktree-aware index
  modes fail closed.
  Added explicit revision/object parsing and negative regression coverage for
  process-launching Git options and config overrides.
- Replaced Plan's per-message publication reset with an explicit request lifecycle.
  Material clarification can wait without an automatic retry; its answer resumes
  the same request. Approval, status, and handoff replies keep published plans
  settled, while requested revisions and separate objectives use deterministic
  `plan_request` transitions. Retry consumption survives session restart, and a
  separate request reusing a slug creates a collision-safe artifact instead of
  overwriting the prior request's plan.
- Disabled direct `web_fetch` in Plan mode because the delegated Ollama executor
  does not expose DNS answers, connection IPs, or redirect hops needed for
  SSRF-safe enforcement. Bounded `web_search` remains available; `web_fetch`
  remains available outside Plan under each mode's existing policy.
- Normalized trailing-dot plan source hostnames and added Plan regression
  coverage for IPv4, IPv6, trailing-dot localhost, DNS aliases, mixed addresses,
  and redirects.
- Matched OpenAI Codex `--yolo` semantics: Neura YOLO now has no application
  approval prompts or tool blocking and relies on native process/user access.
- Kept YOLO scoped to the user's request in its system contract while clearly
  surfacing the no-sandbox, no-approval boundary in the mode transition.
- Bypassed Gmail confirmations in YOLO while preserving non-YOLO mediation.
- Removed automatic stage/commit/push from the turn lifecycle. Installation now
  removes the retired `autogit.ts` extension and drift checks detect stale copies.
- Added positive YOLO bypass tests and negative Plan/Human Away regression tests.

## 2026-08-06 - v2.5.1-rc.1 (private release candidate)

- Routed Plan `read`, `grep`, `find`, and `ls` through one canonical workspace
  containment policy.
- Matched Pi path resolution for `~`, `@`, `file://`, and Unicode-space aliases.
  Existing targets resolve through real paths; missing targets resolve through
  their nearest existing ancestor so junction escapes still fail closed.
- Added positive and negative regression coverage for direct outside paths,
  junction/symlink escapes, missing linked descendants, and aliased outside paths.
- Replaced stale product claims with an explicit implemented/preview/remaining
  matrix, architecture map, development guide, security policy, release process,
  plan index, private license, and machine-readable version.
- Added documentation validation and pinned Windows harness CI for release evidence.
- Made `install.ps1 -Check` ignore line-ending and final-newline-only differences
  while preserving semantic drift detection.
- Removed unrelated ComfyUI dependency artifacts from the Neura repository.
- Kept the release as an RC because proof/autogit ordering, unknown-tool policy,
  approval binding, redaction, Gmail defaults, dependency pins, and OS sandboxing
  remain incomplete.

## 2026-08-04 — v2.5 (visual Plan mode v1)

- Replaced Plan mode's numbered chat-only contract with a six-stage workflow: understand, inspect, research, decide, publish, and wait for approval.
- Added `publish_plan`, the only Plan-mode write capability. It accepts bounded structured data and renders self-contained Forged Tungsten HTML with flow, comparison, and boundary visuals.
- Plan artifacts resolve to the nearest project root's `plans/` folder. Safe slugs, canonical path checks, symlink/junction rejection, collision suffixes, session ownership, and SHA-256 comparison prevent traversal and silent overwrite.
- Rendered plans escape every model-controlled string and ship a restrictive CSP. Raw HTML, scripts, iframes, remote assets, private/local fetch targets, credential-bearing URLs, and non-default ports are not allowed.
- Added bounded `web_search` and `web_fetch` access so current external facts can inform plans; generic writes, source edits, mutating shell, secrets, configuration, git state, and unrelated custom tools remain blocked.
- Added a deterministic one-retry publication contract. A Plan turn that settles without an artifact continues once with an exact `publish_plan` reminder, then reports the missing artifact instead of looping or silently falling back to chat.
- Expanded `verify-harness.mjs` with Plan tool activation, research policy, existing-file preservation, safe revision, external-edit conflict, traversal, symlink, CSP, URL, and HTML-injection tests. YOLO and Human Away behavior remain unchanged.
- Added optional structured future-state previews for visible product work. Plan mode now asks for directional screen, terminal, report, deck, or workflow examples; the renderer presents escaped responsive regions without allowing raw HTML or remote assets.
- A continuity-launch polish experiment was merged during development, then
  superseded before final integration. Released v2.5 behavior keeps the
  logo-only launch with no LAST/NOW/NEXT ledger.

## 2026-08-02 — v2.4.2 (Gmail MCP authentication repair)

- Fixed Gmail MCP HTTP 401 startup failures. The Composio project key was valid in Windows user storage, but `pi-mcp` intentionally removed it before expanding the HTTP `x-api-key` header because `COMPOSIO_API_KEY` was absent from `MY_PI_MCP_ENV_ALLOWLIST`.
- Updated the `neura` launcher to refresh the user-scoped key for terminals opened before setup and add only its variable name to the runtime MCP allowlist. No credential is stored in source or printed.
- Pinned the source configuration to the verified `@spences10/pi-mcp@0.0.58` behavior.
- Added deterministic checks for the Composio header placeholder, runtime allowlisting, and secret-free launcher/config files.

## 2026-08-02 — v2.4.1 (launch hierarchy correction)

- Removed the three-way Human Away duplication across the launch ledger, idle cockpit rail, and footer. Launch now owns mode and workspace context; the footer contracts to model/context until launch clears.
- Removed zero-value `/notices`, the redundant dirty asterisk, and persistent `MCP 0/3 connected` footer noise. Third-party status appears only while work is active.
- Replaced full-width copper editor rails with neutral structural borders.
- Added merge-safe settings exclusions for the skipped `~/.agents` copies of `agent-reach` and `find-skills`, preserving the active `~/.claude` copies and all local model/provider choices.

## 2026-08-02 — v2.4 (terminal cockpit redesign)

- Restored the original six-line NEURA ASCII wordmark at launch, with a five-line fallback below 56 columns. The resume ledger now keeps workspace, dirty state, active safety boundary, last work, next action, and `/notices` discoverable without the old greeting-heavy dashboard.
- Added shared cockpit state for briefing, work, review, proof, recovery, completion, degraded capability, checkpoint, approval, and transcript-copy signals.
- Rebuilt the footer around responsive survival order: mode, model, branch, context, and cost. Human Away is amber and always includes `PREVIEW`; v2.4.1 removes fields already owned by the visible launch ledger.
- Replaced decorative mode rails with a seven-line capability latch. Workspace, reviewer, sensitive-action, and remote boundaries settle in reading order within 360 ms; latest transition wins; `NEURA_REDUCED_MOTION=1` renders the final state only.
- Reframed approvals as Neura action requests: agent, task, intent, exact action, reviewer evidence, policy boundary, safer fallback, and one-use grant scope. Denial is the default focused choice.
- Added `/clip` and Ctrl+Shift+X using Pi's supported clipboard API. Whole-answer copy preserves Markdown; code copy excludes fences; the action rail exposes block count and stable 1.2-second feedback.
- Rethemed assistant Markdown, links, code, tools, diffs, thinking, selections, and editor surfaces with Forged Tungsten semantic tokens. No global Pi package or Windows Terminal settings are patched.
- Reworked health into an aligned capability ledger and routed checkpoints, proof checks, autogit, failures, and recovery through the shared cockpit instead of duplicate success noise.
- Expanded deterministic verification across the ASCII launch, title, five widths, footer collapse, transcript actions, agent-focused approval hierarchy, Human Away Preview labeling, and keybinding ownership.

## 2026-08-02 — v2.3 (Plan, YOLO, and Human Away v1)

- Added `modes.ts`: Shift+Tab cycles Plan → YOLO → Human Away; `/mode` supports direct selection and status. Pi's thinking-level cycle moves to Ctrl+Shift+T through a merge-safe `keybindings.json` install.
- Added mode-specific terminal transitions within Pi's 10-line widget limit and responsive bounds; v2.4 replaces their initial decorative treatment with the final capability latch.
- Plan mode uses a fixed read-only tool set and exact shell allowlist. Chained commands, mutations, protected reads, and unknown tools fail closed.
- YOLO preserves autonomous workspace behavior while sensitive deletes, secret access, force-push, destructive git, protected control edits, and high-impact infrastructure actions still require interactive approval.
- Human Away is an opt-in native-Windows preview. A separate ephemeral Pi Headmaster launches with no session, tools, extensions, skills, prompt templates, or context files. It receives only a sanitized dossier and strict JSON policy.
- Deterministic policy clamps every Headmaster verdict. v1 auto-approval is limited to one generated, untracked file inside the workspace. Secrets, control files, opaque shell, remote mutation, and unaudited custom tools defer; broad destruction is policy-denied.
- Added sanitized SHA-256 hash-chained approval audit, workspace-bound action fingerprints, 120-second one-use retry grants, duplicate suppression, and a three-consecutive/ten-in-fifty denial circuit breaker.
- Added `/approvals` and return-time queue surfacing. Human approval creates an exact retry capability; stale commands are never replayed directly.
- Closed automatic-hook bypasses: Plan skips checkpoint mutation and autogit; Human Away holds autogit shipping and suppresses October transcript export.
- Expanded `verify-harness.mjs` across mode isolation, animation widths, Plan restrictions, YOLO fail-closed approval, Human Away queueing, cross-extension grant consumption, non-reuse, return UI, footer state, and circuit breaking.
- Known boundary remains explicit: native Windows has no OS-enforced workspace sandbox. Human Away stays preview-labelled until that boundary and an adversarial replay suite exist.

## 2026-07-31 — v2.2 (second brain: /preset opus)

- **Root cause of "I trust Claude Code more" was the model, not the harness.** `auth.json`
  held exactly one credential (`openai-codex`) and `models-store.json` cached exactly one
  provider, so Neura was structurally incapable of running anything but gpt-5.5 while
  Claude Code ran Opus 5. The harness was never the weak part.
- **`/preset opus`** — pi 0.82.1 added Claude Opus 5 on the `anthropic` provider plus
  Claude Pro/Max OAuth via `/login`. Neura can now switch brains per task.
  Cost caveat recorded deliberately: pi bills third-party harness usage as Claude
  **extra usage**, per token — it does *not* draw on plan limits. `gpt` stays the default
  because Codex usage is included in the ChatGPT subscription.
- **Preset resolution is prefix-based, not exact.** Catalog IDs carry date suffixes
  (`claude-opus-5-2026xxxx`); `find()` alone would miss them. Exact match first, then the
  newest prefix match from `modelRegistry.getAll()`.
- **`pi.setModel()` rejection no longer escapes the command** — a bad or expired credential
  now reports which model was attempted and which provider to `/login`, instead of an
  unhandled rejection.
- `scripts/verify-harness.mjs` covers preset resolution: dated-ID prefix pick, missing-model
  login hint, and the full preset listing.

## 2026-07-28 — v2.1 (Forged Tungsten + Continuity Spine)

- Replaced Orchid Dusk with Forged Tungsten: tungsten neutrals, one burnt-copper
  brand accent, bone text, and semantic colors reserved for real outcomes.
- Removed the decorative logo gradient and three-column launch dashboard.
- Added a responsive LAST/NOW/NEXT continuity launch backed by local session
  timestamps and current git state. Transcript contents are never parsed.
- Removed calendar, Obsidian task, and weekly-goal launch reads to reduce startup
  work and permanent information noise.
- Kept `/dash` as the existing toggle command while changing its surface to the
  continuity launch.

## 2026-07-28 — v2.0 (agentic engineering console)

- Added a shared harness core for palette, ANSI layout, process checks, and git health.
- Rebuilt the launch UI as a width-aware console: full wordmark and three columns on wide terminals, compact identity and stacked summaries on narrow terminals.
- Added `/health` for runtime, workflow, context, workspace, MCP, and local-model readiness.
- Made the footer responsive and exposed checkpoint/proof-of-work activity only while those operations run.
- Expanded destructive-operation coverage and made sensitive operations fail closed when interactive approval is unavailable.
- Added `install.ps1 -Check` drift/prerequisite diagnostics and `-ForceSettings` for explicit settings replacement.
- Added `scripts/verify-harness.mjs`, a deterministic extension-load, responsive-layout, health, footer, and guardrail test.

## 2026-07-24 — v1.9 (Phase 3D: subagent delegation + skill audit + context7 key)

- **Subagent delegation wired into persona** — one NEURA.md rule: `scout` before unfamiliar code, `oracle` for risky decisions, `reviewer` on the diff after non-trivial implementations; skip for trivial edits. No config needed — pi-subagents ships 8 builtin agents ready to use. Verified headless: agent lists all 8, `delegate` spawn round-trips (returned PONG).
- **Skill audit run** (skill-doctor logic): 30 skills scanned, 7 flagged for Claude-only tool references — build-premium-website, learn-post, linkedin-post-writer, remotion-video-prompt, shorts (AskUserQuestion); plan-day, trigger-dev (`mcp__` tool names). Port case by case only if one misfires in pi.
- **CONTEXT7_API_KEY set** as user env var (reaches the server via MY_PI_MCP_ENV_ALLOWLIST — never in mcp.json). Verified live: context7 resolved `/colinhacks/zod` in a headless Neura session.
- **Supabase and Notion skipped** by user decision — notion now `"disabled": true` in mcp.json like paper/supabase (NOTION_TOKEN unset; an enabled server with no token is a startup failure waiting to happen).
- Telemetry/observability deferred — no pain it solves yet; revisit if check-gate or subagents misbehave in daily use.

- **`neura-memory.ts`** — cross-session memory, Claude Code model: `~/.pi/agent/neura/MEMORY.md`, one bullet per fact, injected into every turn's system prompt; the agent is told the path so it can update its own memory with file tools. `/remember <fact>` saves (dated), `/memory` shows. Verified: fact recalled in a fresh headless session. MEMORY.md gitignored — personal data stays out of the repo.
- **`@spences10/pi-context@0.1.12` installed** (vetted: no network, no child processes, local SQLite only) — oversized tool/MCP output lands in a searchable sidecar instead of being truncated at 50 KiB; pi-mcp integrates with it automatically.
- Supermemory decision recorded: deferred — its MCP server can drop into mcp.json later if deep semantic recall over long history becomes a real need.
- Phase 3 (A+B+C) complete: Neura now verifies its own work, can undo its own edits, and remembers across sessions.

## 2026-07-23 — v1.7 (Phase 3B: /undo checkpoints + error fixes + launch polish)

- **`checkpoint.ts` (Phase 3B)** — silent worktree snapshot before every agent run via git plumbing (throwaway `GIT_INDEX_FILE` + `write-tree`; no stash entries, worktree untouched). `/undo` restores the last snapshot (state before /undo is itself snapshotted, so /undo is reversible); `/undo list` shows the session's snapshots. Plumbing verified end-to-end in a scratch repo, incl. restoring a deleted file. Deliberate limits: `.gitignore`d files excluded (`--force` would drag node_modules into git objects), files created after a snapshot are left in place (never auto-delete untracked work), in-memory only.
- **autogit "not found on PATH" fixed** — npm installs autogit as `.ps1`/`.cmd` shims; Windows `spawn("autogit")` needs `cmd /c`. Also mutes to a single notice per session when autogit genuinely isn't installed (was two red errors every turn).
- **MCP startup warnings silenced** — paper (app rarely running) and supabase (token not set) marked `"disabled": true` in mcp.json; re-enable with `/mcp enable paper` / `/mcp enable supabase` when ready.
- **Packages updated** via `pi update --extensions` (pi-lsp, pi-mcp).
- **Launch polish**: logo gets a vertical violet→rose gradient (truecolor lerp), greeting line shows the date, dashboard headers get a dim hairline rule with `┼` crosses aligned to the column separators.

## 2026-07-22 — v1.6.1 (dashboard redesign + palette v4 "orchid dusk")

- **Palette v4**: jade/mint dropped (third rejected palette: blue, saffron, jade). New "orchid dusk" — violet `#a583d9` accent, rose `#d495b5` secondary, ivory text `#e5e0e6`, plum-gray neutrals. Chosen from 4 candidates rendered live as terminal swatches. Applied across neura.ts, cockpit.ts, and all decorative theme tokens; semantic colors (diff green/red, warning amber, error red) kept.
- **Dashboard layout**: dim `│` separators between columns; every list entry is a bullet (`•` in the column's accent color); calendar events show name only (times dropped, still sorted chronologically, `tmrw` prefix stays); project entries show name only ("Xw ago" dropped); columns 34 → 32 chars (same total width with separators).
- **Junk-filter bug fixed**: filter ran on the truncated name, so `Test-.claude-worktre` (cut before "worktrees" completed) slipped through. Filter now runs on the full name, plus `worktre` and `\.claude` patterns.

## 2026-07-22 — v1.6 (Phase 3A: self-verification via proof-of-work)

- **`check-gate.ts`** — Neura now verifies its own work with Rajveer's own [proof-of-work](https://github.com/Rajveerx11/proof-of-work) (`uvx --from proof-of-work-agent`, zero install, Python 3.11 + uv confirmed on machine).
  - Quick gate: after every agent run that changed the working tree, `proof-of-work check --no-tests --json --base HEAD` runs; on FAIL the block/warn reasons are fed back via `pi.sendUserMessage(..., {deliverAs:"followUp"})` so the agent fixes itself — capped at 1 auto-retry per user prompt.
  - `/ship`: full check (real test re-run, coverage, verdict signed into the hash-chained audit log).
  - **Dirty detection is tree-fingerprint, not tool-name**: sha1 of `git status --porcelain` + `git diff HEAD` compared between `agent_start` and `agent_settled`. First attempt watched `edit`/`write` tool calls and missed the agent appending via `bash` — snapshot compare catches every mutation path.
  - Verified: `--base HEAD` sees **unstaged** worktree changes (caught a planted `sys.exit(0)` fake-pass as BLOCK in the scratch-repo test).
  - Gated `ctx.hasUI`: print mode (`pi -p`) tears down before async handlers finish and never processes follow-ups — gate is interactive-only; late `ctx` uses wrapped so a mid-check session switch can't crash the harness.
- Supermemory evaluated for Phase 3C memory: deferred — service+database is too heavy for the fact-file need, but it ships an MCP server, so it can drop into `mcp.json` later with zero code if deep semantic recall becomes real.

## 2026-07-22 — v1.5.1

- **Hosted plan server removed from mcp.json** — its OAuth serves plan.agent-native.com (hosted visual plans); Rajveer's visual plans are always local HTML files opened in Zen, so the server has no use. Down to 5 servers.

## 2026-07-22 — v1.5 (Phase 2 Part A: MCP bridge)

- **`@spences10/pi-mcp@0.0.53` installed** (source-vetted: no lifecycle scripts, spawn/fetch only for configured servers, restricted child env via `pi-child-env`).
- **`agent/mcp.json`** — 6 servers: gfi-scout, paper (localhost HTTP), plan (hosted, OAuth pending), context7, supabase (`--read-only`), notion. Zero secrets in the file.
- **Token pass-through via allowlist, not `${VAR}`**: pi-mcp does NOT expand `${VAR}` in stdio `env` blocks (only HTTP headers). Instead `MY_PI_MCP_ENV_ALLOWLIST=GITHUB_TOKEN,CONTEXT7_API_KEY,SUPABASE_ACCESS_TOKEN,NOTION_TOKEN` (user env var) passes ambient tokens to servers that read their own env.
- **npx servers wrapped as `cmd /c npx ...`** — pi-mcp spawns without `shell:true`; `.cmd` shims fail on modern Node (EINVAL).
- **`GITHUB_TOKEN` moved to user env var** (from `.claude.json` plaintext — rotation still pending, old copy still in `.claude.json` until rotated).
- Verified headless with eager connect: gfi-scout 4 tools, context7 2 tools (keyless mode), notion 28 tools registered. Supabase/paper/plan pending token / app running / OAuth. Default stays lazy connect — no startup noise.

## 2026-07-21 — v1.4

- **Fixed "(widget truncated)"**: pi caps each widget at 10 lines (`MAX_WIDGET_LINES`); logo+greeting+dashboard in one widget exceeded it. Split into two widgets (`neura-logo`, `neura-dash`), each within budget.
- **Shloka feature removed**: Windows Terminal's cell-grid renderer breaks Devanagari conjuncts (रक्षितः → र क्ष ति) — complex-script shaping is a terminal limitation, unfixable from pi. Verses live on in git history if a GUI surface ever wants them.

## 2026-07-21 — Cockpit v1.2

- **pi/neura split**: all Neura extensions gate on `NEURA` env var; `neura.cmd` sets it. Plain `pi` = stock agent (default theme, no persona/widgets/guardrails); `neura` = full custom. Theme applied session-only via `ctx.ui.setTheme(instance)` — never persisted to settings. Verified: `pi` answers "Pi", `neura` answers "Neura".
- **Shlokas v2**: replaced with ~50 SHORT one-liner verses; compact 2-line display `॥ verse ॥` + `meaning — source`; grapheme-cluster width calc (Intl.Segmenter) fixes ragged Devanagari alignment.
- **Palette v3**: saffron dropped from UI — muted jade `#3d8f7a` accent, mint `#7fc4ae`, slate, warm-neutral darks. Saffron `#e8a34a` reserved exclusively for the shloka.
- **Font**: Windows Terminal defaults set to `Cascadia Code, Nirmala Text` (Devanagari fallback); backup at `settings.json.bak-neura`.

## 2026-07-21 — Cockpit v1.1 (rev 4)

- **Palette**: blue dropped; saffron-gold scheme — accent `#e8a34a`, sand `#f2c98a`, teal `#4db8a8`, warm near-black backgrounds. Theme + all extensions recolored.
- **Footer v2** (`cockpit.ts`): left-aligned tight gaps, saffron model mark `▊`, context meter `▰▰▰▱▱▱▱▱ 41%` with color ramp (>60% amber, >85% red), cost color ramp (>$2 amber, >$10 red).
- **Sanskrit shloka** (`shloka.ts` + `agent/neura/shlokas.json`): ~105 curated verses (Gita, Upanishads, shanti mantras, Chanakya, Panchatantra, Hitopadesha, subhashitas) — one per new session, bottom-right below editor, Devanagari + meaning + source, sequential rotation via `shloka-state.json`, hides on first message.

## 2026-07-21 — Phase 1 + Cockpit v1

**Phase 1 — skills unification**
- pi upgraded 0.79.3 → 0.81.0 (pi-subagents needed newer internals; later auto-bumped to 0.81.1)
- `settings.json`: `"skills": ["~/.claude/skills"]` — all 46 Claude Code skills load in pi natively
- Deleted 17 duplicated skill copies from `~/.pi/agent/skills/`

**Packages (vetted then installed)**
- `@spences10/pi-redact@0.0.14` — redacts tokens/keys/connection strings from tool output
- `@spences10/pi-lsp@0.0.41` — LSP diagnostics into the agent loop
- `pi-subagents@0.35.1` — subagent delegation, chains, parallel, background runs
- Vet result: no install scripts, no telemetry, all exec calls explainable

**Custom extensions**
- `guardrail.ts` — block-and-ask destructive commands + secret-file access
- `ship-report.ts` — end-of-iteration report format injection
- `presets.ts` — `/preset gpt|qwen`, local llama.cpp provider
- `skill-doctor.ts` — `/skill-doctor` flags Claude-only skills
- Fixed latent stale-ctx crash in pre-existing `autogit.ts`

**Cockpit v1 (Neura)**
- `neura.ts` — ASCII logo, time-aware greeting, automatic dashboard (Obsidian todos · session-store projects · week goals), `/dash`, persona injection
- `cockpit.ts` — 4-field footer (model · branch · ctx% · cost), status line on demand
- `neura-dark.json` theme, `NEURA.md` persona (no emojis), `neura.cmd` launcher
- Verified: persona answers as Neura; launcher works

**Deferred**
- Per-tool color badges (READ/WRITE/EDIT/BASH) — pi built-in tool override requires reimplementing `execute`; postponed to v1.1
- MCP bridge (Phase 2 Part A) — waiting on Context7/Supabase/Notion tokens as env vars

**Security notes**
- GitHub token found in plaintext in `.claude.json` — to be moved to env var and rotated in Phase 2
