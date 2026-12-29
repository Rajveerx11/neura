# Using Neura

Neura is for development and testing with synthetic, non-sensitive data.
[Install from source](../README.md#quick-start-from-source), then run `neura`
in a project separate from the Neura checkout, its private home and Pi profiles.
`--cwd PATH` sets the project explicitly. Launching interactively from your home
without a project opens a scratch workspace. `/status` shows which path is in use.

On Linux and macOS, start in your project or pass its path.

```sh
neura --cwd /path/to/project
neura --cwd /path/to/project --mode learn
```

On Windows, use a native project path.

```powershell
neura --cwd C:\path\to\project
neura --cwd C:\path\to\project --mode learn
neura --cwd C:\path\to\project --prompt "Summarize the project structure" --no-history
```

`--prompt` runs one turn and cannot grant approvals. Policy-allowed Work commands
can still run in the sandbox. `--no-history` disables chat persistence, not credential
writes or local visual artifacts. `neura --help` lists current flags.

### One-shot JSON receipt

```powershell
neura --prompt "Summarize the project structure" --json --no-history
```

`--json` requires an explicit `-p` or `--prompt`. Stdout contains one JSON line.
Read normal CLI output, including the answer, from stderr. The receipt's
`exitCode` matches the process exit code; the flag does not change exit codes.
Without `--json`, normal output still goes to stdout.

```json
{"schema":"neura.prompt-receipt/1","status":"completed","reasons":[],"exitCode":0,"mode":"work","provider":"local","model":"example-model","durationMs":120,"tools":{"started":1,"returned":1,"failed":0,"blocked":0,"byName":{"read":1}},"usage":{"inputTokens":120,"outputTokens":30},"review":"skipped","error":null}
```

`status` is one of:

- `completed`: the request finished with exit code 0 and no stop reasons.
- `unfinished`: the request stopped without completion, for example at a limit or a blocked review.
- `failed`: an exception ended the request.
- `cancelled`: the request was interrupted. When Node receives `SIGTERM`, Neura
  allows up to 5 seconds for cleanup before writing the receipt and exiting with
  code `143`. A forced kill, such as Windows `taskkill /F`, bypasses the receipt.

`reasons` is empty when completed. Otherwise it lists the stop reasons that occurred:

- `action-failed`: an effectful or delegated tool call failed.
- `action-blocked`: an effectful or delegated tool call was refused or could not start.
- `check-failed`: a Work command exited nonzero and did not pass on an exact rerun in the same request.
- `step-limit`: the turn ran out of model steps.
- `output-limit`: the model reached its output limit.
- `review-blocked`: review could not clear the change, for example because required fixes remained or the reviewed snapshot became stale.
- `review-unavailable`: a baseline, candidate snapshot, or reviewer was unavailable.
- `worker-waiting`: a worker needs a reply.
- `subagent-incomplete`: a subagent did not finish its assignment.
- `verification-failed`: a verification or focused regression check failed or could not finish.
- `error`: an exception ended the request.

`tools.byName` counts requests, including calls that never started. The other
counters track the corresponding events seen by the CLI. A failed command check
still counts in `tools.failed` even if a later rerun passes.
`usage` totals the builder's model steps, including review repair turns. It is
`null` when a step does not report both token counts or no builder usage is
available. `mode`, `provider`, and `model` are `null` when unavailable. The
receipt also omits `model` values that look like local paths or weight filenames.
`review` is `ready`, `blocked`, `skipped`, or `unavailable`. Without a review
outcome it is `not-run`. The receipt excludes prompts, answers, tool arguments
and results, file paths, and file contents. On failure, `error` contains a fixed
privacy notice, not the original exception. Error details go to stderr. Otherwise,
`error` is `null`.

## Providers

| Provider | Setup |
| --- | --- |
| ChatGPT subscription (default) | Run `/login` and then `/model`. See [sign-in, refresh and troubleshooting](CODEX_AUTH.md). No fallback to paid API billing. |
| Local OpenAI-compatible server | Start your server separately. Launch with `--provider local --model NAME --base-url http://127.0.0.1:8080/v1`. |
| OpenAI or Anthropic API | Set `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`, then select `openai` or `anthropic` and a model explicitly. |
| OpenRouter or AIRouter.in | Set `OPENROUTER_API_KEY` or `AIRROUTER_API_KEY`. Use `/model openrouter` or `/model airouter`, or select the exact model ID. Both use fixed endpoints. |

Choose a gateway chat model that supports tools. To resume a gateway chat, select
the original provider and model first. OpenRouter must allow Neura to disable its
web plugin per request. Gateway calls are billed through the chosen gateway.
For a Google AI consumer subscription, use Google's Antigravity as a separate
agent. See [T3 provider setup](T3_CODE.md#accounts-and-models).

## Commands

Type `/` to open the command menu. Use Up/Down to select, Tab to complete, Enter
to run, and Esc to close. Press `Ctrl+C` three times within 2 seconds to cancel a
turn or, at the prompt, to exit. One press only shows how many remain, so copying
text with `Ctrl+C` is safe.

Copy a screenshot and press `Alt+V` at the prompt. Neura inserts `[Image #1]`
and sends the image with that task. `Ctrl+V` also works when the terminal
forwards it. Saved history keeps only the placeholder after the turn.

- On Windows, you can also copy an image file in Explorer.
- Linux needs `/usr/bin/wl-paste` from `wl-clipboard` on Wayland or
  `/usr/bin/xclip` on X11. Neura uses Wayland when both displays are set.
- macOS uses the built-in `/usr/bin/osascript` and AppKit. If prompted, allow paste.

On Linux and macOS the clipboard must offer PNG data. Copied paths and file
URLs do not attach files. The PNG limit is 3.75 MB, 8192 pixels per side
and 16,777,216 pixels total. Copy-on-select is a terminal setting, such as
herdr's `copy_on_select` or Windows Terminal's `copyOnSelect`.

| Command | Purpose |
| --- | --- |
| `/help`, `/status` | Show commands or current mode, model, workspace and usage. |
| `/model [PROVIDER]`, `/model PROVIDER MODEL [URL]` | Browse available catalogs or select a model explicitly. |
| `/selflearn [on\|off]` | Show or switch self-learning. On by default. Learn, Work and YOLO each keep lessons in their own Obsidian vault. |
| `/thinking on\|off` | Toggle provider-supplied reasoning summaries. |
| `/mode work`, `/mode learn`, `/mode yolo` | Switch modes. YOLO requires confirmation. |
| `/new`, `/clear`, `/sessions`, `/resume ID` | Start a fresh chat or select a saved one. |
| `/reconcile` | Acknowledge inspection after an uncertain task. Does not replay actions or clear crash locks. |
| `/workflow on\|off`, `/review`, `/review status` | Control Work review or inspect its receipt. |
| `/reviewer PROVIDER MODEL [URL]`, `/reviewer default` | Select a reviewer or follow the builder. |
| `/subagent` | List roles, delegate a Work task, or manage a named subagent. |
| `/verify quick`, `/verify full`, `/verify status` | Check the candidate or inspect a receipt. Full verification is unavailable. |
| `$`, `$NAME TASK` | Browse or apply [installed skills](SKILLS.md). |
| `!COMMAND` | Run your own shell command in the workspace, such as `!git status`. |
| `/learn` | Lesson commands, hints, answers and explicit save/resume. |
| `/quit`, `/exit` | Close Neura. |

When you resume an unfinished Work or YOLO task, Neura shows the recorded
attempt count and the last blocker when available. Use `/status` to see them
again. Each new request counts once, including any automatic repairs it triggers.
Older sessions may have no count. Near the storage limit, Neura can omit these
details to preserve the original task baseline and conversation. The count
does not control permissions, execution budgets or verification.

A line starting with `!` switches the prompt into shell mode: the box turns pink,
the prompt reads `shell >`, and the status row says `! shell mode`. Delete the `!`
to leave it. The command runs as you in PowerShell (bash elsewhere), outside the
sandbox and approvals, for up to 10 minutes with no interactive input. Its output
joins the conversation. ACP clients and `--prompt` treat `!` as plain text. See
[security](../SECURITY.md#your-own--commands).

## Manual test in a disposable workspace

```powershell
$workspace = Join-Path $env:TEMP ("neura-smoke-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $workspace | Out-Null
'alpha' | Set-Content -Encoding utf8 -Path (Join-Path $workspace 'sample.txt')
neura --cwd $workspace --check
neura --cwd $workspace --no-history
```

Ask Work to read `sample.txt` and create `result.txt` containing `beta`, then
inspect the files. For command execution, use a standalone Git checkout with
its own `.git` directory. Linked worktrees cannot run Work commands. The sandbox
is offline, so install project dependencies separately. Work review requires a
committed Git baseline and never commits, pushes or merges.

Switch to `/mode learn` and ask for one concept, a worked example and an exercise.
Use `/learn answer TEXT` to answer or `/learn hint` for help. The browser can
prepare a command you paste back into Neura. See [lesson workflow](LEARN_MODE.md).

## Automatic visuals

No command or OpenUI account is needed. Neura can add an offline browser visual
when a trace, comparison or chart makes the answer clearer. Ask for plain text
if you do not want one. It still gives a text answer; open the printed `file://`
URL in a browser on the machine running Neura. The same URL appears in T3.

- **Learn:** Worked visuals appear on teach cards in the existing lesson board,
  not on assessed cards. Try:
  “Teach binary search by stepping through the search for 11 in
  `[2, 4, 7, 9, 11, 13, 17]`.” Follow the usual diagnostic and plan prompts
  to reach the teach card. Use `/learn board` to see the current URL. Visual
  controls do not submit an answer or advance the lesson.
- **Work and YOLO:** One visual per turn, in a temporary HTML file on a local
  drive outside the project. If local storage is unavailable, Neura stays in
  text. Try: “Compare these measured build times in a chart: baseline 80 ms,
  optimized 40 ms. No workspace changes.” The visual does not change approvals
  or count as verification. Temporary files may be removed by the OS.

The model chooses when to use a visual. If it skips the visual but you want one,
ask directly. Invalid visual content falls back to the normal answer or lesson.

## Smart routing

Smart routing suggests a ChatGPT subscription model before each new interactive
Work or YOLO task. You choose the model. Start with `neura --smart`, or enter
`/smart on` in a session. `/smart off` turns it off, and `/smart` shows its state.
The status bar reads `work mode · Smart routing` while it is on.

When you turn it on, Neura reads the subscription catalog and lists the models
that have a Smart profile. The catalog cannot prove per-model pricing. Type
`included` only if every listed model is in your plan without extra credits.
Otherwise enter just the included IDs. Enter cancels. The confirmation lasts until
you exit, sign in again, sign out or use `/smart off`. If another terminal changes
the ChatGPT account, Smart stops the next request and turns off. Run `/smart on`
to confirm models for the new account.

For each task Neura shows a suggestion, its reason and other eligible models:

- Enter uses the suggestion. A number picks another listed model.
- `k` keeps the current model. `c` cancels, and nothing is sent.
- If the router needs more detail, add it or press Enter to send the task as is.
- If no model qualifies, Neura says why. Enter sends with the current model.

Each task is judged on its own. Only a task that cannot stand alone, such as
`go ahead` or `fix it`, inherits the earlier task's level and risk. In that case
the current model stays suggested whenever it qualifies, because switching would
drop the chat the follow-up refers to.

When a task is unfinished, including after `/reconcile`, Smart offers to continue
on the current model. This keeps the original task and its review and verification
baseline. Cancel and use `/new` to start a separate task.

Switching models starts a new chat, as `/model` does. With history enabled,
`/resume` returns to the saved chat. With `--no-history`, switching clears the
conversation and `/resume` reports “History disabled.” Pasted images stay with
the routed task. Neura checks that the chosen model is still listed before switching.

The decision runs offline, using the vendored SmartModelRouter rules in
`src/smart/`. It makes no model call and stores no prompt or choice. Its English
keyword rules can misjudge a task. A review flag is advice only: Work approvals
still apply, and YOLO still asks for none. Neura has no web search tool, so tasks
that need live search get no suggestion. Smart pauses in Learn, with gateway
providers, and for `$skill`, subagent and scheduled tasks. `--prompt` and ACP
refuse `--smart`.

The built-in profiles are provisional and cover only `gpt-6-luna` (routine),
`gpt-6.1-sol` and `gpt-6.2-sol` (standard), and `gpt-6.3-astra` (complex). To
match the IDs your catalog actually lists, create `NEURA_HOME/smart-profiles.json`.
It replaces the built-in table:

```json
{ "version": 1, "models": { "gpt-6-luna": "routine", "gpt-6.3-astra": "complex" } }
```

Levels are `routine`, `standard`, `complex` and `extended`. If the file is invalid
or larger than 64 KiB, Smart stays off.

## Loops and schedules

In interactive Work, `/loop 15m Summarize recent commits` repeats a task.
`/schedule in 30m TASK` runs once after a delay, and `/schedule at TIMESTAMP TASK`
accepts an ISO timestamp with a time zone. Repeats need at least one minute.
Use `/schedule list` and `/schedule cancel ID` to manage the queue.

Tasks wait for an idle prompt with no input. Schedules use normal Work approvals.
A loop stops on failure, denial or an unfinished turn. Missed intervals are skipped.
Exit or switch mode, model or conversation to clear the queue. Schedules do not run
in the background after Neura exits.

## Subagents in Work

Ask Neura to delegate in a Work prompt, or start a subagent directly.

```text
/subagent scout Map the entry points under src
/subagent reviewer Check the current implementation for cancellation bugs
/subagent list
/subagent wait scout
/subagent message scout Include paths for the callers you found
/subagent cancel reviewer
```

Scouts and reviewers run in parallel with read-only workspace tools. The
status bar under the interactive composer shows how many are running.
When the prompt is idle and empty, Neura prints a completion notice.
`/subagent wait NAME` shows the report or question. `/subagent message NAME TEXT`
answers it or continues the child conversation. A running child can queue one
follow-up. The next Work prompt includes excerpts from new reports.

Use `/subagent worker TASK` to delegate changes. A worker runs within a
supervised Work turn, with the same file rules, offline sandbox and approval
prompts. Its tool activity and approval requests show the child name.
A question pauses the worker and leaves that turn unfinished. Reply to resume
the worker or cancel it by name.
Neura can also call `subagent`, `subagent_message`, `subagent_wait`,
`subagents_list` and `subagent_cancel` from its own Work turn. Inspect results
before relying on them. A reviewer subagent uses the parent model and does not
issue an independent review receipt.

Children use the current workspace, provider and model. Their context starts
with the delegated task and project guidance. Child conversations live in
memory. Reports returned through parent tools can enter saved parent history.
Exiting clears the registry and cancels active children. So does switching
mode, model or conversation. A cancelled or failed Work turn also cancels
the background runs and follow-ups it started. A session supports 12 named
children, with up to three running at once and six turns per child. Scouts
and reviewers get eight model steps per turn and three minutes per run,
including any queued follow-up.
Workers get 24 model steps per turn. Subagents run only in Work and cannot
spawn their own children.

The named-agent workflow was inspired by [pi-interactive-subagents](https://github.com/amosblomqvist/pi-interactive-subagents).

## Manual verification

`/verify quick` runs the pinned Proof-of-Work detector after interactive approval.
It needs a committed Git root and configured offline proof artifacts inside WSL.
Detector receipts never attest that tests ran. `/verify full` is unavailable.
`/verify status` checks the saved candidate against the current workspace. Once
a task starts, a current receipt must also match its identity and original commit.
An older receipt without a task binding, a missing baseline or pending
reconciliation gives `current: false` even when the files are unchanged.
The optional `taskBinding` digest lets Neura compare tasks across restarts.
It provides no authentication.
See [receipt scope and prerequisites](VERIFICATION.md).

## YOLO

`neura --yolo` is explicit consent to run without a sandbox or approvals. In a
running session, `/mode yolo` requests confirmation. `exec` starts a fresh shell
on each call and accepts a working directory. YOLO has no automatic review,
checkpoint or undo. Return to `/mode work` or exit. The mode is never saved.
Read [YOLO limits](../SECURITY.md#yolo-has-no-boundary) before using it.

## Terminal and data

`--ascii` uses an ASCII launch logo. `TERM=dumb` disables the interactive composer
and animation. `NO_COLOR` turns off color. See [terminal UX](TERMINAL_UX.md).

Neura keeps credentials and chat history under `~/.neura` or `NEURA_HOME`.
Learn boards and snapshots use the workspace's `.neura-learning` directory.
Neura does not import a Pi profile. See [security](../SECURITY.md) for data and
containment limits and [support](../SUPPORT.md) for troubleshooting.
