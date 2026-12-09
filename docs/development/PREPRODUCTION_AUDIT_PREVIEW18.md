# Pre-production audit: preview.18

Date: 9 December 2026. Scope: independently inspect preview.17, correct reproducible defects, run adversarial and regression checks, deliver a separate review package. No stable promotion or visual/physical Mac acceptance is authorized by this audit.

## Baseline

- Preview.17 application source f21b83e026c1d79c36006a343f2f14d89687a2c0. Installed Linux digest c493070b5c734a78caaf03ad85af5dd074a2a00d1e572cbf4a7233eeb80bac1c verified unchanged.
- Exact previous CI 48285465900 completed successfully on both Ubuntu and macOS.
- Stable main d765fbd7454ff6fc3b0d675b5f41d3e407dc782c remains clean and unchanged.
- No real learner records were imported, inspected, altered or uploaded in the audit. Temporary profiles and public authored material only.

## Findings and repairs

Severity is an engineering prioritization of these specific defects, not an external vulnerability rating.

| Area | Finding | Correction / verification |
|---|---|---|
| Data integrity | A native JSON export could target a managed file such as config.json. | Require JSON destination, resolve linked parents, reject protected profile/database/backup paths, nonregular files and hard/symbolic links. Electron test confirms protected configuration remains byte-identical. |
| Import robustness | File picker stat and subsequent unbounded read were separate; nonregular files and invalid UTF-8 were not explicitly rejected. | Descriptor-based regular-file check, actual bounded read, nonblocking open, strict UTF-8 decoding. Tests include FIFO, directory, byte limit and malformed UTF-8. |
| Recovery | Restoring an earlier snapshot could reuse abandoned pending timing and replay older self-review over the journal. | Restore retires prior timing; web migration retires only algebra timing. Existing recorded reviews are not regressed by replay. Clock is reset after migration/restore/reset. Native restore and targeted tests verify retained history. |
| Backup usability | Progress JSON and complete database backup were not clearly distinguished. | Settings describes the two formats explicitly. SQLite backup contains progress, journal and comments; tests reopen a standalone copy in a fresh directory. Progress JSON remains learning-only. |
| Web migration | Duplicate detection depended on object property order. | Canonical hash for new imports, compatibility with existing exact legacy hashes; test reordered keys. |
| Report reliability | A comment could be cancelled or edited while its asynchronous save was in flight; graceful close did not wait for it. | Lock controls during save, await pending report during close, protect nonempty unsent draft, permit idempotent retry even at local capacity. |
| History presentation | Manual review and partial outcomes could be shown as generic review or incorrect. | Distinguish self-checked, needs-practice and verified partial outcomes; no scoring or certification changes. |
| Export durability | Failed atomic JSON writes could leave temporary files. | Cleanup on write or rename failure; failure test confirms no leftover temporary file. |
| Scheduling | Next review could consider unknown retained exercise IDs. | Filter to the current authored algebra bank, preserving the unknown records themselves. |
| Build supply chain | npm audit reported a high-severity node-tar dependency and 11 moderate build-tool dependencies. | Pin tar 8.1.6 through npm override and lockfile, verify CJS archive create/extract contract. Subsequent scan reports zero high/critical and 11 moderate build-tool findings. No forced Electron Builder downgrade. |
| Release staging | Draft workflow could be dispatched from another non-preview branch and could omit the Mac installer. | Main-only staging and both platform artifacts required. No stable workflow dispatched. New dependency gates in preview and draft workflow. |

## Independent mathematical checks

Run `uv run --no-project --with sympy==1.14.0 python scripts/audit-exam-content.py`. Actual current source SHA-256 e1fdc5c9452720bcd96765f5505978c4367b49470d13098827358a7d860aff57. SymPy check passed on all 99 question units: authored/displayed expressions, exact domains, roots, signs, sums, tangent equations, derivative values, variation values and optimization. The restricted LaTeX converter is for the public authored bank, never untrusted learner input. This is not a universal proof validator, independent official exam prediction, or human pedagogy certification. No question content changed.

