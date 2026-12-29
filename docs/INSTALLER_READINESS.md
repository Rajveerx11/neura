# Installer readiness

Updated 2026-12-28. The installers create a **source-linked development
launcher**. Work/Learn testing remains
limited to synthetic, non-sensitive data while release packaging and distribution approval
are unresolved. Mastra was removed on 2026-11-14, so its licence no longer blocks distribution. See [setup](../README.md#quick-start-from-source).

## Linux and macOS

Use Node.js 24.15 or later on PATH. From a trusted checkout, run the following
commands in a POSIX shell. The export changes only the current shell.

```sh
npm ci --ignore-scripts
npm ci --prefix agent/neura --ignore-scripts
node scripts/install-posix.mjs --development
export PATH="$HOME/.local/bin:$PATH"
node scripts/install-posix.mjs --check
command -v neura
neura --check
```

The installer runs the source prerequisite check first. It creates missing
`~/.local` and `~/.local/bin` directories and links `~/.local/bin/neura` to
`launcher/neura`. Repeating the command preserves the existing link. Linked
parent directories, unrelated launchers and broken links are refused. No shell
startup files are edited. For a permanent PATH change, use your shell's settings.

`--check` is read-only. It checks the link target and the first executable
`neura` on PATH. Check shell aliases separately with `command -v neura`.
Unset `NEURA_SOURCE` if it selects another checkout. Moving the checkout
invalidates the link. Inspect the old link before removing it and reinstalling.
An installed launcher does not establish sandbox availability.

On either platform, `just install-dev` and `just install-check` select the matching
installer if you have `just`. Only the installation recipe asks for confirmation.

## Windows

```powershell
powershell -NoProfile -File .\install.ps1 -Development
powershell -NoProfile -File .\install.ps1 -Check
Get-Command neura -All
```

`-Development` intentionally opts into a mutable checkout launcher. It requires
native Windows, supported Node, both installed dependency graphs and an ASCII-only
checkout path without unsupported command-shell characters. It does not bootstrap
Node, WSL, bubblewrap, a model server or credentials. The active app needs no Pi.

The installer records ownership, preserves unknown/modified launchers and backs
up a receipt-owned legacy launcher before replacement. `-Check` is read-only,
checks source/launcher selection and does not authorize repair. It does not prove
a sealed runtime, DACL privacy, model entitlement or actual WSL execution.

The launcher executes the checkout's current bytes, including uncommitted changes.
It has no automatic updater. There is no full-runtime activation transaction or
automatic rollback command. Disposable development-launcher checks do not establish
clean-host distribution acceptance.

## Update a source-linked install

Exit Neura first. In the checkout your launcher points to, check for local changes.
Stop if the checkout is dirty. On a clean `main`, run:

```powershell
git pull --ff-only origin main
npm ci --ignore-scripts
npm ci --prefix agent/neura --ignore-scripts
powershell -NoProfile -File .\install.ps1 -Check
neura --check
```

On Linux and macOS, replace the PowerShell line with
`node scripts/install-posix.mjs --check`. This updates the source checkout.
If the check reports a mismatch, inspect which checkout the launcher points to.
Do not overwrite an unknown launcher.

## Preservation and legacy retirement

Never overwrite an unowned launcher or erase private profiles. Legacy credentials,
memory, approvals, sessions, vaults, user-authored reference material and other
agents' worktrees are not cleanup targets.

`scripts/retire-pi-neura.ps1` defaults to read-only inventory. Its separate,
explicitly authorized `-Apply` operation moves only receipt/hash-matched managed
files reversibly and refuses while Pi agents are active. It does not uninstall
standalone Pi or wipe profiles. Retirement is not needed to evaluate the current
launcher. The owner's prior authorized retirement is recorded in
[dated evidence](MASTRA_V1.md#legacy-source-and-machine-state). It does not
authorize another installation or cleanup of unmatched data.

## Rollback

Exit Neura before modifying source or launcher. Invoke a known-good checkout
explicitly, or restore only a verified installer-owned backup after checking the
destination is still owned. Preserve dirty source, recovery receipts and private
data. Do not downgrade standalone Pi or delete audit/history files to force success.

## Distribution gates

| Gate | Required outcome |
| --- | --- |
| Licensing | Mastra EE scope resolved by removal (2026-11-14). Third-party notices, artwork rights and owner distribution approval remain |
| Runtime closure | Define a complete Pi-free runtime manifest with exact packages/platforms and integrity, backed by ownership receipts |
| Bootstrap | Review delivery/authenticity and Node/runtime provisioning. Source archives are insufficient |
| WSL setup | Explicit administrator/reboot handling, distro/bubblewrap/toolchain provisioning and offline proof artifacts |
| Recovery | Test interrupted install/upgrade, rollback, path swaps, modified/unowned targets and component consistency |
| Isolation | Pass actual Work sandbox acceptance and the separate live replay on a configured disposable host |
| Clean-host acceptance | Verify a new unprivileged Windows profile without relying on the maintainer's installed state |
| Release | Independent review, required candidate CI, audits/signatures, secret scan and [release checklist](RELEASING.md) |

`verify:release` now passes its licence gate only; every other gate above remains open. The archived Pi installer at `legacy/pi/install.ps1`
has old path assumptions and is not a current installation path. Historical
[2026-10-20 installer evidence](https://github.com/Rajveerx11/neura/blob/6a63952/docs/INSTALLER_READINESS.md)
belongs to the earlier Pi candidate. It does not certify the current launcher.
