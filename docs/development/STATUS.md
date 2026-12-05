# Development status

## Current checkpoint

Baseline: stable v0.1.2, commit `d765fbd`. Work branch: `preview/mathematical-figures`. Previous candidate: `0.2.0-preview.1`, commit `7ef9366`. Correction candidate: `0.2.0-preview.2`, pending verification and owner review.

Stages 0 and 1 have a working preview. The owner requested changes to stage 1: the question graphs and grid reveal answers before calculation. The correction will show expression and input first for all three fixtures, with graphs disclosed only after Check produces feedback or explicit Show solution. The visible changes exist only in the preview channel. Neither candidate has design approval or stable promotion.

### Implemented

- Separate application identity, profile, browser session, fixed data folder and Linux launcher.
- Compile-time preview channel; all stable update entry points and Mac boot confirmation disabled in previews.
- Preview storage rejects external directory selection and symbolic/hard-linked database aliases.
- Three real-engine SVG figures, each with question/correction and light/dark variants, including embedded mathematical glyphs.
- Actual practice-card review, MathLive keyboard, exact fraction checking, equivalent point-slope tangent answers and unscored feedback. Question-stage graph disclosure is being corrected in preview.2.
- Original bank, mastery, reward thresholds and data model retained.
- Reproducible candidate packaging, Linux/Mac CI and regression/preview interaction tests.

### Evidence

- Baseline Linux run: 38 unit tests passed and native Electron E2E passed, including 107 MathLive answer round trips, restart persistence, backup/export, settings and narrow layout.
- Recovered engine: 11 upstream core/geometry tests passed in an isolated copy. Canonical source unchanged.
- New figure generation: byte-identical regeneration, mathematical invariants and local-only SVG checks passed.
- Candidate packaging and integrated UI verification: see attached CI results and per-platform `preview-record`/`preview-e2e` artifacts for the exact built commit.
- Preview.2 development checks passed on Linux: 48 unit tests, type checking and native Electron interaction checks, including no graph requests before a valid submission and correction graphs after the calculation. Packaged and cross-platform evidence must match the exact delivered commit; consult the release records and CI artifacts.
- Owner design review: preview.1 requires changes; preview.2 is pending. No claim of physical Mac acceptance or Apple notarization.

### Independent content preparation

A private authoring audit confirms 62 skills and 195 source items, all initially manual-graded. Eight structural checks and 178 selected symbolic checks passed, covering selected computational claims in 151 items. This is not a full verification of every prose explanation, domain or figure. Integration must clarify sequence starting indices, supply item-specific prerequisites, split compound recall prompts and add reserve variants. The reports and source materials remain private.

Fresh distribution and quotient-rule variants have been prepared and independently checked for the next stage. They are not yet shipped or treated as learner evidence.

## Next checkpoint

Verify and open preview.2 on Linux. For each fixture, confirm that no graph or grid appears before answering, then check graph disclosure after feedback and explicit Show solution. Review MathLive input, themes and narrow layout again. Record approval against the exact replacement build before establishing the lesson component design. Keep the stable installation and its automatic update channel separate throughout review.
