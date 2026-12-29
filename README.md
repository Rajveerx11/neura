<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/neura-wordmark-pixel-dark.svg">
    <img src="assets/brand/neura-wordmark-pixel-light.svg" alt="neura" width="240">
  </picture>
</p>

# Neura

Neura is a terminal agent for coding and practical learning on Linux, macOS and Windows. **Work**
reads and edits your project, runs commands where an offline sandbox is available, and reviews
changes. **Learn** turns local documents and questions into cited lessons and
exercises. Neura runs its own agent loop, with neither Mastra nor Pi.

Work can remember a focused Node regression in the same workspace. On a bug or
correction, the agent runs a named assertion before the fix. Editing its source
reruns the suite in a read-only sandbox. A matching pass saves the lesson for
future sessions. A later failure makes it provisional again. `--no-history`
disables lesson storage and recall.

[Documentation](docs/README.md) · [Usage](docs/USAGE.md) · [T3 Code](docs/T3_CODE.md) ·
[Changelog](docs/CHANGELOG.md) · [Security](SECURITY.md)

> The current application is a source-linked development build, not a production release.
> Use synthetic, non-sensitive data. The latest [published release](docs/releases/README.md),
> `v2.5.1`, is the older Pi-based app. `v2.6.0-rc.3` is a source prerelease of the
> current app for testing.

## Quick start from source

Use Git and Node.js 24.15 or newer with npm. Run `neura --check` after setup
to see the detected platform and command sandbox status.

| Platform | Launcher and Learn storage | Supervised Work commands |
| --- | --- | --- |
| Linux | POSIX shell | Native Bubblewrap with user namespaces |
| macOS | POSIX shell | File editing and review only. Run checks manually. |
| Windows | PowerShell | WSL2 with Bubblewrap and the project toolchain in the distro |

### Linux and macOS

```sh
git clone https://github.com/Rajveerx11/neura.git
cd neura
npm ci --ignore-scripts
npm ci --prefix agent/neura --ignore-scripts
node scripts/install-posix.mjs --development
export PATH="$HOME/.local/bin:$PATH"
node scripts/install-posix.mjs --check
neura --check
neura --cwd /path/to/project
```

The installer links `~/.local/bin/neura` to this checkout. Add that directory
to your shell's PATH for future sessions. To run without installing, use
`./launcher/neura --cwd /path/to/project`.

On Linux, install your distribution's `bubblewrap` package and project tools.
The sandbox looks for `/usr/bin/bwrap` and uses system tools in `/usr/bin` and
`/bin`. Tools installed only under your home directory, including NVM, stay
outside the sandbox. If your system restricts user namespaces, Work can still
read and edit files. The installer leaves system security settings unchanged.

### Windows

```powershell
git clone https://github.com/Rajveerx11/neura.git
Set-Location .\neura
npm ci --ignore-scripts
npm ci --prefix agent/neura --ignore-scripts
powershell -NoProfile -File .\install.ps1 -Development
powershell -NoProfile -File .\install.ps1 -Check
```

The launcher points to this checkout. No global npm package, Pi profile or
updater is installed. If `neura` is not on `PATH`, run
`& "$HOME\.local\bin\neura.cmd"`. To skip the launcher, use `node src/cli.ts`.
See [how to update an existing install](docs/INSTALLER_READINESS.md#update-a-source-linked-install)
and [installer limits](docs/INSTALLER_READINESS.md).

Open Neura in a project outside the Neura checkout and its private home.

```powershell
neura --cwd C:\path\to\project
```

### First session

ChatGPT subscription is the default provider. `/login` starts sign-in and
`/model` opens the model picker. Before using real credentials, check the
[private home permissions](docs/CODEX_AUTH.md#before-a-manual-subscription-test).
For local inference, OpenAI, Anthropic or gateways, see [providers](docs/USAGE.md#providers).

Type `/` to browse commands or `$` to browse installed skills. Start a line
with `!` to run your own shell command in the workspace, such as `!git status`.
The prompt box turns pink and reads `shell >` while the line is a command. It runs
as you, outside the sandbox, and its output joins the conversation. Start a new
conversation with `/new`. Use `/resume` and Up or Down to choose a saved chat.
Use `/sessions` to find its UUID if you prefer `/resume UUID`. Resuming shows
saved messages. At the prompt, Up and Down recall earlier prompts. Press
Ctrl+C three times within two seconds at the prompt to exit and see the resume
command.

![Neura's slash-command menu in Windows Terminal.](assets/screenshots/terminal-command-menu.png)

![Shell mode: a line starting with ! turns the prompt box pink.](assets/screenshots/terminal-shell.png)

[More terminal screenshots and capture details](assets/screenshots/README.md#native-terminal-captures).

## What Neura does

- **Work:** Edit with original-byte checks, run permitted commands in Bubblewrap on Linux or WSL2,
  and review Git changes with read-only tools. Missing isolation blocks execution.
  Neura never falls back to host execution or commits, pushes or merges for you in Work.
- **Learn:** Switch with `/mode learn`. Import PDF, PPTX and text sources, practice on
  local HTML boards, and save with `/learn save`. There is no automatic browser synchronization.
  Restore with `/learn resume`; reimport originals before using citations again.
  See the [Learn guide](docs/LEARN_MODE.md).
- **Visuals:** Neura can add an offline OpenUI visual to any mode when it makes
  an explanation clearer. See [examples](docs/USAGE.md#automatic-visuals).
- **Skills and schedules:** Apply a skill with `$NAME TASK`, or schedule supervised
  Work in the current terminal. Neither adds permissions. See [skills](docs/SKILLS.md)
  and [schedules](docs/USAGE.md#loops-and-schedules).
- **T3 Code:** Register Neura as a local ACP command. Use a standalone Git checkout
  in T3 Local mode if Work needs to run shell commands. See [T3 setup](docs/T3_CODE.md).

### YOLO

`neura --yolo` grants full host access: no sandbox, no approvals, and network access.
Inside Neura, `/mode yolo` requires explicit confirmation. Secrets the agent reads
may reach the model provider or saved history. Use it only on trusted projects.
See [YOLO behavior](docs/USAGE.md#yolo) and the [security policy](SECURITY.md#yolo-has-no-boundary).

## Development

See [Development](docs/DEVELOPMENT.md) for source setup and
[Contributing](CONTRIBUTING.md) before opening an issue or PR.

```powershell
npm run verify
git diff --check
```

These checks cover repository policy, types, dependencies and docs. They do not
run runtime regressions. See [Verification](docs/VERIFICATION.md) and
[open release gates](docs/PRODUCTION_READINESS.md).

## License

[Apache-2.0](LICENSE). Third-party dependencies retain their own terms. See
[NOTICE](NOTICE) and the [brand asset notes](assets/brand/README.txt).
