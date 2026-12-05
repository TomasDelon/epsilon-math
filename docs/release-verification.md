# Release verification: 0.1.0

Verified on 5 December 2026. Release source: `8bb7662bb4058d2691c4a2bd8fdc9c8341698620`.

## Native application checks

- 33 unit and integration tests passed: mathematical equivalence and incomplete input, renderer save retries, SQLite transactions/backups/import validation, and updater state handling.
- All 107 authored answers passed after an actual MathLive LaTeX round trip. All 152 authored misconception answers were rejected by the checker tests.
- The native Electron test selected a custom data directory, submitted an answer, persisted progress in SQLite, toggled sound, exported JSON, created a backup and reopened the exact state.
- MathLive's virtual keyboard opened. Page content fitted 1180px and 360px widths without horizontal page overflow.
- Practice ran with networking disabled. No remote practice-resource requests or renderer exceptions were recorded.

The release commit passed the complete [GitHub Actions run](https://github.com/TomasDelon/epsilon-math/actions/runs/47518275468):

| Runner | Result |
| --- | --- |
| Ubuntu 24.04 x64 | Typecheck, tests, native Electron interaction, AppImage build and artifact upload passed. |
| macOS 15 arm64 | Typecheck, tests, native Electron interaction, DMG/ZIP build and artifact upload passed. |

The macOS checks caught an explicit-quit lifecycle problem. It was corrected before the release. Installation on the intended personal Mac and signed macOS automatic updating remain outside this Linux release.

## Real one-button update

An isolated Linux installation started at preview version **0.0.1** and updated from the public GitHub release to **0.1.0**. This used real AppImages and the production updater, not a mock feed.

1. The test physically typed `x-1` into MathLive and submitted the answer using Check. It saved one victory, XP, a streak, sound disabled and a daily goal of 10.
2. One **Update now** click downloaded the published release and started installation. The observed states were `available`, `downloading`, `ready` and `installing`.
3. The old window closed and a new application process automatically started and survived startup.
4. The stable `epsilon-math.AppImage` path contained bytes identical to the released artifact, checked using SHA-512.
5. The pre-installation SQLite backup passed `PRAGMA quick_check` and matched the saved revision and complete state.
6. Reopening 0.1.0 preserved the data-directory path, revision, complete progress object and preferences using strict deep equality. There were no renderer exceptions.

The final harness exited with status 0. `scripts/update-e2e.mjs` preserves this reproducible test. Early harness failures concerned Xvfb focus, asynchronous polling and AppImage process tracking; they did not require a production-code change.

## Installed Linux copy

The released AppImage was downloaded again from GitHub, verified against the published SHA-256 manifest and installed under a stable per-user path with an applications-menu launcher. A packaged native launch confirmed version 0.1.0, an enabled renderer sandbox, disabled Node integration, the first-run folder screen and all 11 local reaction photos.

Personal photo payloads were checked against the public source before publication, including decoded image bytes and encoded fragments. No matches were present. Public builds include the logo and generic vector prize illustrations. Progress and personal photos are stored outside the installed executable and repository.

[Release and checksum files](https://github.com/TomasDelon/epsilon-math/releases/tag/v0.1.0)
