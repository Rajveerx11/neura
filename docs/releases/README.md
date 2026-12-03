# Release inventory

Reconciled 2026-11-23 against GitHub and current source. Public source, a GitHub
draft, published artifacts, local installation and production readiness are
separate states.

| Entry | State | Scope |
| --- | --- | --- |
| [Unreleased](../CHANGELOG.md#unreleased) | Development source only | Offline OpenUI visuals. Not included in any published archive |
| [v2.6.0-rc.3](v2.6.0-rc.3.md) | Published prerelease, 2026-11-23. Source archive only | Neura's own agent loop with Work, Learn and YOLO. Durable detector receipts and restart metadata. Status bar, `!` shell commands, Work subagents and prompt redraw fix. Synthetic, non-sensitive data only. Packaging and distribution gates open |
| [v2.6.0-rc.2](v2.6.0-rc.2.md) | Superseded prerelease, 2026-11-23 | Neura's own agent loop with Work, Learn and YOLO. Durable detector receipts and restart metadata. Status bar and `!` shell commands. Synthetic, non-sensitive data only. Packaging and distribution gates open |
| [v2.6.0-rc.1](v2.6.0-rc.1.md) | Superseded draft. Never published | Earlier metadata placeholder. The original Pi candidate is historical |
| [v2.5.1](v2.5.1.md) | Latest stable release, 2026-08-09 | Historical Pi application. Not the current build |
| [v2.5.1-rc.1](v2.5.1-rc.1.md) | Historical candidate record | Earlier Pi security/reproducibility work |

`v2.6.0-rc.3` is a prerelease, not a production claim. No npm package is published. Both npm manifests remain private. See the [current changelog](../CHANGELOG.md) and [status](../STATUS.md).
Future publication follows the [release gates](../RELEASING.md).
