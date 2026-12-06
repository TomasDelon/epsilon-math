# Reasoning Lab reconciliation

Current delivery: [preview.10](RECONCILIATION_PREVIEW10.md) completes the implemented reconciliation and expanded source-pack practice, with native Linux/macOS verification. The owner authorized autonomous continuation; [the completion ledger](AUTONOMOUS_RELEASE_PLAN.md) governs the current status. The initial contract and incremental plan below remain preserved as history. Owner acceptance and stable-promotion gates remain explicit.

## Authority and recovered references

Owner request, 6 December 2026: selectively reconcile the existing lab with the desktop app. Solve each original exam question as a whole; do not prescribe intermediate calculation subquestions. This request authorizes implementation of isolated, installable review candidates. It is not visual approval of preview.8 or lab r6, and does not authorize stable promotion.

Read in full: private `REASONING_LAB_R6_RECONCILIATION.md`. The source archive on atlas has 81 files and SHA-256 `85670bc9ba161cf446f8758936ce5ed03d69d131f32ad87fb9655ab49c0b32ca`; ZIP CRC and all 80 manifest entries verified. Private fixtures, source handoff, raw delta and private screenshots are not publication inputs.

Verified clean references before changes:

- Main preview: `3145bcdf5de7d086c364906ad3795a886cff2b0f`, `preview/mathematical-figures`.
- Lab: `bfacb22bb300d5ee944f9dbfa3a4a32409adf040`, `experiment/reasoning-editor`.
- Stable: `d765fbd7454ff6fc3b0d675b5f41d3e407dc782c`, v0.1.2.
- New isolated worktree: `/home/tomas/Projects/epsilon-math-reconciliation`, branch `preview/reasoning-reconciliation`, based on the verified main preview.

Preview.7 remains the latest visually approved checkpoint. Preview.8 and this integration need their own review. The previous lab's 253 unit tests and 53 browser checks are standalone evidence, not Electron/macOS integration evidence.

## Reconciled contracts

| Concern | Decision |
| --- | --- |
| Navigation, course, adaptive help, scheduling, rewards, storage, updater | The main application remains authoritative. Keep the four tabs and current Skills layout. No second database or scheduler. |
| Existing activities and saved attempts | Keep every existing ID and `previewMultipart` v1 record. New whole-question work uses an explicitly distinct problem ID and versioned record through the same multipart controller and SQLite adapter. No reinterpretation or destructive migration. |
| Pedagogy | The new whole-question variant has one free response area. Intermediate steps are learner-authored. The earlier guided review fixture remains recoverable for compatibility. |
| Editor | Adapt the existing lab `reasoning-surface.mjs` and `document-editor.mjs`; scope styles and instance IDs. Preserve native invisible-quote text mode, caret, measured equals alignment, natural height and compact line feedback. Use the app's one keyboard and lifecycle. |
| Grading | Reuse the lab validators and main exact rational arithmetic. Separate final equivalence, required final form, supported transformations and completion. A correct answer cannot erase an invalid line. Matching supported equalities is not general proof/method mastery. |
| Unknown or incomplete input | Remain editable without automatic disclosure or incorrect grading. Keep explicit Self-check, Show solution and Skip. Invalid author contracts return unverified. |
| Disclosure and persistence | Commit a result before rendering committed correction. Preserve raw LaTeX; store bounded serializable assessments, not live CAS objects. Save drafts via existing navigation, Finish and graceful-close paths; do not rerender on each keystroke. |
| Evidence and aid | Preserve manual/revealed/skipped/automatic outcomes and provenance. Reviewed or supplied answers cannot become independent evidence. New review work grants no XP. |
| Dependencies | Pin Compute Engine 0.111.0 and preserve MathLive 0.111.4 / KaTeX 0.16.27. Bundle the reasoning adapter locally as ESM, retain CSP/sandbox and include licenses. No CDN or network practice dependency. |
| Sets and tables | Preserve the main exact real-set parser. Bring dynamic tables and equation curriculum integration in later reviewed steps; do not replace working broader set support. |
| Content | Only independently authored public variants in Git, CI and installers. Never import lab tasks/exercises/private course material. |

