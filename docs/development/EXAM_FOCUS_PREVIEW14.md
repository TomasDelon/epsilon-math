# Preview.14: Sciences Po exam preparation

Date: 6 December 2026 (Europe/Paris).

## Authorization and baseline

The owner approved implementation of the exam-focused plan with “Do it”. This authorizes implementation, verification, an isolated installer and CI. It does not record visual acceptance, a physical Mac trial or stable publication.

Baseline: `d830e06` on `preview/reasoning-reconciliation`, application source `af6fda6`. The protected stable checkout remains `d765fbd`; the earlier preview and Reasoning Lab references remain unchanged. The earlier preview.13 CI run 47657938871 subsequently passed Linux and macOS. Its delivery note saying “in progress” describes the earlier delivery time, not the current result.

The main application continues to own navigation, persistence, the adaptive policy, progress, rewards and updates. This change reuses the reconciled MathLive editor, bounded validators, written-answer format, dynamic tables and examination model. It introduces no cloud service or second learning scheduler.

## Approved preparation scope

The privately recovered examiner materials were audited before this implementation. The newer owner instruction explicitly excludes multivariable work, even though a broader older revision document included it. No statement about official final timing, marking or permitted aids is inferred from a different assessment.

| Topic | Complete editorial question units | Practice coverage |
| --- | ---: | --- |
| Sequences | 4 | Arithmetic/geometric nature and d/r, recurrences, terms and sums, variation/bounds/convergence |
| Quadratics | 4 | Three complete discriminant/roots/sign questions and a related inequality |
| Reference functions | 9 | Four domains, four equations/inequalities and one affine function question |
| Differentiation | 8 | Polynomial, basic, product, quotient, root, exponential, logarithmic and mixed structures |
| Tangents | 3 | Polynomial, logarithmic and exponential contexts |
| Function study | 5 | The original derivative/sign/variation/optimum/interpretation question boundaries |

There are 33 editorial units per form. This is not an official question count or marking scheme. A and B provide 66 available practice units. C provides a separate 33-unit mixed paper. These are bounded alternatives, not a requirement to complete 99 exercises.

All variants are independently authored. Private worksheet wording, original coefficients, private PDFs and the Reasoning Lab fixture are absent from Git, CI and installable assets. Sequence notation uses d for common difference and r for common ratio.

The complete historical 62-skill / 710-activity registry remains available for record validation. Out-of-scope skills do not enter new exam recommendations, scoped diagnostics, remediation queues or preparation progress. Foundational skills are targeted support, not another curriculum to finish.

## Learner flow

The four main tabs, approved yellow accent, theme controls and original algebra channel remain in place.

- Home presents six direct topic choices, Continue/Start practice, Choose and Exam practice.
- Choose offers a searchable list of complete questions, using meaningful titles rather than internal skill IDs.
- Topic practice opens immediately. A/B switches preserve both versions independently. Ordinary navigation never checks, skips or deletes an answer.
- A complete question is checked as a unit. The learner writes calculations freely rather than filling artificially imposed method steps.
- Written calculation questions open their MathLive working area immediately. Words can be added in the same mathematical editor or through the prose area. Justification questions start with prose.
- Each question states whether calculations, justification, a table or quantities are expected. Mathematical placeholders remain blank.
- After three complete questions reviewed in one visit, Finish for now becomes the primary action. Continuing is optional; the learner can leave earlier.
- The forward action stays on the right, with preceding secondary controls. The exam's 33-question navigator is collapsed until requested.
- Earlier component examples are retained in Settings > Practice archive. They do not occupy Home or the current exam topic list.

Whole exam mode withholds hints, correctness and corrections until final submission. The optional timer never submits or deletes work. The current offered paper uses held-out form C; older saved paper identities remain readable through the historical registry.

## Persistence and validation contracts

### Existing records

Original exam v1 and compound/adaptive records retain their prior assessment semantics. The legacy exam registry retains its original order and identities. The active exam selector is a separate scope-filtered list.

Two new assessment capabilities are opt-in properties of new authored questions:

- `authored-final-expression-v2`: retain the bounded final-expression report, including unverified reasoning. Old final-expression records replay as before.
- `quantities-v2`: return explicit correctness for each number-and-unit pair only after both comparisons are supported. Old quantity reports retain their original serialized shape.

No existing task is silently assigned a new answer format or changed solution.

### Topic records

Topic practice uses exam record version 2 with `mode: practice`, a per-question result or null, check timestamps, and sticky pre-check support levels. A bounded collection, `previewTopicPractice`, retains all twelve A/B papers within the normal application snapshot and SQLite save flow. It is not a second store.

A successful check locks only that question's original answer. Other questions remain editable. Incomplete or unsupported input does not silently consume a variant: ordinary checking leaves it editable and offers an explicit comparison action. The pre-comparison message does not disclose mathematical correctness. Explicit comparison can retain an unverified submission and reveal the correction without manufacturing a grade.

New records validate raw answers, assessment replay, timestamps, content versions, domains, supported fields and collection size. Invalid or oversized saves fail visibly while preserving the previous committed state; no silent truncation occurs. Background saving retains the existing revision/race/undo coordination.

### Assistance and evidence

The existing main `courseSupport` policy determines automatic help per skill. It fades 2 to 1 to 0 after appropriate fresh success and increases after repeated difficulty. Repeated self-review may reduce displayed support but never establishes automatic independent success.

The maximum help already seen for an editable question cannot decrease on re-entry. Supplied earlier corrections count as support for dependent function-study and quadratic-inequality questions. A later correction does not retroactively downgrade an already submitted independent answer.

Focused remediation contains at most four unseen items and stops after a fresh independently correct target execution. Remaining unattempted variants are released without skips or credit. There is no compulsory diagnostic before choosing a complete question.

Rewards and the original algebra progress are unchanged. The exam view gives no overall grade or XP. The Home figures describe actual practice, explicitly distinguishing automatic checks from the learner's own review; they are not readiness percentages.

## Correction and feedback

Corrections are question-specific and compact: the necessary calculation, domain or unit conditions, then a short conclusion. Longer criteria remain available for written comparisons. No unrelated variable is calculated merely because a template contains it.

| State | Presentation | Meaning |
| --- | --- | --- |
| Correct without help | Green, check icon and text | Requested answer verified within its supported contract |
| Correct with help | Amber, check icon and text | Correct answer with recorded assistance |
| Partly correct | Amber, mixed icon and text | Explicit true and false field checks, never invented partial marks |
| Incorrect | Red, cross icon and text | A supported comparison found an error |
| Review required | Blue-gray, question icon and text | Unsupported reasoning or an answer requiring manual comparison |
| Unanswered | Neutral, circle icon and text | No submitted answer |

Color is never the only signal. No correctness colors appear while typing. A correct final expression is not presented as a verified proof. Unsupported transcendental, multi-output and general written reasoning remain explicit review paths.

Submitted paper totals are available in a collapsed native results disclosure, so they do not push every individual correction down the page.

New mixed-paper tables use their own authored domain, symbol and correction facts. They never inherit a different question's bounds. Table point glyphs must align with the associated zero/sign/value cells in both editable and submitted states.

## Typography boundary

The original XCharter Math OTF remains bundled with its license and OpenType MATH table. Native MathML uses it. Its SHA-256 is `0bf1886dc28316ac14a04d053036382051c4b85083e5913c02c8d9a9a3e67688`.

MathLive 0.111.4 has specialized KaTeX glyph families and matching fixed metric tables. Its documented text-family setting and fonts-directory relocation do not substitute a different mathematical layout system. Outlined SVG figure labels are paths, not live font text. No unverified CSS override has been applied.

Full editable XCharter typography remains unfinished. Replacing the editor's metrics or layout engine is outside this focused exam candidate. This limitation must remain visible in delivery claims.

Primary references: https://mathlive.io/mathfield/guides/customizing/ and https://mathlive.io/mathfield/api/. Prior interaction research and its bounded application are recorded in INTERACTION_PREVIEW13.md.