Nine new tests in release-audit.test.ts include 1,740 deterministic polynomial and interval comparisons, invalid/incomplete input, canonical migration, protected exports, bounded reads, history restoration and standalone SQLite backup reopen. Total 315 unit tests passed.

## Capacity and persistence

Run `node --import tsx scripts/audit-full-bank.mjs`. Real model with synthetic moderate-length answers: 66 topic attempts, nine submitted mixed papers (eight previous papers), 363 unique journal entries, exact pagination/export/reopen and correct archive limit. Snapshot 709853 bytes of 2097152 allowed. Native snapshot write measured 33 ms on atlas for this fixture; total model and persistence test 15864 ms. This is not a maximum-length, multi-year, or physical Mac performance benchmark.

## Security and privacy review

Reviewed main/preload trust boundary, context isolation, sandbox, no Node integration in renderer, navigation/webview/permission restrictions, connect-src none, safe MathML and text escaping, backup/revision transactions, explicit local export, encryption and key separation. The developer feedback private key remains owner-only (0600) outside repository and package. Report ciphertext is authenticated; no automatic upload or GitHub credential. The local database and backups are not encrypted at rest.

npm audit on 9 December: initial full dependency graph 1 high, 11 moderate; after tar override 0 high/critical, 11 moderate. Production npm dependency tree: 0 reported advisories. Remaining moderate findings are in the packaging toolchain (glob/minimatch and transitive dependents), not a claim that the packaged Electron/Chromium or vendored MathLive/KaTeX have zero vulnerabilities. The registry suggested an incompatible Electron Builder downgrade; do not force it. Recheck on release day and when upgrading build tools. No independent penetration test or exhaustive supply-chain audit.

## Automated verification

Typecheck, 315 unit tests, all eight development interaction suites and the original stable-mode 107 actual MathLive answer round trips passed locally. Expanded product suite verifies real legacy-format migration, protected export, exact SQLite backup contents, history/feedback preservation on restore, actual timing, encrypted output and restart. Zero renderer errors or remote practice requests in the suites. The exact candidate package and native CI status are recorded at delivery.

## Remaining release gates

1. Visual acceptance and unfamiliar-learner trial on Mariángeles' physical Mac remain external. Native CI is not a physical-device trial.
2. The accepted new functionality is still compile-time preview-gated. Stable activation, data migration through an actual upgrade, signed production feeds, both production installers and release-version metadata must be verified before stable publication. The release guard is tightened, not a promotion.
3. Full editable XCharter and outlined figure typography remains incomplete. Bounded automatic grading and explicit manual comparison remain intentional.
4. Eleven moderate build-only dependency findings remain; recheck, assess compatibility and resolve or explicitly accept before production.
5. The local journal is not a complete portable JSON restore; use the verified SQLite backup for all local records. The manual backup-recovery procedure must be included in the eventual user guide. No automatic encrypted GitHub upload, multi-year load benchmark, formal accessibility certification, or guarantee that all possible bugs are absent.

## Delivery checkpoint

- Application source: `06af9712ce7e381c0eda05b0fb4e0b2eb8ad066f` (clean packaged tree).
- Linux artifact: `epsilon-math-preview-0.2.0-preview.18-linux-x64.AppImage`, 128682204 bytes; SHA-256 `6ca7594731909db2bbaae620f5497dcc89e0ed72507bd3cb92f5de9e50f324dd`. Installed digest matched.
- All eight packaged Linux suites passed against the exact artifact (156.14 s): product activity, Sciences Po, preview, adaptive, multipart, reasoning, compound, draft recovery. No renderer errors or remote practice requests.
- Separate preview.18 review launcher installed on atlas; running user service verified. No learner data migrated into that profile.
- CI [06af971](https://github.com/TomasDelon/epsilon-math/actions/runs/48375539672) observed at 2026-12-09T18:39:56.853Z: preview (ubuntu-24.04) in_progress; preview (macos-15) in_progress. This is an observed checkpoint, not a promise of eventual success.
- Stable remains unchanged. Physical Mac acceptance and production activation are still pending.
- Machine-readable local evidence: `test-results/preview18-delivery.json`.
