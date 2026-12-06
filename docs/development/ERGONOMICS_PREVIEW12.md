# Preview.12 ergonomics review

## Authorization and scope

2026-12-06: the owner asked to implement accumulated usability and teaching corrections, including easier direct selection of exercises, compact use of vertical space, XCharter Math, blank mathematical inputs, the two vertex coordinates, a clearer geometric-sequence illustration and Sciences Po notation. This authorizes an isolated candidate, not visual acceptance or publication.

## Implemented

- Home and Train group all 62 adaptive skills in eight mathematical topics, initially collapsed. Seven existing practice examples are separate. Search opens matching groups and supports multiword, case-insensitive, accent-insensitive matching. Native disclosures and buttons work with keyboard navigation. Direct exam practice is available from Home. Existing four tabs, yellow palette, topic identifiers and progress model are preserved.
- Direct skill selection resumes the same session or offers a single confirmation to change activity. Cancelling leaves the session unchanged; accepting records any unfinished raw answer as skipped and preserves completed observations. This is not a failure or independent mastery. No new prerequisite lock, manual help toggle or scoring rule.
- Simple response formats show one concise instruction. Detailed working/justification, review and submission requirements remain explicit. Blank answer fields no longer repeat the instructions or render instructional text as mathematical symbols. Writing tips and mathematical keyboard are retained.
- Denser preview layouts, larger available working width, restrained padding and gap reductions. Worked calculations and explanatory figures appear side by side when space permits, stacked at narrow widths. No internal correction scrolling or answer disclosure before checking. Graph-reading activities retain their necessary question graph.
- Vertex example requests both alpha and beta in independently checked mathematical fields. Incomplete pairs do not reveal the solution. Correction computes both requested coordinates; inactive controls are removed after checking.
- Geometric sequence uses the explicit formula, not a long recurrence calculation. Figure shows integer indices 0 through 4 and emphasizes the initial and requested terms. Intermediate points are subdued. Real illustration engine regeneration updated the SVG manifest and assets; no upstream engine code was changed.
- Sciences Po recurrence, geometric-sum and authored worked-sequence notation uses d for common difference and r for common ratio. Existing numerical answers and question identifiers remain unchanged. Other uses of q (e.g. quantity or index) are not indiscriminately renamed.

## Design basis

- Nielsen Norman Group, 10 usability heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/ (recognition rather than recall, user control, consistency and minimalist design).
- Nielsen Norman Group, progressive disclosure: https://www.nngroup.com/articles/progressive-disclosure/
- MDN MathML typography: https://developer.mozilla.org/en-US/docs/Web/MathML
- XCharter Math: https://ctan.org/pkg/xcharter-math
- MathLive: https://mathlive.io/mathfield/

## Typography boundary

The preview bundles the unmodified XCharter Math 0.71 OTF from the local TeX Live distribution, with OFL 1.1 copyright/license. SHA-256: 0bf1886dc28316ac14a04d053036382051c4b85083e5913c02c8d9a9a3e67688. The OpenType MATH table is present. Native MathML uses this offline font; interface text remains sans-serif. A real Chromium CDP platform-font query verified a custom XCharter Math glyph. MathLive's editable glyph metrics and existing MathJax SVG label outlines still use their original fonts. Do not claim that every mathematical surface has been migrated.

## Validation and release boundary

Initial navigation, figure and unit checks passed. The full local regression, packaging and cross-platform CI gates are tracked in the delivery record. Owner visual acceptance, unfamiliar learner trial, intended physical-Mac acceptance and stable publication are separate gates. This revision is not a complete curriculum-content audit or proof of faster learning.

Local development: typecheck, 253 unit tests and all 13 preview interaction suites passed on Linux. Tests cover two themes, four widths, native font loading, topic navigation, session switching, two-coordinate entry and all previous exercises.

## Local delivery

- Application source: e3bebd7bd00a69f13ce357a7ef0e9605ca88be2d (clean).
- Linux x64 AppImage: 128546851 bytes; SHA-256 a83b4dc9629296820f6a10e800bb12746ee7cf55acbf60b3358ca7b11e375bf0.
- Typecheck, 253 unit tests, 107 stable-mode MathLive round trips, all 13 development preview suites, and the exact packaged figure/navigation/usability suites passed locally. Full packaged cross-platform regression is not yet confirmed.
- Installed at ~/Applications/epsilon-math-preview.12-review/epsilon-math-preview.12.AppImage, launcher ε-math Preview.12 (Ergonomics review). New isolated profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.12/preview. Launch service active. Prior preview.11 binary hash and stable main source unchanged; no learner data copied.
- CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47648287037 (both Linux and macOS in progress at local delivery).
- Review: open the new launcher, complete first-run setup, choose Sciences Po, search for a skill or expand a topic. For vertex/sequence corrections, expand Practice examples. Visual acceptance remains pending.

## Subsequent CI outcome

Run 47648287037 completed: Ubuntu passed; macOS failed in the packaged draft-recovery undo test at scripts/draft-recovery-e2e.mjs:59 (timeout). Retain this as a failed platform gate, not a fully verified candidate. Owner requested additional ergonomics corrections, tracked in INTERACTION_PREVIEW13.md.