## Verification plan and evidence

The source audit and implementation are distinct from an owner's visual approval or a first-time learner trial.

1. Independently audit all 99 original units and render every mathematical string with the bundled renderer.
2. Test scope exclusion, legacy record preservation, automatic help, short remediation and released reservations.
3. Test topic collections, exact draft recovery, per-question locks, supplied-context provenance, explicit comparison and old report replay.
4. Exercise every A/B question and all C questions in actual Electron, plus old exact-set MathLive round trips.
5. Check native SQLite saves, navigation/restart recovery, no premature feedback, semantic colors, table glyph alignment, rightmost actions, themes, narrow/desktop layouts and offline operation.
6. Retain the component interaction suites through the real Settings archive. The old 62-skill-menu UI expectations are superseded by the new scope test; the underlying old content and model tests remain.
7. Verify the unchanged stable channel, package the exact preview source, and rerun the current interaction suites on that exact AppImage.
8. Run exact-source Linux/macOS CI and native Mac updater verification. Record the installer hashes and source IDs.
9. Owner review and the intended physical Mac trial remain actual human/device checkpoints. Stable publication follows those acceptance gates.

### Evidence before final packaging

- Content tests: 99 unique units, stable identities, valid blank records and explicit review boundaries.
- Independent mathematics audit: 57 records checked with SymPy/direct enumeration and 42 further units checked manually; no mathematical discrepancies found.
- All 294 authored mathematical strings rendered. A concatenated LaTeX command error was found and corrected before delivery.
- Legacy default quantity reports and exam v1 replay remain byte-for-byte compatible in regression fixtures.
- The first live run found the primary-action ordering and table-glyph alignment problems. These failures are retained in the test logs; passing final checks must supersede them explicitly.

### Local release-candidate verification

Typecheck and all 295 unit tests passed. The unchanged stable build passed its original 107 actual MathLive answer round trips. All seven current development Electron suites passed: preview components, adaptive assistance, multipart, free reasoning, compound, draft recovery and Sciences Po. The final Sciences Po rerun includes the collapsed results disclosure.

The new suite mounted all 99 question views through visible navigation and round-tripped all 128 historical exact-set answers through actual MathLive. It verified A/B help fading, answer preservation, manual-review separation, final-only C feedback, actual glyph alignment, semantic color states, four widths, two themes, offline use and zero renderer errors. Independent mathematics and content rendering checks remain distinct evidence.

The draft-recovery fixture now asserts actual quoted text and text mode after waiting for MathLive focus. An explicit cursor movement establishes its undo group before subsequent typing. All original live-node, selection, keyboard, native SQLite, save-race, retry and SIGKILL checks remain. Earlier failures are retained; they are not current passing results.

Read-only release review found no new private source payloads, database files or fixture copies in tracked content or packaged renderer assets. Main/preload/native code, stable manifests, build script and SQLite contracts are unchanged. Opt-in report policies preserve legacy replay.

Installer hashes, exact source IDs and cross-platform results are appended after actual completion.

## Exact Linux review delivery

- Version: `0.2.0-preview.14`.
- Clean application source: `0e4366d0930cbfe6289d8015ef19651191f42398`.
- AppImage: `epsilon-math-preview-0.2.0-preview.14-linux-x64.AppImage`.
- Size: `128665647` bytes.
- SHA-256: `ac64d9e11fe186c9a0443c392c1425190b5b6d053446ccec670eb11832a0d8d6`.
- Local package record has `sourceDirty: false`; the installed copy's size and digest match.

All seven suites passed against this exact AppImage: Sciences Po, preview components, adaptive assistance, multipart, free reasoning, compound and draft recovery. The final package run includes the collapsed Paper results behavior, all 99 question views, 128 historical MathLive set round trips, assistance provenance, raw-answer recovery, final-only C feedback, actual table glyph alignment, four widths, two themes, offline checks and zero renderer errors. Aggregate: `test-results/preview14-packaged-verification.json`.

