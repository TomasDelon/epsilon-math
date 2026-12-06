# Preview.11: answer expectations and learner usability

Date: 6 December 2026 (Europe/Paris).

Status: implemented, installed on atlas, and verified in development, the exact local Linux AppImage, native Linux/macOS preview CI and native Mac update CI. Application source: `10bab89570c690e844bd8541da8321f791fe7a03`. Owner visual acceptance, observation of an unfamiliar learner and intended physical-Mac acceptance remain separate from automated verification.

## Authorization and preserved authority

The owner asked whether an unfamiliar learner could tell when to give only a result and when to write reasoning, then authorized the proposed usability work with “let’s go.” This is an additive preview over `b2b4e9dd190ed1144297e9edabedbc21f072f2c7`. The approved four-tab shell, yellow palette, activity IDs, original question boundaries, original stable release and existing progress meanings are preserved.

The main application remains authoritative for navigation, curriculum, adaptive support, SQLite, progress, rewards and updates. No assessment model or storage schema changes were needed. The earlier automated gates established technical behavior; they did not establish first-time learner usability. The completion ledger now explicitly includes this usability checkpoint.

## Delivered behavior

| Area | Behavior in this candidate |
| --- | --- |
| Expected response | A short instruction appears before entry: final answer, final expression, formula, choice, complete set, calculations, justification, table, quantities/units or drawing. Existing authored conditions and question boundaries remain intact. |
| Reasoning | The learner sees when working is required and when a result is enough. An exam question remains complete; the instruction does not prescribe intermediate calculations. |
| Mathematical writing | Visible empty-field prompts, a words/mathematics mode cue and optional Writing tips explain Text, invisible quotes, Enter, equality continuation and symbols. This typing guidance creates no mathematical-help evidence. |
| Written explanation | Prose wraps and grows naturally. Optional Calculations reuse the existing MathLive editor within the same manually reviewed answer. Calculation-first written tasks can add an explanation. |
| Checking | Check answer, Review answer, Compare my answer and Show solution have distinct meanings. Feedback uses plain language while keeping result, final form, reasoning and presentation distinct. |
| Leaving and submitting | Save and leave preserves resumable work. Submit paper is a separate confirmed final action. Examination correction remains hidden until submission. |
| Review | Submitted prose and mathematical rows are read-only. Typing instructions and active input-mode cues are hidden on retained submissions. |
| Course language | Start here, Starting check and Your practice replace implementation terminology. Existing per-skill automatic assistance and evidence meanings remain unchanged. |

The [candidate guide](PREVIEW11_USER_GUIDE.md) describes the exact controls and response formats. The [previous reconciliation record](RECONCILIATION_PREVIEW10.md) retains the underlying curriculum, table, sketch, examination and recovery scope.

## Answer-preservation contract

Earlier unedited text answers return their original string exactly, including paragraphs, quotes and trailing spaces. Plain prose remains ordinary text. Mixed prose and mathematical rows use a small versioned representation inside the existing bounded text-answer field. Unknown, malformed and future representations remain literal text, and literal text resembling a recognized representation is escaped safely when edited.

Opening optional writing areas does not rewrite an answer. Actual edits, navigation, background saves, restart and immutable review retain the complete response. An oversized edit remains visible and editable; it fails explicitly before replacing the last confirmed saved draft. It is never silently truncated. The existing text slot is limited to 4,000 stored characters including mathematical formatting, with at most 24 calculation rows and 1,000 stored characters per row.

The reused writing surface cannot invoke automatic reasoning grading for a manual answer. Manual comparison stays manual evidence. Unsupported mathematics, arbitrary proofs and written arguments retain explicit review paths. Correct final values do not certify unsupported intermediate reasoning. No universal proof-verification claim is made.

The pinned MathLive version does not safely wrap long paragraphs in its mathematical text mode. The adapter therefore keeps a native wrapping prose field and reuses MathLive for calculations, preserving its cursor, text-mode and alignment behavior.

## Verification

