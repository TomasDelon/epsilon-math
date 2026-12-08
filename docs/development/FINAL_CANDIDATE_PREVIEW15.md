# Final acceptance candidate: preview.15

Date: 8 December 2026.

## Scope of authorization

The owner asked to proceed through roadmap items 1–5, on the assumption that the question-review HTML was accepted. This permits development and verification of the final isolated candidate, not an assertion that the owner actually reviewed every question or approved the whole interface. No stable migration, release, or production update feed change is authorized by this step.

## 1. Pedagogical content

The 99 question units (33 each of A, B and C) remain exactly as in preview.14. Source file SHA-256: e1fdc5c9452720bcd96765f5505978c4367b49470d13098827358a7d860aff57. No content additions, changed answer keys, multivariable questions or private source imports. The previously delivered question-review HTML has SHA-256 2b3e91414136c6dfca0a1e438c760066df12dc0d49c886221e3afc7765173331. Approval of that review is an explicit planning assumption, not measured evidence of pedagogical effectiveness.

## 2. Learner experience

Continue chooses an unfinished question, then a fresh question type rather than a checked response. A/B switches keep the same question number. The direct question browser offers a fresh alternative when A is checked and B is available. Existing drafts, assessment identities, correction history and evidence provenance remain unchanged. The six topics and four main tabs are retained. The progress wording counts question types attempted, not mastery or exam marks.

## 3. Typography

Native MathML remains genuine bundled XCharter Math. Authored worked sign and variation tables now use the same MathML typesetting for mathematical labels, endpoints and values. The Electron test queries actual Chromium platform glyph usage. MathLive's editable font families and metrics are specialized; the archived SVG figures have baked MathJax outlines. No CSS substitution, font-engine rewrite or new runtime service. Full editable/outlined typography remains an explicit limitation, not a passed acceptance requirement. Reference: https://mathlive.io/mathfield/guides/integration/ and https://mathlive.io/mathfield/api/.

## 4. Adaptive review

A question type is covered after one checked A or B response. The initial recommended pass covers the required types before suggesting fresh analogues for assessed difficulty, assisted success or explicit uncertainty. Both versions remain selectable. There is no recommendation loop after all available relevant practice; the primary route becomes Exam practice. A draft can be resumed exactly, including an explicitly opened blank question. Manual/unverified work does not automatically produce a difficulty drill before self-review. An explicit Not sure can restore help presentation but does not award verified mastery. The existing bounded four-item remediation, early independent stop, per-skill help fading and three-question visit pause remain unchanged.

## 5. Mac handoff

The only connected device is atlas (Linux). Native Apple Silicon CI and an installed DMG test are technical proxies, not testing on Mariángeles' physical Mac. The learner trial must still be carried out on her computer. See MAC_ACCEPTANCE.md.

## Verification so far

Type checking and 300 unit tests passed. The real Electron Sciences Po suite passed all 99 question views, 288 authored display blocks, 128 historical MathLive set round trips, continuation and same-question switching, actual custom XCharter glyphs in the model sign table, assistance provenance, offline operation, feedback states, two themes and four viewport widths. No renderer errors or remote practice requests. Exact packaged and cross-platform results are recorded separately after completion.

## Exact local delivery

- Source: `d1d662e03029d83148a51089265da8fd11ad5aec`, clean; candidate `0.2.0-preview.15`.
- Linux AppImage: 128669912 bytes, SHA-256 `ae50cb5c74bf93995f68f18c2a58ab4f68a7e501dc3004d573c9280be980b1dd`.
- All seven suites passed against the exact packaged Linux AppImage. Zero renderer errors or remote practice requests. The current unit count is 300.
- Installed as **ε-math Preview.15 (Final acceptance)** at `/home/tomas/Applications/epsilon-math-preview.15-review/epsilon-math-preview.15.AppImage`, running in a new isolated profile. No prior data copied. Preview.14 digest and stable checkout remain unchanged.
- Current CI: https://github.com/TomasDelon/epsilon-math/actions/runs/48134558311. Observed at delivery: preview (ubuntu-24.04): in_progress; preview (macos-15): queued. Do not claim a current Mac pass or artifact unless the exact run completes successfully. The earlier preview.14 Mac build remains independently verified.
- Physical Mac not connected. No unfamiliar-learner usability trial, visual acceptance, stable promotion or migration is claimed.
- Local delivery evidence: `test-results/preview15-delivery.json`.
