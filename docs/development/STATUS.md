# Development status

## Current checkpoint

Baseline: stable v0.1.2, commit `d765fbd`. Work branch: `preview/mathematical-figures`. Candidate: `0.2.0-preview.1`.

Stages 0 and 1 are implemented for verification and owner review. The visible changes exist only in the preview channel. No approval or stable promotion has been recorded.

### Implemented

- Separate application identity, profile, browser session, fixed data folder and Linux launcher.
- Compile-time preview channel; all stable update entry points and Mac boot confirmation disabled in previews.
- Preview storage rejects external directory selection and symbolic/hard-linked database aliases.
- Three real-engine SVG figures, each with question/correction and light/dark variants, including embedded mathematical glyphs.
- Actual practice-card review, MathLive keyboard, exact fraction checking, equivalent point-slope tangent answers and unscored feedback.
- Original bank, mastery, reward thresholds and data model retained.
- Reproducible candidate packaging, Linux/Mac CI and regression/preview interaction tests.

### Evidence

- Baseline Linux run: 38 unit tests passed and native Electron E2E passed, including 107 MathLive answer round trips, restart persistence, backup/export, settings and narrow layout.
- Recovered engine: 11 upstream core/geometry tests passed in an isolated copy. Canonical source unchanged.
- New figure generation: byte-identical regeneration, mathematical invariants and local-only SVG checks passed.
- Candidate packaging and integrated UI verification: see attached CI results and per-platform `preview-record`/`preview-e2e` artifacts for the exact built commit.
- Owner design approval: pending. No claim of physical Mac acceptance or Apple notarization.

### Independent content preparation

A private authoring audit confirms 62 skills and 195 source items, all initially manual-graded. Eight structural checks and 178 selected symbolic checks passed, covering selected computational claims in 151 items. This is not a full verification of every prose explanation, domain or figure. Integration must clarify sequence starting indices, supply item-specific prerequisites, split compound recall prompts and add reserve variants. The reports and source materials remain private.

Fresh distribution and quotient-rule variants have been prepared and independently checked for the next stage. They are not yet shipped or treated as learner evidence.

## Next checkpoint

Open the exact preview on Linux and review the three figure cards, their corrections, MathLive input, themes and narrow layout. Apply feedback before establishing the lesson component design. Keep the stable installation and its automatic update channel separate throughout review.