The review install is `/home/tomas/Applications/epsilon-math-preview.14-review/epsilon-math-preview.14.AppImage`. Its launcher is **ε-math Preview.14 (Sciences Po exam review)**. The actual installed app was opened on the user's desktop, configured through its normal first-run UI, and verified as packaged version 0.2.0-preview.14 with six topic cards and the four existing tabs. It was then reopened as a normal persistent desktop process. The isolated data profile is `/home/tomas/.config/epsilon-math-preview-reviews/0.2.0-preview.14/preview`; no existing study profile was opened. Evidence: `test-results/preview14-install.json` and `preview14-installed-review-home.png`.

The previous preview.13 installer digest remains `eba803f8bdd5790e2f94b64c2f26635c670ff7100ef4cc23e3524a601293cfb7`. Stable checkout remains `d765fbd7454ff6fc3b0d675b5f41d3e407dc782c`, and the earlier preview checkout remains `3145bcdf5de7d086c364906ad3795a886cff2b0f`. No stable release or update feed was changed.

## Verified macOS preview delivery

[Preview CI 47693366440](https://github.com/TomasDelon/epsilon-math/actions/runs/47693366440) completed successfully on Linux and macOS at the exact clean application source. The macOS job verified the DMG, copied the app from that image, checked its signature, arm64 architecture, separate preview bundle identity and absence of a stable update feed, then ran all seven suites on the installed app. All seven development reports also passed. The stable report retained all 107 actual MathLive round trips. Retrieved JSON reports have zero renderer errors and zero remote practice requests.

[Download the Apple Silicon macOS review package](https://github.com/TomasDelon/epsilon-math/actions/runs/47693366440/artifacts/16006725076). The CI artifact contains both the DMG and ZIP plus its package record. CI artifacts are retained for 14 days; the source commit and release records remain in Git.

| File | Bytes | SHA-256 from the native CI package record |
| --- | ---: | --- |
| `epsilon-math-preview-0.2.0-preview.14-mac-arm64.dmg` | 123406814 | `d7969b67cbe58f9238529d1ccc2d183e193910acc53fd1662393231a456b78ee` |
| `epsilon-math-preview-0.2.0-preview.14-mac-arm64.zip` | 119722328 | `d5f50087d94fd8dcfff17457d3f81470179bbaf4cda10e663f06d9505e31e225` |

These hashes were read from the completed native CI packaging output. The binaries were installed and tested on that runner. An optional full copy to the Linux computer was cancelled because of slow transfer; no completed local Mac download or local rehash is claimed. The small verification artifacts were retrieved and independently inspected. Records: `test-results/preview14-ci-macos-package-record.json`, `preview14-ci-macos-verification.json`, `preview14-ci-final.json` and `preview14-ci-macos/`.

The review app is ad-hoc signed and not notarized. This candidate uses the separate `com.tomasdelon.epsilonmath.preview` identity. First installation and normal use on the intended learner's physical Mac remain an acceptance gate.

## Native Mac updater evidence

[Updater CI 47693373556](https://github.com/TomasDelon/epsilon-math/actions/runs/47693373556) completed successfully at the exact application source above. It built real signed fixture apps for 0.1.2 and 0.1.3, rejected a forged manifest signature without downloading an image, rejected a corrupt DMG before extraction, performed a verified atomic replacement and restart, retained the full SQLite state and preferences, and verified recovery-backup integrity. The separate installed production fixture also passed the stable suite. These fixture version numbers are test inputs, not a published stable update.

The `stage-mac` job was skipped on the preview branch. Evidence was retrieved into `test-results/preview14-ci-mac-update/`. This was a native Apple Silicon runner, not the intended learner's physical Mac.

## Acceptance boundaries

The owner authorized this implementation with “Do it”. This is not recorded as visual acceptance of preview.14. Automated verification and assistant screenshot inspection do not substitute for that judgment.

Remaining external acceptance gates are visual review of this concrete candidate and installation/use on the intended learner's Mac. Full editable XCharter remains the documented typography limitation. Stable activation and publication require the previously established acceptance gates and a separately verified production build. No general proof-verification or official-exam-readiness claim is made.
