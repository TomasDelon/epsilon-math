# Development status

## Learner usability checkpoint, preview.11

The owner asked whether an unfamiliar learner could understand the required response, then authorized the usability work with “let’s go.” Preview.11 adds explicit response expectations, discoverable writing controls, wrapping prose with optional mathematical working, clearer correction language and distinct save/submit actions. Original question boundaries, IDs, manual/independent evidence and the approved application shell are preserved.

Application source `10bab89570c690e844bd8541da8321f791fe7a03` passes typecheck, 251 unit tests, the original 107-answer stable baseline, and all 12 development and exact packaged interaction suites. [Preview CI 47637374007](https://github.com/TomasDelon/epsilon-math/actions/runs/47637374007) passes Linux and native macOS, including installed-app checks. [Native Mac updater CI 47637373039](https://github.com/TomasDelon/epsilon-math/actions/runs/47637373039) also passes. The exact local Linux image is installed and open on atlas with a new zero-attempt profile. This extends the earlier technical checkpoint with verified learner-facing improvements. Owner visual acceptance, an unfamiliar learner trial and use on the intended physical Mac remain separate gates. See [the usability record](USABILITY_PREVIEW11.md), [the candidate guide](PREVIEW11_USER_GUIDE.md) and [the completion plan](AUTONOMOUS_RELEASE_PLAN.md).

## Autonomous reconciliation checkpoint, preview.10

The owner authorized autonomous completion on 6 December 2026. Development now proceeds through the remaining implementable work without repeatedly asking to begin another preview. This does not invent visual approval, physical-Mac acceptance or permission to publish an unaccepted stable release. The preserved chronological milestones below remain evidence of their respective earlier candidates.

The current source implements the complete reusable compound flow, dynamic sign/variation tables, revision history, free-answer examination sessions, source-grounded curriculum expansion, real graph-reading assets, a bounded sketch input and background draft persistence. The main shell, existing adaptive/course engine and SQLite store remain authoritative. The source-pack catalogue totals 62 skills, 710 original activities and 87 recall objectives. Unsupported mathematics remains explicit review, and manual work does not become independent mastery.

Final candidate source `9b6a2d2e6508268df0331dbca6b4a0378f70043a` passes typecheck, all 234 unit tests, the original 107-answer Electron baseline and all eleven development/exact packaged preview suites. [CI 47600887298](https://github.com/TomasDelon/epsilon-math/actions/runs/47600887298) passes Ubuntu and native macOS, including installed-app checks; [native updater CI 47600904843](https://github.com/TomasDelon/epsilon-math/actions/runs/47600904843) also passes. The separate atlas review copy is installed and running with a new zero-attempt profile. See [the autonomous plan](AUTONOMOUS_RELEASE_PLAN.md), [preview.10 delivery record](RECONCILIATION_PREVIEW10.md), [curriculum coverage](CURRICULUM_STAGE5.md), and [using the candidate](PREVIEW10_USER_GUIDE.md). No new stable release or owner acceptance is claimed here.

## Earlier reconciliation checkpoint, preview.9

Current integration branch: `preview/reasoning-reconciliation`, isolated from the unchanged `preview/mathematical-figures` reference at `3145bcdf5de7d086c364906ad3795a886cff2b0f`. The owner asked to reconcile the existing Reasoning Lab r6 with the main product, preserving its code rather than rebuilding the feature. Full contract, recovered references and incremental gates: [RECONCILIATION.md](RECONCILIATION.md).

The first candidate adds one whole-question public derivative response using the existing lab editor, bounded symbolic checker, shared MathLive keyboard and main SQLite multipart state machine. Existing v1 records, activity IDs, curriculum, adaptive help, rewards and stable channel remain authoritative. New v2 work is stored separately as `previewReasoning`; raw LaTeX, final/form/step assessment and sticky feedback assistance are preserved. Unsupported work stays editable with explicit review.

Delivered preview.9 from exact source `bc99a33bad0ee425c9f65a0d4147c7cc662a6e7f`. Typecheck and all 124 unit tests pass; the original stable-channel Electron suite passes all 107 real MathLive round trips. All six development and exact local packaged Linux suites pass, with no renderer errors or remote practice requests. Native CI [47591842339](https://github.com/TomasDelon/epsilon-math/actions/runs/47591842339) passed Ubuntu 24.04 and macOS 15 at that source, including macOS packaging, verification and installed-app checks. The separate atlas review copy is installed and running with its own profile. [Delivery record and review route](RECONCILIATION_PREVIEW9.md). No visual approval or physical Mac acceptance is recorded for preview.9. Preview.8 remains pending its own visual review, with its exact Linux/macOS CI rechecked successful (47586763554, source e6a40829d2fb596f65c177682e2e5adf9bd726f8).

Dynamic tables and the complete free-response compound exercise are the next separately reviewable integration, followed by bounded equation curriculum wiring and the existing academic roadmap. The preserved chronological milestones below describe earlier candidates.

## Current checkpoint

Baseline: stable v0.1.2, commit `d765fbd`. Work branch: `preview/mathematical-figures`. Previous candidates: `0.2.0-preview.1` (`7ef9366`) and `0.2.0-preview.2` (`294f86d`). Approved figure candidate: `0.2.0-preview.3`, source `4b03a3607bdcc72af80492e103f227a006aeb450`, verified and visually approved on 2026-12-05; stage 2 authorized.

[Published preview.3](https://github.com/TomasDelon/epsilon-math/releases/tag/v0.2.0-preview.3) includes the Linux AppImage, Apple Silicon DMG/ZIP, exact build records and verification evidence. All six uploaded assets matched their local SHA-256 digests. It is a prerelease; GitHub's latest stable release remains v0.1.2.

Stages 0 and 1 have a working preview. Preview.2 corrected question-stage answer disclosure: all three fixtures show expression and input first, with graphs disclosed only after Check produces feedback or explicit Show solution. Actual use of preview.2 revealed a vertical scrollbar and crowded lines in the solution. Preview.3 addresses that layout with separate block steps, 16 px spacing and natural content height. The visible changes exist only in the preview channel. Preview.3 has explicit visual approval; no stable promotion has occurred.

### Implemented

- Separate application identity, profile, browser session, fixed data folder and Linux launcher.
- Compile-time preview channel; all stable update entry points and Mac boot confirmation disabled in previews.
- Preview storage rejects external directory selection and symbolic/hard-linked database aliases.
- Three real-engine SVG figures, each with question/correction and light/dark variants, including embedded mathematical glyphs.
- Actual practice-card review, MathLive keyboard, exact fraction checking, equivalent point-slope tangent answers and unscored feedback. Question-stage graphs were removed in preview.2; preview.3 corrects solution spacing and scrolling.
- Original bank, mastery, reward thresholds and data model retained.
- Reproducible candidate packaging, Linux/Mac CI and regression/preview interaction tests.

### Evidence

- Baseline Linux run: 38 unit tests passed and native Electron E2E passed, including 107 MathLive answer round trips, restart persistence, backup/export, settings and narrow layout.
- Recovered engine: 11 upstream core/geometry tests passed in an isolated copy. Canonical source unchanged.
- New figure generation: byte-identical regeneration, mathematical invariants and local-only SVG checks passed.
- Candidate packaging and integrated UI verification: see attached CI results and per-platform `preview-record`/`preview-e2e` artifacts for the exact built commit.
- Preview.2 (`294f86d`) passed Linux development and packaged interaction tests. Development checks included 48 unit tests, type checking and native Electron interactions, with no graph requests before a valid submission and correction graphs after the calculation.
- Preview.2 [run 47540644518](https://github.com/TomasDelon/epsilon-math/actions/runs/47540644518) passed Linux. The installed Mac test failed when it checked the keyboard's accessibility state before the asynchronous geometry notification. Preview.3 waits for both keyboard visibility and the accessibility state, with a bounded timeout.
- Preview.3 passed [Linux and macOS CI run 47541301141](https://github.com/TomasDelon/epsilon-math/actions/runs/47541301141), including 48 unit tests per platform, the original application, development and packaged previews, both themes and widths of 360, 640, 800 and 1180 pixels. New checks measure solution scroll sizes, mathematical content bounds and at least 15 px between mathematical steps.
- The exact Linux AppImage was additionally tested, installed and opened on the owner's desktop. Before/after checks preserved the stable binary, configuration, local photos and both study progress snapshots. The Mac DMG, arm64 identity, ad-hoc signature and installed application passed on the GitHub runner.
- Owner design review: preview.1 and preview.2 require changes; preview.3 approved on 2026-12-05. No claim of physical Mac acceptance or Apple notarization.

### Independent content preparation

A private authoring audit confirms 62 skills and 195 source items, all initially manual-graded. Eight structural checks and 178 selected symbolic checks passed, covering selected computational claims in 151 items. This is not a full verification of every prose explanation, domain or figure. Integration must clarify sequence starting indices, supply item-specific prerequisites, split compound recall prompts and add reserve variants. The reports and source materials remain private.

Fresh distribution and quotient-rule variants have been prepared and independently checked for the next stage. They are not yet shipped or treated as learner evidence.

## Accepted planning supplement (2026-12-05)

The context calibration clarified that the Mac upgrade was exercised with two real packaged apps, an ephemeral signing key and a local test server; the public production channel and signed manifest were verified separately. This was not an upgrade on the intended learner’s physical Mac. The renderer has reusable modules, but much learning logic is still in app.js; do not assume a fully separated pedagogical engine.

A multi-part examination exercise requirement is now recorded as stage 3A, before broad curriculum import and after the current figure review and adaptive foundations. See [MULTIPART.md](MULTIPART.md). One active subquestion, independently authored detailed correction, Continue-controlled expandable history, correct intermediate facts with provenance, semantic table/unit inputs, explicit written self-check and resumable separate evidence are required. No implementation, testing, scoring approval or visual approval of this new surface has occurred. The private source example remains outside public Git.

## Stage 2 implementation checkpoint

Owner explicitly approved preview.3 (`4b03a36`) on 2026-12-05 and authorized stage 2. A finite stage 2 lesson is implemented in the review branch; [ADAPTIVE_LESSON.md](ADAPTIVE_LESSON.md) describes the scope and limitations. Initial Linux development testing passed the 48 existing plus 5 new unit tests, original stable Electron test (107 MathLive round trips), figure preview and adaptive preview interaction suite. Initial adaptive E2E exposed a keyboard focus/timing failure; preserving MathLive focus on pointerdown and reattaching the keyboard geometry listener corrected it. Delayed review was tested using simulated elapsed time. The new candidate must pass final local and packaged verification; Mac CI and new visual approval are pending. No new stable publication.

## Next checkpoint

Preview.5 approved. Stage 3 course selection, diagnostic and recall queue are implemented in the review branch; [COURSE.md](COURSE.md) documents the scope. Preview.6 approved. Stage 3A first multipart function-study exercise is implemented; see MULTIPART.md. Preview.7 approved; proceed with progressive stage 4 curriculum integration. Keep stable unchanged.

## Stage 2 local review delivery (2026-12-05)

- Candidate: 0.2.0-preview.4, exact clean build source 35139aa831415639c2bdb6b2a544004302ce7bad.
- Linux x64 AppImage: 127189742 bytes; SHA-256 881c0781633f1d93e87fbcb86ac25e17d4cc11a0f76a11a2d2c1a491db4c4f10.
- Typecheck and 53 unit tests passed (48 baseline + 5 new). Stable development E2E passed all 107 authored MathLive round trips; figure and adaptive development E2E passed. Exact packaged Linux AppImage passed both figure and adaptive E2E, with zero renderer errors and zero remote practice requests. The adaptive test uses isolated fixtures and simulated elapsed time for delayed eligibility. The initial keyboard timing/focus failure was corrected and the new development and packaged checks passed. Correction screenshot at 360 px inspected. Test evidence is in test-results/e2e.json, preview-e2e-{development,packaged}.json, adaptive-e2e-{development,packaged}.json and the packaged record in release-preview/preview-record-linux-x64.json.
- Installed a separate review copy at ~/Applications/epsilon-math-preview.4-review/epsilon-math-preview.4.AppImage; launcher is ε-math Preview.4 (Adaptive lesson review). Actual process and renderer confirmed running in ~/.config/epsilon-math-preview-reviews/0.2.0-preview.4/preview. Existing approved preview.3 binary digest remains 81d811cd56d536c479caa856760dd696e29704924f3c94ac488f660a532538d1. Stable checkout main remains d765fbd. No existing study profile was opened by the review copy.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47563447196 (Linux and macOS subsequently confirmed successful for source 35139aa). No new GitHub release or stable promotion.
- Review instructions: open the separate review app, complete its own first-run Open preview if needed, select Home > Adaptive lesson > Open lesson. Try guided and independent interactions, input, feedback, and support. This is the actual installed Linux app, not an image or visual approval. Stage 2 visual review is pending. Stage 3 and 3A remain planned.

## Stage 2 review feedback and preview.5 implementation (2026-12-05)

Owner requested the three changes recorded in DESIGN_APPROVALS.md. Preview.4 CI passed on Linux/macOS, but its design was not approved. Preview.5 implements automatic per-skill rule/example support (2→1→0, escalating after repeated difficulties), compact short equalities and normal Skills-grid navigation. New adaptive test items are independently authored and unscored. Existing 107-item bank, progress and figures remain intact. Initial local checks passed 55 unit tests, typecheck, adaptive Electron development E2E and figure Electron development E2E; packaged verification and owner review are separate gates. See ADAPTIVE_LESSON.md for policy and limits.

## Stage 2 corrected local review delivery (2026-12-05)

- Candidate: 0.2.0-preview.5, exact clean build source d84d5b5356fa5104ef553097c00339a05d666828.
- Linux x64 AppImage: 127189698 bytes; SHA-256 9d0194027dc1a8653e77f5431079e750c8b6d33bae41dd02db00123897acf88e.
- Typecheck and all 55 unit tests passed (48 baseline + 7 adaptive). Original stable development Electron E2E passed all 107 authored MathLive round trips. Both development and exact packaged Linux figure/adaptive suites passed. Tests exercised the normal Skills grid, absence of separate feature panels/help toggles, compact one-line example, per-skill support fading 2→1→0, escalating 0→1→2 and fading again with fresh variants, bounded repair, domain restrictions, explicit self-check, delayed eligibility, persistence, four widths/two themes, original progress isolation, zero renderer errors and zero remote practice requests. Delayed eligibility was tested with simulated elapsed time. The 360px dark-mode help screenshot was visually inspected.
- Separate local review install: ~/Applications/epsilon-math-preview.5-review/epsilon-math-preview.5.AppImage; launcher ε-math Preview.5 (Automatic assistance review); isolated profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.5/preview. Process and renderer confirmed active. Preview.3 and preview.4 installer digests preserved; stable main remains d765fbd. Review data was not copied from the original profile.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47568651213; Both Linux and macOS jobs subsequently confirmed successful. No new public preview release, stable publication or visual approval claimed.
- To review: complete first-run setup if needed, then select Home > Skills > Distribution & derivatives (Test skill). The figure fixtures are under Quadratics, Geometric sequences and Tangents. The current finite test skill implements automatic support; generalization across the full curriculum and original bank is a later integration gate. Stage 2 design remains pending review; stages 3 and 3A have not begun.

## Stage 2 approval and stage 3 authorization (2026-12-05)

Owner approved preview.5 (`d84d5b5`) in the actual app. Verified live CI 47568651213: success on Ubuntu 24.04 and macOS 15, exact source `d84d5b5356fa5104ef553097c00339a05d666828`. Installed Linux digest matches the record. No physical Mac acceptance or stable publication claimed. Proceed with a bounded course-selection, diagnostic and recall slice; preserve approved adaptive UI and Skills navigation.

## Stage 3 implementation checkpoint

Preview.6 adds a minimal course selection, 44 independently authored items for three skills, independent diagnostic/skip, per-skill automatic support, atomic recall topics, deterministic short-session queue, fresh delayed reviews and persisted course progress using the existing renderer and SQLite store. It preserves preview.5 behavior, the original algebra practice and reward semantics. Initial local typecheck, 62 unit tests, original stable E2E (107 MathLive round trips), figure, adaptive and course development E2E passed. Course evidence is not a readiness percentage. Final packaging/platform verification and owner review remain pending. No stage 3A implementation or bulk import.

## Stage 3 local review delivery (2026-12-05 / 06 Europe/Paris)

- Candidate: 0.2.0-preview.6, exact clean build source e4987decdb2fececbe2c3b6c7f7123872a90d4ca.
- Linux x64 AppImage: 127197919 bytes; SHA-256 c382eb484635fb05c48349b6678b8b5bcfa5c34edcae36fd18f261690d6a3084.
- Typecheck and all 62 unit tests passed (48 baseline, 7 adaptive and 7 course tests). Original stable development Electron E2E passed all 107 authored MathLive round trips. Figure/adaptive/course E2E passed in development and the exact packaged Linux AppImage. Course tests verified normal selection and Skills layout, diagnostic passed/failed/skipped states without premature disclosure, direct access without prerequisite completion, automatic support, switching and restart of saved feedback, separate formula and condition recall, due fresh variants using simulated elapsed time, two themes/four widths, unique observations, unchanged original progress, no renderer errors or remote practice requests. A real narrow dark course screenshot was inspected. Full test results in test-results/*-e2e-{development,packaged}.json, original e2e.json and release-preview/preview-record-linux-x64.json.
- Separate local review install: ~/Applications/epsilon-math-preview.6-review/epsilon-math-preview.6.AppImage; launcher ε-math Preview.6 (Course review); isolated profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.6/preview. Approved preview.5 digest unchanged; stable checkout main remains d765fbd. No existing learner data was copied.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47580350620 (Linux and macOS subsequently confirmed successful). No new public preview release, stable publication or visual approval claimed.
- To review: complete first-run setup if needed, select Sciences Po from the Home course selector, then Start diagnostic, Choose or a skill. Course progress distinguishes objective diagnostic, execution, atomic recall, method choice, and delayed checks. The 44-item course slice has only three adaptive skills and separate earlier review fixtures; it does not cover the complete examination curriculum. Review stage 3 before beginning stage 3A.

## Stage 3 approval and stage 3A authorization (2026-12-06)

Owner approved preview.6 (`e4987de`). Live CI 47580350620 passed Ubuntu 24.04 and macOS 15 at the exact source commit; Linux installed SHA-256 confirmed. Reopened the private multipart proposal. Implement one independently authored analogous function-study problem; keep original worksheet private. No physical Mac acceptance or stable promotion claimed.

## Stage 3A implementation checkpoint

Preview.7 implements one unscored independently authored five-question function-study exercise. Exact semantic grading, detailed corrections, Continue-controlled expandable history, correct facts with provenance, manual written self-check and transactional resume. The original professor exercise remains private. All 69 unit tests, typecheck and local development interaction checks passed. Initial layout and multi-field keyboard issues found by tests were corrected. Fresh follow-up variants, full course import, stable scoring and visual approval remain separate gates. See MULTIPART.md.

## Stage 3A local review delivery (2026-12-06)

- Candidate: 0.2.0-preview.7, exact clean build source cdef873467d7cc140df6b6003329b3ba6158a15b.
- Linux x64 AppImage: 127210307 bytes; SHA-256 3375c2944f4ee00c19bde8543f8b2baabb323ef9387fee0870341082c8bef44c.
- Typecheck and all 69 unit tests passed (62 prior + 7 multipart). Stable development E2E passed all 107 authored MathLive round trips. Figure, adaptive, course and multipart E2E passed in development and the exact packaged Linux AppImage. Multipart tests verified one active question, authored corrections, genuine multi-field MathLive keyboard routing, incomplete inputs, incorrect derivative/sign/unit grading, fact provenance, no cascading incorrect grades, manual written rubric, Continue-only progression, expandable history, unique evidence, saved drafts on navigation/graceful close, exact restart feedback, two themes/four widths, original progress unchanged, zero renderer errors and zero remote practice requests. Narrow sign and variation input screenshots were inspected.
- Separate local review install: ~/Applications/epsilon-math-preview.7-review/epsilon-math-preview.7.AppImage; launcher ε-math Preview.7 (Function study review); isolated profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.7/preview. Approved preview.6 digest unchanged; stable checkout main remains d765fbd. No existing learner data was copied.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47584165929. Linux and macOS subsequently confirmed successful; no new public release, stable publication or visual approval claimed.
- To review: complete first-run setup if needed, select Home > Sciences Po > Skills > Function study. This is the independently authored analogous exercise, not the private original worksheet. The review fixture lists topics needing fresh practice without yet scheduling new variants. Abrupt termination can lose unsubmitted edits; normal navigation/Finish/graceful close are saved. Stage 3A design remains pending review; do not begin broad import before approval.

## Stage 3A approval and stage 4 authorization (2026-12-06)

Owner approved preview.7 (`cdef873`). Live CI 47584165929 passed both platforms at that source; installed Linux digest confirmed. The private handoff and original revision worksheet were recovered for stage 4. Prioritize revision objectives from exercises 1–3, author original variants, validate new answer types and record gaps; do not copy private source material. Physical Mac acceptance and stable publication are not claimed.

## Stage 4 initial curriculum checkpoint

Preview.8 adds 18 skills, 210 original activities (144 diagnostic/practice/delayed, 66 recall) and 33 atomic recall objectives. The course now has 21 adaptive skills, 254 activities and 37 recall objectives, excluding the previous review fixtures. Exact rational set grading and a manual transcendental expression route are implemented. The private source was rechecked; no original worksheet was shipped. All 75 unit tests, typecheck, 946 authored math-block render checks, all five local development preview suites and stable 107-item MathLive regression passed. The scope and remaining proof/chart/symbolic limitations are recorded in CURRICULUM_STAGE4.md. Final packaged/CI verification and visual approval remain pending. No new stable publication.

## Stage 4 initial local review delivery (2026-12-06)

- Candidate: 0.2.0-preview.8, exact clean build source e6a40829d2fb596f65c177682e2e5adf9bd726f8.
- Linux x64 AppImage: 127226726 bytes; SHA-256 aaa7be512e8c3429cb10e2d798b6f0f89181a97c6239a854fd7651d64ae9ba13.
- Stage 4 adds 18 skills, 210 activities and 33 atomic recall objectives, for 21 adaptive skills, 254 course activities and 37 recall objectives. The new exact real-set and manual-expression input contracts, source-grounded coverage and remaining limits are in CURRICULUM_STAGE4.md.
- Typecheck and all 75 unit tests passed (69 prior + 6 curriculum); the stable development suite passed all 107 authored MathLive round trips. Figure, adaptive, course, multipart and curriculum E2E passed in development and the exact packaged Linux AppImage. The 946 authored math-block render checks passed; new representative interactions include rational root sets, exact domain restrictions, automatic help fading, independent recall, reserved delayed checks, numeric MathLive input, manual exact transcendental responses, saved correction and original state isolation. Both themes and four widths tested. No renderer errors or remote practice requests.
- Local review copy: ~/Applications/epsilon-math-preview.8-review/epsilon-math-preview.8.AppImage; launcher ε-math Preview.8 (Curriculum review); profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.8/preview. Approved preview.7 digest unchanged; stable checkout main remains d765fbd. No existing learner data copied.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47586763554. Linux and macOS subsequently confirmed successful; no new public release, stable publication or visual approval claimed.
- To review: Home > Sciences Po > Skills. Try Quadratic roots, Arithmetic sums, Rational domains and Reference equations. This is an initial integration of the first three revision-sheet families, not full exam readiness. The complete proof/graph coverage, broader derivatives, optimization and two-variable exercises still need subsequent integration.

## Stage 4 CI verification (2026-12-06)

Live CI 47586763554 completed successfully on Ubuntu 24.04 and macOS 15 for exact source `e6a40829d2fb596f65c177682e2e5adf9bd726f8`. The installed Linux candidate digest was rechecked and the review service is active. All five packaged local suites report success with zero renderer errors and zero remote practice requests. The checkout and stable channel are unchanged. Visual review of preview.8 remains pending. Do not treat successful CI or the instruction to continue an interrupted delivery as approval. No test on the physical Mac is claimed.

## Preview.12 ergonomics checkpoint (2026-12-06)

See [ERGONOMICS_PREVIEW12.md](ERGONOMICS_PREVIEW12.md). Typecheck, 253 unit tests and all 13 development preview suites passed on Linux. Exact installer and cross-platform delivery tracked separately. Visual acceptance remains pending.

Preview.12 exact clean Linux candidate e3bebd7 installed and launched separately. AppImage SHA-256 a83b4dc9629296820f6a10e800bb12746ee7cf55acbf60b3358ca7b11e375bf0. Stable 107 round trips and focused packaged figure/navigation/usability suites passed. CI 47648287037 in progress at local delivery. See ERGONOMICS_PREVIEW12.md; no visual acceptance or stable publication.

## Preview.13 interaction contracts (2026-12-06)

Preview.12 owner feedback triggered a new isolated candidate. Preview.12 CI passed Linux and failed macOS installed draft recovery. Preview.13 implements fixed topic controls, paused sessions with reserved item IDs, MathLive set input and keyboard, 128 authored set corrections with two themed diagrams each, and primary-right action order. See INTERACTION_PREVIEW13.md for the research, contracts and human acceptance protocol. All 259 unit tests and focused Linux navigation tests passed; the remaining regression and packaging gates are tracked separately.

Preview.13 exact clean Linux candidate af6fda6 installed and running in separate profile. AppImage SHA-256 eba803f8bdd5790e2f94b64c2f26635c670ff7100ef4cc23e3524a601293cfb7. 259 unit tests, all 13 local development suites, five focused packaged suites, stable 107 round trips passed. New CI 47657938871 in progress at delivery; prior preview.12 macOS draft-recovery timeout remains recorded. Visual and physical Mac acceptance pending. See INTERACTION_PREVIEW13.md.

## Preview.14 Sciences Po exam-focus candidate (2026-12-06)

The owner's “Do it” authorizes implementation of the exam-focused plan. Preview.14 adds six direct topics, complete question selection, A/B practice and a separate C mixed paper, compact corrections, semantic feedback colors and bounded targeted support. Multivariable is excluded from new preparation paths under the owner's revised scope. Historical identifiers, 62 skills, 710 activities, saved answers and stable behavior are retained. The bank contains 33 editorial question units per form, not a compulsory 99-question workload or an official marking count.

Typecheck, 295 unit tests, the unchanged stable 107-answer MathLive regression and all seven current development Electron suites passed. Source audit found no private content in the new tracked/package paths. The original component suites remain through Settings > Practice archive; obsolete 62-skill-menu UI expectations are replaced by the new 99-view Sciences Po suite. See EXAM_FOCUS_PREVIEW14.md and PREVIEW14_USER_GUIDE.md for behavior, evidence and limits.

Packaging, exact-installed verification and current-source CI are recorded below after completion. Full editable XCharter remains unfinished; native MathML uses the bundled real font. Owner visual acceptance, physical-Mac acceptance and stable promotion remain separate gates.

## Preview.14 verified review delivery

- Exact clean application source: `0e4366d0930cbfe6289d8015ef19651191f42398`, version `0.2.0-preview.14`.
- Linux AppImage: 128665647 bytes; SHA-256 `ac64d9e11fe186c9a0443c392c1425190b5b6d053446ccec670eb11832a0d8d6`.
- All seven suites passed in development and against that exact AppImage. The final installed copy opened with six direct topics and four tabs, and is running through the separate **ε-math Preview.14 (Sciences Po exam review)** launcher. The profile is `~/.config/epsilon-math-preview-reviews/0.2.0-preview.14/preview`.
- [Preview CI 47693366440](https://github.com/TomasDelon/epsilon-math/actions/runs/47693366440) completed successfully on Linux and macOS at that exact source, including stable regression, compiled preview, native Mac identity/signature checks and all seven installed/packaged suites.
- [Native Mac updater CI 47693373556](https://github.com/TomasDelon/epsilon-math/actions/runs/47693373556) completed successfully at the same source. Real fixture upgrade, state/preferences preservation, recovery-backup integrity, forged-signature rejection and corrupt-DMG rejection passed. Stable staging was skipped.
- The previous preview.13 digest, stable checkout and earlier preview checkout remain unchanged. No private source material or real learner data was published. No stable release or update feed was changed.
- Final artifact records and Mac installer details are in EXAM_FOCUS_PREVIEW14.md. Owner visual acceptance, intended-Mac use and stable promotion remain pending. Genuine static XCharter is present; editable MathLive typography remains the stated limitation.

## Preview.15 acceptance preparation (2026-12-08)

Owner requested roadmap items 1–5 under the stated hypothetical content approval. See FINAL_CANDIDATE_PREVIEW15.md and MAC_ACCEPTANCE.md. No stable migration/publication or physical Mac acceptance is authorized or claimed.

Preview.15 exact Linux candidate installed and running; 300 unit tests and all seven packaged interaction suites passed. Source d1d662e03029d83148a51089265da8fd11ad5aec; CI 48134558311: preview (ubuntu-24.04): in_progress; preview (macos-15): queued. Physical Mac and human visual acceptance pending. Stable remains unchanged.

## Final interface candidate (2026-12-08)

Owner approved compact design proposal with Question N of M retained. Preview.16 implements shared full-width writing, icon toolbar, concise mathematical hints and compact topic navigation. 301 unit tests and seven Linux development suites pass. See FINAL_INTERFACE_PREVIEW16.md. Exact package and platform CI are separate gates; visual and physical Mac acceptance pending.

## Preview.17 product features (2026-12-09)

See PRODUCT_PREVIEW17.md. Web migration, local question comments, encrypted export and individual attempt journal implemented. Typecheck and 306 unit tests pass, new real-app product test passes. Preview.16 CI subsequently passed both platforms. No stable release or physical Mac acceptance.

Preview.17 exact Linux candidate installed and running; 306 unit tests and all eight packaged interaction suites passed. Source f21b83e026c1d79c36006a343f2f14d89687a2c0; CI 48285465900: preview (macos-15): in_progress; preview (ubuntu-24.04): in_progress. Physical Mac and visual acceptance pending. Stable remains unchanged.

## Preview.18 pre-production audit (2026-12-09)

See PREPRODUCTION_AUDIT_PREVIEW18.md. Fixed native file and export guards, restore/timing provenance, report close/retry behavior, canonical import identity, history labels, high-severity build dependency and future release staging. 315 unit tests, 99 independent SymPy checks, 1740 additional comparisons, full-bank 363-entry storage stress test, all eight development suites and stable 107-answer regression passed. Exact packaging and platform CI separate. Preview.17 both-platform CI passed. No stable promotion or physical Mac acceptance.

- 2026-12-09: preview.18 pre-production audit delivered (source `06af971`): 315 unit tests, 8 development and 8 exact packaged Linux suites passed, independent 99-question mathematical audit and 363-entry synthetic persistence test passed. See [audit report](PREPRODUCTION_AUDIT_PREVIEW18.md). Separate atlas review installation verified; native CI checkpoint recorded in report. Stable promotion and physical Mac acceptance pending.