| Gate | Result |
| --- | --- |
| Typecheck and unit tests | Passed; 251 unit tests, including 17 new response-contract and written-answer tests |
| Stable Electron baseline | Passed; 107 real MathLive answer round trips, SQLite persistence, settings, export/backup and reward semantics |
| Local development | All 12 preview suites passed |
| Exact local Linux AppImage | All 12 packaged suites passed sequentially; SHA-256 unchanged before and after the run |
| Preview CI | [47637374007](https://github.com/TomasDelon/epsilon-math/actions/runs/47637374007), Ubuntu 24.04 and macOS 15, success at the exact source |
| Installed Mac preview | Apple Silicon DMG verification, installed bundle identity and ad-hoc signature checks; all 12 installed-app suites passed |
| Native Mac updater | [47637373039](https://github.com/TomasDelon/epsilon-math/actions/runs/47637373039), success at the exact source; real isolated 0.1.2 to 0.1.3 fixture upgrade |
| Actual desktop installation | Exact tested Linux image initialized through the real desktop in a new preview profile, then opened as the normal review application |
| Preservation | Stable, preview.9 and preview.10 installed hashes unchanged; three protected source worktrees clean; latest stable release remains v0.1.2 |

The twelve suites are preview, adaptive, course, multipart, curriculum, reasoning, compound, exam, curriculum-complete, sketch, draft-recovery and usability. All 24 local development/packaged reports have `ok:true`, zero renderer errors and zero remote practice requests. The final CI artifacts independently retain 24 preview reports per platform, 48 total, plus each platform’s stable baseline. All pass with zero renderer errors and zero remote practice requests. Relevant local records are `test-results/preview11-local-reports.json`, `preview11-packaged-run.json`, `preview11-native-updater-ci.json` and `preview11-protected-after.json`.

The usability suite exercises actual Text/quote/Enter/Backspace interaction, unchanged help provenance, response expectations before checking, wrapping prose, optional mathematical working, native saving and restart, legacy exact-string preservation, oversized draft recovery, read-only review, cancelled exam submission and final-only disclosure. It checks light/dark layouts at 360, 768 and 1180 pixels and captures desktop and narrow screenshots. Assistant inspection covered the rendered calculation, written-answer, manual review, exam review and actual installed blank-question screens. This is not owner visual approval or observation of a first-time learner.

Native Mac update evidence confirms rejection of a forged signature without a download, rejection of a corrupt disk image before replacement, successful verified replacement and relaunch, complete SQLite state/revision and preference preservation, and recovery-backup integrity. The installed production fixture also passed the 107-answer stable regression. The stage-mac job was skipped on this preview branch; no stable release was staged or published.

### Issues resolved during verification

- MathLive parses placeholder content as mathematics. Prose prompts now use escaped text markup, preserving spaces and upright lettering without changing the saved value.
- The first keyboard-continuation test pressed Backspace before animation-frame focus reached the new row. It now waits for the actual active field; the original cancellation assertion is preserved.
- Older history tests selected every descendant summary. The new Writing tips disclosure exposed that ambiguity. Selectors now target the history's direct summary, preserving the original interaction assertions.
- Submitted answers now hide typing instructions, avoiding controls or guidance that suggest an immutable response can still be edited.

Initial failed-test logs are retained under the ignored test-results directory. No mathematical, persistence or provenance assertion was weakened to pass the suite.

## Installable candidate

- Version: `0.2.0-preview.11`.
- Source: `10bab89570c690e844bd8541da8321f791fe7a03`.
- Source tree at packaging: clean (`sourceDirty:false`).
- Application ID: `com.tomasdelon.epsilonmath.preview`.
- Preview CI and artifacts: [47637374007](https://github.com/TomasDelon/epsilon-math/actions/runs/47637374007).
- [Apple Silicon DMG and ZIP artifact](https://github.com/TomasDelon/epsilon-math/actions/runs/47637374007/artifacts/15981744980).

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Tested and installed local Linux AppImage | 128,239,439 | `5b735d31a1fd8e82e400bfeea811a94ac722b9716089e6ef7679ce6338408786` |
| CI Apple Silicon DMG | 122,986,861 | `368fb93746ee4841599a6d73eeb82ae3abd76f60e96490a38c9ff416ea2596a2` |
| CI Apple Silicon ZIP | 119,326,269 | `bd6e47b8b8621e96eb8878564fb8851b1952dbdd77c1756eb78802d5100324f3` |

The local Linux hash identifies the exact tested and installed copy. Independently built CI artifacts have their own native build records and must not be assigned this local hash.

Both Apple Silicon installers are downloaded to `/home/tomas/Applications/epsilon-math-preview.11-review/macOS/` on atlas. Their byte counts and SHA-256 digests were verified after download and again after copying to that directory. The downloaded build record exactly matches the native CI record. The outer GitHub artifact archive also matches its published SHA-256 digest. These are file-identity checks, not a claim of installation on the intended physical Mac. The aggregate CI evidence is `test-results/preview11-ci-verification.json`; installed Mac artifact identities are in `test-results/preview11-installed-mac-artifacts.json`.

Launcher on atlas: **ε-math Preview.11 (Usability review)**.

Executable: `/home/tomas/Applications/epsilon-math-preview.11-review/epsilon-math-preview.11.AppImage`.

Separate profile: `/home/tomas/.config/epsilon-math-preview-reviews/0.2.0-preview.11/preview`.

The installed app selected Sciences Po and opened the blank derivative question in the complete function study. It retained zero attempts, wins, compound submissions and course observations. The installation report and screenshot are `test-results/preview11-installed-review.json` and `test-results/preview11-installed-review.png`. The normal application was opened through `epsilon-math-preview11-review.service`.

## Remaining acceptance and release work

A learner unfamiliar with the construction should try a final-answer drill, a free calculation, a written justification and leaving/resuming an exam. The purpose is to observe whether the required response and controls are understood without an external explanation. This can be combined with owner review on the intended Mac.

Remote Desktop Commander currently exposes atlas only. Native macOS CI is distinct from installation and use on the intended learner's physical Mac. Owner visual acceptance and physical-Mac acceptance remain required before stable activation and publication, following the established review process. Previous design approvals through preview.7 are preserved, not silently extended.

After acceptance, stable promotion must activate the accepted scope, preserve or migrate applicable saved records, version and verify production packages, and complete the signed-update publication gates. The [completion plan](AUTONOMOUS_RELEASE_PLAN.md) records these remaining items. This preview does not publish private course material, the laboratory fixture, a new stable release or a production update feed.
