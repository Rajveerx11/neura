# Neura status

## Cross-platform source checkout (2026-12-28)

The [quick start](../README.md#quick-start-from-source) covers Linux, macOS
and Windows. The POSIX development launcher, Learn store and explicit PNG
paste have Linux and macOS paths. Windows retains its PowerShell launcher,
staged Learn store and WSL2 execution. Work on Linux uses native Bubblewrap.
Mac users can inspect, edit and review files. Work command execution and
automatic regression checks are unavailable there. Offline detector proof
remains exclusive to Windows with the pinned WSL2 environment.

Linux checks covered the launcher, session resume, concurrent Learn storage,
offline execution, secret masking, read-only regression mounts, network
isolation, cancellation and timeouts. Clipboard cases used synthetic data.
The CI workflow includes Linux and macOS launcher checks alongside the Windows
harness. Native macOS and Windows results for this change are pending.
These are development changes. Full verification and release gates remain open.

## Smart routing (2026-12-19, source only)

[Smart routing](USAGE.md#smart-routing) layers over Work and YOLO. It is not a
fifth mode and does not change permissions. Before each interactive task it runs
the SmartModelRouter `rules-9` advisor offline, then waits for your choice. Only
an explicit choice switches models, and a switch starts a new chat. Only the core
is vendored in `src/smart/`, from commit `d938039`, with two local analyzer patches
for negated search phrases and live requests alongside supplied material. Its Pi, Codex app-server and
Claude adapters, its CLI and its SQLite feedback history are not.

Evidence, gathered outside the repository: 22 of the router's own tests passed
against the vendored copy. The other two cover the standalone CLI and feedback
history, which were not vendored. Nine adapter checks passed covering profiles,
fail-closed profile files, inclusion answers, routing, abstention, images,
follow-ups, context limits and prompt echo. Typecheck passed. Interactive
end-to-end runs in a real terminal used a local stand-in for the ChatGPT models and
responses endpoints, with throwaway credentials and workspace. They covered
enabling, subset and invalid confirmations, accepting, numbered choice, keep, cancel,
Ctrl+C, clarification, abstention, review and high-risk flags, follow-ups, stale-model
recheck, YOLO, the Learn pause, provider pause, logout, `--no-history`, invalid
profile files and 40-column layout. The log of model requests confirmed each choice.
A live run on the owner's subscription followed on Linux, in disposable workspaces.
The catalog listed nine models with image input and context sizes. Smart offered the
four profiled ones and left five unprofiled IDs out. Live turns covered a routine task
on `gpt-6-luna`, a follow-up that kept that chat, a switch to `gpt-6.3-astra` for a
diagnosis, a file write under Work and `/resume` to the earlier chat. Image carry-over
remains untested because image paste works only on Windows. A local CodeRabbit review
of the branch reported eight minor findings. All were validated and fixed, with
out-of-repository checks for each.

The hosted review found six inline issues and two additional risks involving
unfinished tasks and shared sign-ins. After the fixes, isolated Linux checks
with a simulated subscription verified that continuations kept the original
task ID and Git baseline, including after `/reconcile`. Account changes blocked
requests during setup, selection and transport. Cancellation during session
creation stopped submission. Checks also covered dependent and independent
tasks, the 32,000-character limit with clarification, profile files including
a named pipe with no writer, and launchers reached through linked directories.

## Task failure reporting (2026-12-10)

A failed lookup no longer makes an otherwise successful turn exit 1. In Work, a
failed command check clears only when the exact command exits 0 later in the same
request, including during review repairs. A denied action or an incomplete
command still leaves the task unfinished. Failed writes do too.

## One-shot JSON receipt (2026-12-09)

The source CLI supports [`--prompt --json`](USAGE.md#one-shot-json-receipt).
It reports how a request ended without changing the exit code or granting approval.

## Work project config (2026-12-09)

Work no longer blocks ordinary project config based on the profile filename
alone. An out-of-repository check verified read hashes, private-path and
junction denials, and content redaction. No in-repository runtime test was added.

## Automatic visuals (source checkout)

Neura can create offline OpenUI visuals in Learn, Work and YOLO. Learn embeds
one in the lesson board. Work and YOLO produce a temporary file when the model
chooses to publish a visual. Rendering cannot invoke tools or grant approvals.
See [examples](USAGE.md#automatic-visuals) and [dependency review](DEPENDENCIES.md#active-graphs-2026-11-15).

## Self-learning vaults (2026-11-24)

Self-learning is on by default. `/selflearn` shows each mode's vault, and
`/selflearn on|off` switches it for every mode. Each mode learns only into its own
Obsidian vault and recalls only from it:

| Mode | Config | What it keeps |
| --- | --- | --- |
| Learn | `~/.neura/learn-vault.json` | Academic memory: concepts, mistakes, preferences (see [Learn Mode](LEARN_MODE.md)) |
| Work | `~/.neura/work-vault.json` | Project lessons under `Neura/Lessons/<project>/` |
| YOLO | `~/.neura/yolo-vault.json` | Project lessons under `Neura/Lessons/<project>/`, never shared with Work |

`NEURA_LEARN_VAULT`, `NEURA_WORK_VAULT` and `NEURA_YOLO_VAULT` override the files.
Work and YOLO offer the model a `save_lesson` tool and recall the newest eight
lessons for the current project. Lessons are notes you can edit; deleting a note
retires it. A mode without a vault does not learn. Regression memory below is separate
and unaffected by `/selflearn`. Evidence: out-of-repository checks with temporary
vaults; no live model turn has saved a lesson yet.

## Work regression memory

Work records a candidate when a named, top-level Node test fails an assertion
in its read-only WSL sandbox. A user correction or review finding prompts the
agent to reproduce the failure. The same suite must pass with the same set of
test names after the selected source changes. The other files in the workspace
snapshot must match. Skips, setup errors and interrupted runs cannot promote
a lesson. Projects with other test frameworks still use ordinary Work checks.

Verified lessons live under the workspace’s private sessions directory. Work
recalls them when a task names the source or the agent reads it, and reruns
matching suites after an edit. A new assertion failure suspends the lesson.
An unfinished task keeps the identities of its failed checks across restarts.
Each needs a passing rerun of the same suite and named cases before completion.
This evidence covers the focused test only. It cannot approve a tool or change
the result of `/verify`. Learn, YOLO and `--no-history` do not load the store.
When Work trims old turns, it keeps up to eight short, redacted excerpts in that
session. Tool outputs and reasoning are excluded from excerpts.

Test policy, 2026-11-17: repository test sources, fixtures and test-only runners
were removed at the owner request. CI checks repository policy, source types,
dependencies and documentation. Runtime regression tests are unavailable.
Private live evals and account-free checks live in a separate repository; see
[private runtime evals](VERIFICATION.md#private-runtime-evals).
Earlier test evidence below belongs to its recorded revision. See [verification](VERIFICATION.md).

Current setup and use: [quick start](../README.md), [usage](USAGE.md) and
[documentation index](README.md). Neura's own agent loop runs Work, Learn and
YOLO. The [release inventory](releases/README.md) separates unreleased source,
the `2.6.0-rc.3` source prerelease and published Pi `2.5.1`.
See the [changelog](CHANGELOG.md) for recent changes.

Obsolete standalone HTML plans and old LinkedIn graphics have been removed from
the checkout, with frozen-history links in [plans](../plans/README.md) and
[asset history](../assets/linkedin/README.md). Shared modules, required fixtures,
authored plans/drafts, the migration reference and legacy recovery evidence remain.
No Git history, private state or other worktree is a cleanup target.

## Own agent loop, Mastra removed (2026-11-14)

The owner chose to drop Mastra. Its `Agent` statically imported Enterprise Edition code whose
licence permits development and testing only, and bars production use and redistribution without
a written agreement and licence key. `src/runtime.ts` is now Neura's own loop over the AI SDK
provider contract (specification v4): one `doGenerate` request per step, the same serialized tool
queue, schema validation at the effect boundary, payload-free tool events, step limit, cancellation
and usage totals. `@mastra/core` is gone from the manifest and lock, which fell from 156 to 38
root packages. `scripts/check-pi-free.mjs` now fails on any `@mastra/*` package or import, and
`npm run verify:release` passes that licence gate. Sessions saved by the Mastra runtime still
resume. Text arrives per model step, as before; token streaming is not implemented.
Evidence is synthetic: the full harness and typecheck. No real-account request was made with
the new loop, so live subscription behaviour, including replay of provider reasoning items, is
unverified. Installer, release rehearsal and production gates are unchanged and still open.
Older sections below that describe Mastra record the state at their own dates.

## Task identity and restart metadata (2026-11-15, merged #169)

Work/YOLO turns now save a versioned task ID, workspace identity, original Git HEAD,
original snapshot hashes and a progress stage in the existing Neura session file.
Intent saves before model/tool execution. Result history and progress use the same
atomic replacement and CLI writer lease. Step-limit continuation and explicit
session resume retain that task's original base, including pre-existing dirty hashes.
No objective copy, approval grants, mode privileges, budgets or verification
authority are restored. `completed` means the turn/workflow ended. It is not proof
of task acceptance. A blocked workflow remains `unfinished`.

Running/uncertain outcomes and old nonempty chats without task metadata require
manual inspection, then `/reconcile` to acknowledge inspection before another turn.
The command replays nothing and cannot clear a crash lock. `/new` preserves the old
chat and starts separately. Legacy history remains readable, but its original base is
unknown. Metadata has a 256-KiB cap within the existing 1-MiB session limit. Oversized
snapshots retain their original HEAD but omit hashes. For those snapshots, historical
review and manual verification remain unavailable. Nothing is persisted with `--no-history`.
The existing reviewer diffs current HEAD, so review is unavailable if HEAD moved
from the task base. No review is claimed for committed task changes.

Each saved session can retain one bounded detector receipt. `/verify status`
reloads it and recalculates currency against the current candidate. Stored metadata
never becomes trusted proof. Receipts retain `verified:false` and `testsRun:false`.
See [verification](VERIFICATION.md) for storage and evidence limits.

Reconciliation can publish recovery metadata after oversized result history fails
to save, while preserving the save-failure status. Mode changes drain pending saves
before changing task state. POSIX snapshots accept literal backslashes in filenames.
Windows keeps its separator restrictions. Before merge, all 24 local verification
suites and required Windows/Linux CI passed at `81f72b5`. CodeRabbit's hosted
re-review was rate-limited. OCR, local CodeRabbit and independent review were recorded
separately. These checks do not establish production readiness.

This is a partial slice of [#28](https://github.com/Rajveerx11/neura/issues/28) and
[#121](https://github.com/Rajveerx11/neura/issues/121), not closure. Full structured
task contracts, durable checkpoints/index bytes, undo, retention/garbage collection,
budget continuity, authenticated tamper evidence and external-action reconciliation
remain open. Crash locks still fail closed and require separate manual recovery.
No automatic effect replay or exactly-once claim is made. Session history keeps its
existing bounded transcript behavior. Recovery hashes contain no file bytes and
are unsigned local metadata, never trusted evidence or approval storage for
[#33](https://github.com/Rajveerx11/neura/issues/33).

## Terminal follow-up (2026-11-13)

`/clear` now starts a new chat without deleting saved conversations. `$` browses
installed skills. `$NAME TASK` loads selected `SKILL.md` guidance from explicit
Neura/shared skill roots. Skill text stays below system authority and outside
saved history. Neura imports no Pi profile and runs no skill scripts automatically.
Skills grant no extra permissions.
See [terminal behavior](TERMINAL_UX.md) and [skill roots and limits](SKILLS.md).
This does not implement the historical skill registry or establish release parity.
The README now uses direct native Windows terminal captures for the command
menu, installed-skill picker and `/clear`. [Capture provenance](../assets/screenshots/README.md#native-terminal-captures)
records the empty workspace, offline model label and absence of model requests.
Generated illustrations and the fixture-based Learn preview are no longer
embedded in the README. Existing source assets remain in the repository.

## Active source: Mastra v1 development migration (2026-10-24)

The owner authorized Pi-free implementation with a usable core and Learn first.
The active entry point is `src/cli.ts`, not the retained Pi extensions. Work,
Learn and explicitly entered YOLO are the only exposed modes. Root dependencies, launcher and v1 verification
are being migrated together. Legacy provider/profile data is not imported.

**Development/testing only. Not a release, full feature parity or production-ready.**
Mastra was removed on 2026-11-14 (see above). Release packaging and distribution approval remain unresolved;
the installer, release rehearsal and production gates stay open. `2.6.0-rc.3` is a source
prerelease, published 2026-11-23. Latest stable remains `2.5.1`.

Current implementation, exact test evidence and operational limitations are in
[Mastra v1](MASTRA_V1.md), [dependency review](MASTRA_V1_DEPENDENCIES.md), and
[subscription authentication](CODEX_AUTH.md). Subscription login/refresh/transport
have synthetic tests; no real-account login or provider entitlement is claimed.
The original Pi audit below is historical baseline evidence, not current Mastra
verification or permission to install/downgrade Pi. Original hardening issues stay
open; a framework change does not close them. Human Away is unavailable in v1.
Baseline coverage and owners are tracked in the [parity matrix](PARITY_MATRIX.md) (#114); it is not a parity or readiness claim.
On 2026-11-05 the owner accepted Mastra EE terms for local development/testing only. The [M1 closure review](MASTRA_V1_DEPENDENCIES.md#m1-package-closure-review-2026-11-05) (#115) now gates pins, install scripts and licenses.

## Local T3 Code development integration (2026-11-08)

The source-linked [T3 Code adapter](T3_CODE.md) exposes ACP v1 through
`src/acp.ts`, sharing the active CLI's Work/Learn state, policy, approvals,
review workflow and offline sandbox. Registration uses T3's serialized local
provider-instance API, not a Pi alias or a public registry distribution.
Synthetic native-Windows tests cover isolated provider discovery, private-home
containment, multi-turn state, complete approval payloads, distinct batched tool
cards, cancellation and disconnected pipes. `register-t3.mjs --probe` verifies
T3's actual test-session creation without model inference or native history.
External MCP, native ACP resume/fork and full T3 feature parity are not claimed.
T3 local ACP commands still show the generic ACP icon. Official Neura logo
display is blocked by T3's current icon settings and CDN allowlist, as documented
under [provider discovery and branding](T3_CODE.md#provider-discovery-and-official-logo).
A thread opened with YOLO already selected now opens in Work and asks for
confirmation before its first task (2026-11-13); see [T3 YOLO behavior](T3_CODE.md#supported-behavior-and-limits).
This does not change the existing development-only licensing/release gates.

## YOLO mode (2026-11-10)

`src/yolo.ts` adds an owner-selected mode equivalent to OpenAI Codex `--yolo`:
no sandbox, no approvals, network on and the user's full account access. Entry is
`--yolo`, or `/mode yolo` with fresh confirmation; ACP uses
`session/request_permission`. Work stays the default and the mode is never saved.
Secrets are readable, and anything the agent reads may reach the model provider and saved session history. Use it only on repositories you trust. Undo, checkpoints, MCP, memory
and `/health` are not part of it. This does not change the development-only licensing/release gates.

## Active pedagogy and proposition graph (2026-11-08)

Learn mode now incorporates active pedagogy with Socratic guidance, progressive
scaffolding, challenge exercises and active practice steps. A curriculum DAG
engine models directional topic dependencies, prerequisite resolution and
topological progression. The proposition vault provides atomic concept notes
with typed relations (`requires`, `supports`, `example-of`, `contradicts`,
`supersedes`), cycle-safe correction handling and bounded proposition storage.
The active harness has 23 suites, including ACP and YOLO. The 2026-11-08 native Windows
verification of `efdbde3` passed all 22 suites and the documentation gate; required
CI also passed after a transient scanner-download retry. This is historical
verification of that committed baseline, not a test result for this
documentation/image refresh, live-account acceptance or production clearance.
See the current [architecture](ARCHITECTURE.md) and [Learn visual tour](LEARN_MODE.md#visual-tour).

## Learn hardening (2026-11-07)

The active Learn service now bounds vault topic metadata without shortening lesson
titles or changing vault validation. Synthetic Windows regressions cover title
bounds, configured-vault concept/practice events without raw answers, fresh-process
explicit save/resume, historical citations until reimport, and delayed board/vault
operations across session changes, mode changes and cancellation. Stale vault
failures no longer emit warnings into a later session. Completed artifacts/events
may remain; no autosave or browser synchronization was added. See
[Learn acceptance](MASTRA_V1.md#learn-acceptance). #123 remains open.

## Earlier maintenance checkpoint (2026-10-27)

The owner reported a completed subscription sign-in followed by HTTP 400 on the
first model request. The adapter now classifies recognized backend rejections
without exposing raw responses or credentials. The server-side cause and usable
subscription access remain unverified. [#118](https://github.com/Rajveerx11/neura/issues/118)
stays open. The owner's next retry reported the selected model as unavailable.
The CLI now opens a numbered subscription picker with bare `/model` and discovers
a provider-advertised default instead of assuming `gpt-5.5`. Tool-call starts and
outcomes are visible without raw payloads. Real account catalog/inference access
still needs manual verification. See [model selection](CODEX_AUTH.md#subscription-model-discovery-and-selection)
and [safe diagnostics](CODEX_AUTH.md#safe-rejection-diagnostics).

A later owner retry selected a catalog model but failed with
`Codex subscription requires an event stream`. The transport now accepts bounded,
explicitly completed JSON responses as well as SSE. Synthetic real-CLI text/tool
regressions reproduce the old rejection and exercise the repair. Incomplete or
malformed responses still fail, with no provider substitution or task replay.
The actual backend response was not inspected. Live inference remains unverified
and subject to the credential DACL gate in [subscription authentication](CODEX_AUTH.md).

The owner's next retry still reported `unsupported response format`. After reading
OpenAI's official authentication/streaming docs and inspecting its Codex transport,
Neura removed the extra MIME-only rejection for successful Responses SSE. Generic
or missing MIME must still decode to a completed snapshot; HTML and partial streams
fail. Failures now include bounded HTTP/MIME facts without raw bodies or headers.
Buffered SSE has a five-minute idle limit with cancellation. See the
[official transport evidence](CODEX_AUTH.md#official-openai-transport-contract-and-mime-handling).
These source and synthetic checks do not establish live subscription access.

The owner subsequently reported working responses. This is manual acceptance of
the repaired path, not an independent entitlement/refresh/restart audit. The
terminal now has a waiting status and optional provider reasoning summaries.
OpenAI's hidden reasoning and encrypted metadata remain unavailable. See
[reasoning visibility](CODEX_AUTH.md#provider-reasoning-summaries).

The first verification slice adds manual `/verify quick|full|status` in Work.
Its detector receipts bind to candidate fingerprints and stay in session memory. It reuses PoW and the existing
isolated runner, not a new verification engine. Every receipt retains
`verified:false`. PoW 0.2.0 still blocks full trusted evidence. Durable receipts,
original-task-base binding, ignored-file coverage and delivery enforcement remain
open under #163/#28. A read-only local readiness probe reported that trusted WSL
proof paths are not configured. No proof tooling was installed or run on the host.
The offline PoW execution path remains unverified on this machine. Synthetic
bridge checks are not real-artifact acceptance. See the [manual verification guide](USAGE.md#manual-verification).

Work now runs an engineering review workflow by default (`/workflow on|off`).
After a Work turn changes the Git workspace, path-based risk routing skips
docs-only changes; otherwise one fresh reviewer with code-enforced read-only
tools reviews the candidate diff. Receipts bind to the candidate fingerprint and
go `stale` on any later edit. The controller, not the model, marks must-fix
findings (blocker, or major with non-low confidence). The builder fixes them
automatically for up to 3 review rounds. Every run ends `READY FOR YOUR APPROVAL`,
`BLOCKED` or `Review skipped`, and never commits, pushes or merges. The reviewer
defaults to the builder model and is labelled same-family. Set a different
provider with `--reviewer-provider/--reviewer-model` or `/reviewer` for
cross-family independence. Receipts are session-local. Tests use fake and
mock-model reviewers. Live same-family reviewer runs are recorded in
[Mastra v1](MASTRA_V1.md#real-project-work-2026-11-06).

Cleanup distinguishes obsolete implementation work from unmet requirements.
The stock-Pi three-configuration benchmark (#61) and the retired Pi cockpit/widget
render optimization (#60) no longer describe the active readline application.
Those implementation-specific tasks are closed as not planned, not completed.
Terminal replacement work remains #124. Active-runtime evaluation remains #30.
Keep original hardening and migration blockers open, including installation and
recovery work. Historical source, plans and verification records are retained
deliberately. Unreachable by the active app does not mean safe to delete. No private profiles,
credentials, history, vaults, user drafts or other worktrees are cleanup targets.

## Real-project Work (2026-11-06)

Owner-approved plan: [plans/neura-real-project-work](../plans/neura-real-project-work/plan.mdx).
This is Milestone 1. Work builder turns now get 60 model steps; Learn and reviewer
turns keep 8. A turn that runs out stops honestly: it prints no raw tool output,
skips review and keeps its starting baseline, so `continue` reviews the whole task.
Work and the reviewer gain `grep` and `find`. `write` creates missing folders.
A small dotfile allowlist is writable, including `.env.example`, which is no longer
treated as secret. `.env`, `.npmrc`, `.git`, `.husky` and `.vscode` stay denied.
Every `.github/` write needs typed approval and must fit in the prompt. Root `AGENTS.md` and
`CLAUDE.md` load as bounded, untrusted user context, never system instructions or
saved history. They cannot widen policy. A tool's own
refusal now reaches the model instead of a generic failure.

**Security fix:** a sandboxed `npm test` could plant `.git/hooks/pre-commit`, which
host Git would run outside the sandbox. Commands that policy routes `allow` now run
without a prompt when `.git` exists, and they run model-written code, so the sandbox
holds the boundary. `.git`, `.github`, `.husky` and `.vscode` are read-only at any
depth. Any such path a command creates is removed afterward and the command reports
failure. Cleanup does not depend on the discovery scan limit. If any subtree cannot
be checked or cleaned, execution reports failure and requires manual inspection
before running host tools. Secret-named files are empty or unreadable, including inside host-run and
dependency folders. Regular files with multiple hardlinks are refused before
execution. Symlinks are allowed only inside `node_modules` and `.venv`, except
host-run paths, which must not be links. Cleanup traverses newly created secret
folders, while preserving directories that were masked before the command. Chained and unclassified commands
still ask. Common dependency installs are refused at once with the exact manual
command. Commands refuse `.git` files at any depth: linked worktrees and separate
Git directories need an external manual terminal until their targets can be protected.

Commands can still read Git-ignored files without a secret name. Project code a
command changes still runs when you run it on the host, so review the diff.

Limits remain: no context compaction, no local Git commit from Neura, and any path
component named `memory`, `sessions`, `private` or `secrets` stays unreadable, which
can block real projects with such folders. See the evidence line in
[Mastra v1](MASTRA_V1.md#real-project-work-2026-11-06).

CI also runs Work-tool, reviewer and workflow regressions in the required Linux
`portable-proof` job. The Windows harness remains required. Release licensing
checks and configured-host acceptance remain separate gates.

## Branding and dependency grouping (2026-11-04)

The owner-approved pixel wordmark (2026-11-23) replaces the prompt-to-result mark (2026-11-13).
`src/brand.ts` holds a static three-line half-block rendering, colored copper to bone at launch. Startup loads no
image, font or new dependency. `--ascii`, `TERM=dumb` and terminals too narrow
for the mark print `>_ neura`. Interactive launch prints only the logo, then
status and the prompt; headless, `--help` and `--check` print no artwork. Assets and guide are in
[assets/brand](../assets/brand/README.txt); the historical owner artwork is kept.
Synthetic CLI tests cover widths 1–160, ASCII, dumb-terminal and narrow launch with
zero model requests. Trademark clearance and redistribution terms for the new
artwork are not yet documented, so this is not a release clearance.

Dependabot now groups `@mastra/*` with `@ai-sdk/*` (`model-stack`). The
unused Pi group was removed because the active root graph is Pi-free.

## Terminal UI integration (2026-11-04)

The terminal redesign built in a Cloudroom worktree on 2026-11-02 is now on
`main`. It was restored from the safety snapshot taken before that worktree was
removed. `src/terminal-ui.ts` holds pure, width-aware presentation. It covers
prompt-adjacent status, `/status`, Mastra-reported last-turn token usage, grouped
help, explicit approval and cancellation states, and copper color that
`NO_COLOR`/`TERM=dumb` disable. Context capacity stays unknown, so no percentage
is shown. Workspaces without a Git baseline get a once-per-session
`Review unavailable` notice only after a turn that may have changed files.
Details and limits are in
[terminal UX](TERMINAL_UX.md). Synthetic tests only: no new real-account or
live-provider evidence is claimed.

A follow-up quieted the chat transcript. Status prints once at launch and chat
turns print only the answer: model, message count and tokens live in `/status`.
The waiting line is erased when
output starts. Each tool call takes one line, and only failed, blocked or
cancelled outcomes add another. `[answer]` appears only after a reasoning
summary. A chat turn that changed nothing prints no review line, and bare
`exit`/`quit` close Neura.

## Historical Pi candidate baseline

> Everything below records the retained Pi-era checkpoint, including its release
> language, UI, repository settings and verification evidence. It does not describe
> active Mastra capabilities, current settings verification or release clearance.

Last documentation audit: 2026-10-20

Current candidate: [`2.6.0-rc.3`](releases/v2.6.0-rc.3.md), a published prerelease. Latest
stable release remains `2.5.1` until a candidate passes release gates.
The candidate includes Work, modular verification, Learn Mode, the command
launcher, shared capability/policy/process contracts, exact Pi `1.3.0`
compatibility, reproducible opt-in guidance, and Plan confidentiality hardening.
No current live-install match is claimed. Node: `24.15+` (CI `24.16.0`).

Standing requirement (2026-10-06): Neura must work with the latest stable Pi after
every upstream update. npm's latest stable Pi was checked as `1.3.0` on 2026-10-19;
fresh dependency-PR CI rejected the older `1.2.0` target. This coordinated source
candidate advances the exact pins, runtime identity, and immutable guidance
`1.0.3` with matching compatibility metadata. Existing real-loader/session and
Plan confidentiality regressions remain required. Historical review/CI does not certify an integrated candidate;
independent review and required new-head CI must be evaluated separately.
Version agreement alone is not full compatibility or a live-install guarantee;
the owner's device/live state was not inspected. Update Neura and its exact pins
rather than downgrade Pi or bypass runtime checks. Follow the
[Pi compatibility policy](DEPENDENCIES.md#pi-compatibility-policy) and
[installer readiness](INSTALLER_READINESS.md).

Live installation: a local sync was performed on 2026-09-15, then rolled back
for touched live files at the owner's request so repository changes remain
source-only. No current live-match claim is made. Older working checkouts and
live installations can differ.

### Release decision

Release channel: experimental

**Public-release candidate. Neura is not production-ready.**

This public repository includes Apache-2.0, community policies, private npm
package metadata, pinned CI, CodeQL, dependency updates, and guarded draft-
prerelease automation. Publication of source does not imply production
readiness. Historical `v2.5.1` release
remains usable for its documented personal, single-user scope.
Production-readiness audit still has blockers in unattended execution and
installation reproducibility. Executable dependency trust improvements merged
under #22 do not close the remaining release and production gates. Human Away
remains preview-only.

The canonical hardening backlog is
[GitHub issue #31](https://github.com/Rajveerx11/neura/issues/31). Detailed
release gates and issue ownership live in
[PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).

### Current evidence

| Area | State | Evidence or blocker |
|---|---|---|
| Public source | Available; release blocked | The repository is public, GitHub recognizes Apache-2.0, the owner-supplied logo has documented redistribution terms, and a complete-history secret scan passed on 2026-09-15. Final content/default review and clean-profile install evidence remain release blockers. See [OPEN_SOURCE.md](OPEN_SOURCE.md). |
| Pi 1.3 base | Reviewed and CI-passing; integrated RC still requires validation | PR #109 head `2e5b678` passed required [CI run 39380070015](https://github.com/Rajveerx11/neura/actions/runs/39380070015) and merged as `0d91d0e`. On 2026-10-20 all 18 local harness suites, both browser suites, typecheck, 61 Herdr checks, 11 release checks, docs and latest-target checks passed using the documented Windows Git cmd layout. Independent review covered all 16 files; CodeRabbit completed with zero findings. Both graphs reported zero vulnerabilities and verified signatures/attestations (134/21 signatures, 39/3 attestations). This evidence does not certify the combined RC/dependency candidate; its own independent review, CodeRabbit and new-head CI remain required. LSP is unavailable. No live install, publication or production readiness is claimed. |
| Historical Pi 1.1 evidence | Previous source target; not Pi 1.3 candidate certification | On 2026-10-08 configured typecheck, all 18 isolated harness suites, 11 release checks and 35-file docs validation passed, including focused unit, proof, integration, UI and synthetic installer checks. Actual agent-pipeline tests deny activated codemode/tool-search tools in four restricted modes before/after reload, with YOLO/stock-Pi positives; nested duration linkage and normal/aborted settlement are exercised through a local synthetic stream. Native MCP HTTP/stdio/override/replacement-failure denial and stock native-connect controls remain. Aborted settlement starts no automatic quick proof. Synthetic Plan/Learn Edge checks passed; Plan needed environment-only cleanup ownership transfer after two failed temporary-profile cleanup commands. LSP is unavailable. No live installation/drift, supported POSIX rerun, exhaustive dependency provenance or full original-issue acceptance is claimed. |
| Historical Pi evidence | Pi 1.0.4 reviewed 2026-10-06; not current-candidate evidence | On 2026-10-06 the managed PR88 integration worktree passed configured typecheck, all 18 harness suites, docs, release tests, audits/signatures, and latest-Pi discovery at `1.0.4`. Real-loader/session tests cover enforced native MCP disable, override/reload/load-failure denial, nested deferred policy, and YOLO/stock-Pi positive controls. Independent review found no actionable issues in the 36-file scoped candidate. CodeRabbit completed with two unverified suggestions, independently assessed as non-actionable under the supported Git format and latest-Pi policy; no clean-CodeRabbit claim is made. Required remote CI is tracked on PR #88; local review does not attest it. No live installation or drift check was performed; no live-match claim is made. |
| Historical dependency graphs | Previous graph audited 2026-10-08 | The historical Windows-resolved Pi 1.1.0 root and unchanged Learn graphs report zero known vulnerabilities, 137/21 verified registry signatures and 42/3 attestations. Eight coupled Earendil packages advance; external versions/integrities stay unchanged, with two identical lock duplicates removed. Published lifecycle review and scripts-disabled private installation do not establish exhaustive native/WASM, built-source or dependency-trust attestation. See [dependency policy](DEPENDENCIES.md) and [Learn review](LEARN_DEPENDENCIES.md). |
| Proof delivery gate | Blocked; fail-closed safety slice in source | Pinned PoW 0.2.0 legacy full PASS is unavailable even with successful test flags. Quick PASS is detector-only and never engineering COMPLETE. Trusted suite policy, reviewed release evidence, and complete candidate binding remain [#91](https://github.com/Rajveerx11/neura/issues/91); no full verified PASS is currently available. |
| Core harness | Ready for covered behavior | Local verification on 2026-09-15 passed typecheck, docs, sandbox replay, Learn/Plan browser checks, and 18 isolated suites loading 19 extensions. CI passed on the public-repository hardening commit. |
| Default mode | Implemented in RC source | Work is default; execution uses network-disabled WSL2 bubblewrap, with no host fallback. [#23](https://github.com/Rajveerx11/neura/issues/23) is closed. |
| Learn Mode | Implemented in RC source | Practical lessons, diagrams, PDF/PPTX/OCR, bounded SQL, citations, explicit save/resume, and machine-local opt-in automatic Obsidian knowledge capture. The vault writer is application-controlled preview behavior; no live install or real-vault write is claimed. First workspace-store creation requires native Windows. Parser process limits are not OS isolation. See [LEARN_MODE.md](LEARN_MODE.md). |
| Human Away | Preview / blocked | Writable live-workspace mounting and repository-script indirection are unsafe for unattended production. Track [#24](https://github.com/Rajveerx11/neura/issues/24). |
| Automatic execution | Implemented in RC source | Work and YOLO proof share the network-disabled sandbox, hash-verified read-only uv/CPython/wheels, a fresh local cache, and no host fallback. Automatic Git uses pinned identity and disables hooks, filters, text conversion, external diff, prompts, and fs monitors; checkpoints copy raw bytes with rollback-safe restoration. Default MCP configuration has no local command, and health refuses workspace executables. `/ship` only verifies; it does not publish Git changes. Delivery evidence remains [#22](https://github.com/Rajveerx11/neura/issues/22). |
| Installation | Blocked; first readiness slice in source | Latest-Pi target checking, shared fail-closed prerequisite validation, no-downgrade guidance, and checksummed source ZIP packaging are prepared. Existing managed-file recovery remains; automatic prerequisite/WSL bootstrap, artifact delivery, cross-component recovery, and clean-host rehearsal are not complete. See [installer readiness](INSTALLER_READINESS.md). Activation across Pi, settings, launcher, and Terminal is not atomic; full [#21](https://github.com/Rajveerx11/neura/issues/21) remains open. |
| Credential incident | Closed | Owner confirmed revocation and replacement on 2026-09-12; complete-history scanning and negative regressions passed. See [#36](https://github.com/Rajveerx11/neura/issues/36) and [SECURITY_INCIDENTS.md](SECURITY_INCIDENTS.md). |
| Plan confidentiality | Source-only hardening | SDK-backed Plan wrappers authorize each concrete file before delivery, including tracked/global ignores and canonical link containment; historical Git content is denied and final context is redacted. Real-loader/session regressions cover private/search/history/link/race boundaries and native/plain-Pi controls. This is not a release, live-install, or OS-isolation guarantee. See [Plan confidentiality](PLAN_CONFIDENTIALITY.md) and [#35](https://github.com/Rajveerx11/neura/issues/35). |
| Approvals | Partially hardened | Cross-process locking, flushed appends, bounded Windows contention retries, and corruption/crash rejection are covered. Automatic recovery, authenticated tamper evidence, and stronger remote binding remain [#33](https://github.com/Rajveerx11/neura/issues/33). |
| Integrations and memory | Major gap | Public defaults no longer include a concrete Composio route, but October, MCP, Gmail, memory, redaction, and credential scoping still need work. Track [#29](https://github.com/Rajveerx11/neura/issues/29) and [#34](https://github.com/Rajveerx11/neura/issues/34). |
| Skills | Source-only supported guidance slice | One repository-owned `neura-verification` guidance skill is versioned, hashed, exact-Pi-compatible, and disabled by default. Installer/runtime validation and real Pi loader smoke tests cover its opt-in profile; read-only doctor and health's structured capability data carry exact manifest validation without personal-directory scanning; the compact health widget summarizes readiness, not the exact skill digest. Permissions restrict, never grant. External skills remain unsupported and no live/release attestation is made. See [skills contract](SKILLS.md) and [#38](https://github.com/Rajveerx11/neura/issues/38). |
| Type and test safety | Tests improved; strict typing open | Hermetic suites, seeded fuzzing, races, crash rejection, and content-bound receipts shipped; [#27](https://github.com/Rajveerx11/neura/issues/27) is closed. Configured typecheck passes; strict migration remains [#26](https://github.com/Rajveerx11/neura/issues/26). TypeScript LSP was unavailable on 2026-10-06 (`typescript-language-server` missing); no clean LSP result is claimed. |
| CI and releases | Guarded experimental path | Windows `harness`, Ubuntu `portable-proof`, dependency review, aggregate CI, and CodeQL use explicit runners and immutable GitHub-owned action pins. Tag automation publishes no npm package and can create only a draft prerelease after release gates; stable tags are blocked while this status says not production-ready. |
| UX and accessibility | Owner-supplied logo and image-backed launch implemented; wider surfaces covered | Windows Terminal owns the local logo artwork and Pi owns a centred functional launch editor with a logo-only fallback. Terminal widths are regression-tested. Plan and Learn real-Edge browser checks were repeated in this isolated Pi update with synthetic homes/profiles. These checks do not attest a clean-host install or live UI match. Track [#53](https://github.com/Rajveerx11/neura/issues/53) and [#54](https://github.com/Rajveerx11/neura/issues/54). |
| Health | Implemented in RC source | Core readiness is separate from optional capabilities. Bounded MCP/provider probes report explicit states, redacted errors, runtime identity, and remediation. Track delivery in [#39](https://github.com/Rajveerx11/neura/issues/39). |
| Evaluations and operations | Major gap | Privacy-preserving evaluation and observability remain open. Track [#30](https://github.com/Rajveerx11/neura/issues/30). |

### GitHub repository controls

The current repository settings reported for this infrastructure update are:

- `main` protection is strict/up-to-date and requires `harness` and
  `portable-proof`; it also requires one approval, code-owner review, dismissal
  of stale reviews, conversation resolution, linear history, and blocks force
  pushes and branch deletion.
- Administrator enforcement is off. The sole current administrator,
  `Rajveerx11`, can therefore bypass protection; no other bypass actor is
  reported.
- Actions token defaults are read-only and Actions cannot approve pull requests.
  Actions are limited to GitHub-owned actions pinned by full commit SHA.
- Private vulnerability reporting, Dependabot security updates, secret scanning,
  and push protection are enabled.

These are configuration facts, not claims that GitHub settings or automated
checks establish runtime correctness or production readiness. Logo redistribution
is documented separately in `agent/neura/launch-artwork.md`.
The stable aggregate `Required CI` is additive: preserving the required job names
`harness` and `portable-proof` keeps current protection satisfiable.

### Production claim gate

Delivery reference: [PR #44](https://github.com/Rajveerx11/neura/pull/44), merged
2026-09-07. Final reviewed head `c66c88c` passed
[CI run 34101891018](https://github.com/Rajveerx11/neura/actions/runs/34101891018)
and received Greptile 5/5 with no actionable findings. Review and CI establish
covered source behavior, not a release or live-install guarantee.

Documentation refresh validation on 2026-09-07: all 17 harness suites and configured
TypeScript passed in an isolated checkout of `d3e77c6` with the updated docs.
Documentation/link and whitespace checks passed. Browser, dependency-audit, and
live-install evidence above remains the dated delivery evidence; those checks
were not repeated for this documentation-only update.

Neura may be called production-ready only when:

1. Every open P0 issue in the Production readiness milestone is closed.
2. Security-critical P1 acceptance criteria and negative tests pass.
3. Human Away remains disabled or preview-labelled until its separate field gates pass.
4. Clean install, upgrade, interruption, rollback, and live-manifest checks pass.
5. Strict typecheck, adversarial tests, dependency audit, signature audit,
   secret scan, documentation check, and CI all pass from a clean checkout.
6. No unresolved credential incident, unknown live extension, or source/live drift exists.
7. Release notes state supported scope, remaining limitations, migration, and rollback.

Passing tests prove only the behavior they cover. Dates, version bumps, or a
green basic harness do not override an unmet production gate.

### Preserved invariants

- Repository checkout remains source of truth; live harness is generated.
- Plain Pi stays stock unless `NEURA` is set.
- The image-backed launch remains local, optional, and bounded by a logo-only fallback.
- Plan remains read-only except controlled plan publication.
- Deterministic policy outranks model review.
- Human Away remains preview-labelled.
- No automatic Git shipping returns.
- Credentials, memory, approvals, sessions, and raw transcripts stay out of source.
