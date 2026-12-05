# Development status

## Current checkpoint

Baseline: stable v0.1.2, commit `d765fbd`. Work branch: `preview/mathematical-figures`. Previous candidates: `0.2.0-preview.1` (`7ef9366`) and `0.2.0-preview.2` (`294f86d`). Current correction candidate: `0.2.0-preview.3`, source `4b03a3607bdcc72af80492e103f227a006aeb450`, verified and visually approved on 2026-12-05; stage 2 authorized.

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

Verify and present preview.4 stage 2 in the actual app for visual review. Do not advance to stage 3 or 3A until the lesson design is reviewed. Keep stable unchanged.