## Incremental delivery

1. **preview.9: one whole-question reasoning slice.** Public workshop derivative with original freely authored lines, required final form, optional domain declaration, bounded feedback, SQLite persistence and normal Skills entry. Use the same multipart engine with a versioned answer kind. New interaction requires owner review in installed Electron. Keep preview.8 and stable separate.
2. **Compound exercise integration.** Reuse the existing controller. Integrate sign and variation tables one at a time; user supplies interior points, signs, values and arrows. Preserve explicit Continue, history, euro units, manual explanation and supplied-fact provenance. Confirm any destructive edit of downstream work explicitly.
3. **Equation and curriculum integration.** Reuse bounded full-solution validation with existing exact sets, keeping unsupported mathematics manual. Continue the existing derivative/tangent and later exam roadmap with Stage 4 gaps recorded.

For every candidate: meaningful unit regressions, typecheck, stable 107-answer baseline, preview suites in development and the exact installed Linux artifact, macOS package CI, light/dark widths 360/640/800/1180, offline assets, privacy scan, source/hash record and separate launcher/profile. Document actual evidence and limitations. No stable publication without its separate release gates.

## Review surfaces

Unchanged surfaces are protected by regression tests: shell, Skills cards, prior guided fixture, adaptive fading, course/recall, rewards/settings and figures. The free-writing surface, invisible quotes, equality continuation, per-line status tooltips and distinction between final result and checked reasoning are new Electron interactions to review. Later dynamic tables will have separate checkpoints.

## Current status

Gate 0 completed. Gate 1 is installed for review as preview.9, source `bc99a33bad0ee425c9f65a0d4147c7cc662a6e7f`. Typecheck, 124 unit tests, the stable Electron baseline (107 MathLive answers), and all six development and exact packaged Linux preview suites pass. Native CI [47591842339](https://github.com/TomasDelon/epsilon-math/actions/runs/47591842339) passed Ubuntu 24.04 and macOS 15 for that exact source, including the installed macOS app checks. The separate atlas launcher and profile are ready. See [RECONCILIATION_PREVIEW9.md](RECONCILIATION_PREVIEW9.md) for hashes, evidence and review instructions. Visual approval remains pending; no physical Mac acceptance is claimed.


## Port inventory

- Reused from lab r6: `reasoning-surface.mjs`, `document-editor.mjs`, `validator.mjs`, `domain-declarations.mjs`, `equation-validator.mjs`; component CSS extracted and scoped. Shared exact arithmetic remains `src/renderer/math.js`.
- Added adapters: `reasoning/assessment.mjs`, public `reasoning-problem.js`, version dispatch and assessment replay inside the existing multipart model/view. The equation checker is an internal supported dependency at this checkpoint, not a new exposed curriculum activity.
- Excluded: lab shell, task/exercise registries, private fixtures, separate session controller/import-export, table components and general grading replacement.
- New contract tests: 40 public mathematical validation checks and 9 session/storage semantics checks, added to the 75 existing tests. No private lab test data imported.
- Implementation checks exposed and fixed an incompatible-record navigation trap: unavailable future records remain preserved and cannot block Finish or graceful close.
- Compute Engine is pinned to 0.111.0. Its local assessment bundle is approximately 3.27 MB uncompressed; it retains complex-esm notices. The optional @arnog/colors package is not included in the browser bundle. Existing CSP and Electron sandbox remain unchanged.

The new real Electron suite verifies native quote mode, measured equals alignment, context-aware keyboard actions, unchanged v1 drafts, navigation/close recovery, an injected native save failure and exactly-once retry, sticky assistance, explicit manual/reveal/skip paths, malformed-record exit, and 360/640/800/1180 widths in both themes. A focused Electron check corrected tooltip disclosure for true focus after pointer interaction without changing line height.
