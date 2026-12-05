# Multi-part exercise milestone (3A)

Status: requirement accepted for roadmap planning on 2026-12-05; not implemented, tested or visually approved. Do not start a new interaction design before the pending figure-preview review is resolved. Complete the small adaptive lesson and navigation/evidence foundation before this milestone; review one real Electron vertical slice before bulk curriculum import. The existing stable and preview.3 executables remain unchanged.

## Interaction contract

- Preserve the complete shared statement, source provenance and original numbering. Show the common givens and exactly one active answerable subquestion. Offer the full statement and original question list in an expandable disclosure, without duplicating it per part or making a large sticky block on narrow screens.
- Support appropriate semantic inputs: MathLive expressions, multiple fields, structured sign and variation tables, numeric answers with explicit units, and a written explanation with transparent manual self-assessment.
- Check validates the current part only. Empty, incomplete or unsupported input is not a mathematical failure and must not lock or advance the part. Offer an explicit supported/manual route. Valid incorrect answers receive a detailed independently authored worked correction, without claiming to know the student's reasoning.
- Feedback includes the submitted answer, result, relevant rule, clearly spaced worked steps and final answer, with an optional useful correction-only illustration. Keep feedback visible until Continue. Continue moves the completed part into a compact expandable history above the next active part, retaining the original prompt, answer and correction. Focus/scroll to the new part predictably.
- Carry forward only correct facts established by prior parts. Record their provenance (independent learner result, assisted result, or supplied correction); never propagate a wrong intermediate value into subsequent grading or expose a future answer prematurely. An independently executed later calculation may rely on supplied context, but does not retroactively validate the prior part.
- At completion, report per-part independent, assisted, wrong, self-checked and skipped outcomes separately. Schedule fresh weak-skill variants after the initial unscored review milestone; no immediate copying, completion-as-mastery or changes to existing rank/reward meaning.

## First vertical slice and reusable components

Use one five-part function-study problem with a shared feasible interval: derivative proof, derivative sign, variation chart, optimization in stated units, and written interpretation. The private source-based example and newly authored detailed solutions are maintained in the private continuation supplement, not public Git. For public CI or a public preview, independently author an analogous problem and independently verify every calculation, domain, sign, endpoint, minimum and unit. Do not copy the private worksheet or its answer key.

1. For a proof prompt where the final derivative is given, preserve that intentional given formula; ask for intermediate derivatives and relevant justification rather than crediting copied output as independent proof.
2. Sign chart: elicit the breakpoint/zero, signs and suitable factorization/justification. Never prefill the unknown breakpoint; show a completed table only after check or explicit reveal.
3. Variation chart: use already established correct signs and breakpoints, but elicit new function values and direction arrows. Actual semantic input fields are required; a static SVG is correction support, not an input.
4. Optimization: use separate quantity and cost fields with explicit units; distinguish number of units from a scaled quantity and average from total cost.
5. Written interpretation: collect the learner's explanation, then show a detailed authored model answer and rubric for explicit self-check. No keyword-based automatic proof/semantic grade. Avoid unsupported causal claims.

## Implementation boundary (proposed)

- First-class versioned problem and stable part IDs; ordered subquestions; shared statement; source provenance; input/validator definitions; skill/prerequisite links; separately authored correction steps; optional reviewed figure; explicit carry-forward facts. Keep source material, solutions and view logic separate.
- Reuse the real Electron shell, MathLive, KaTeX/native math layout, exact arithmetic where domain and final-form guarantees suffice, and reviewed SVG assets. Add small typed semantic validators for sign/variation tables and units. Do not introduce a general editor, CAS, network service or parallel application. Much of the existing renderer logic is still in app.js; extract small tested pieces as needed rather than assuming a fully separated pedagogical engine.
- Persist the active part, first submitted answer, draft as appropriate, correction/reveal state, maximum assistance, result and fact provenance in a versioned separate study record, transactionally. Resume the exact active question/correction after navigation or restart. Ensure one result per attempt and no duplicated evidence.
- Initial fixture is unscored and preview-only. Review storage normalization, migration, import/export/reset/backup and update compatibility before stable integration. Stable scoring policy is a separate approval. Preserve 107-item bank, progress, reward IDs, personal photos, four tabs, yellow palette, isolated preview profile and disabled stable updater.

## Acceptance gates

- Original regression suite, typecheck, semantic validator tests and real Electron development/packaged Linux and macOS tests. Review the real application, not only diagrams or screenshots, before promotion.
- Exact statement/numbering; one active answerable part; no future controls, correction assets, hidden HTML or alternative text leaking answers beyond intentional givens.
- Correct and wrong proof inputs; incomplete/unsupported input stays editable; copied given formula is not independent proof. Check reveals feedback, Continue advances; history remains readable and expandable.
- Corrected derivative/sign facts support the next parts without cascading errors; independent, assisted and supplied evidence stays distinct. Test wrong breakpoint, missing zero, incorrect signs, values, arrows, units and equivalent expressions with extra domain exclusions.
- Written response explicitly self-assessed, never falsely auto-graded. Detailed independently authored explanations, correction-only illustrations, natural page height and sufficient step spacing with no internal math-block scroll at widths 360, 640, 800 and 1180 in both themes.
- Resume after navigation/restart; no duplicate result or XP; unchanged original progress/photos, backup/export/import/reset compatibility before stable release. Full platform release and upgrade gates still apply.

## Privacy and review

The complete source-specific proposal is a private supplement to the archived preview.3 handoff. Do not replace the historical checkpoint. Keep private course PDFs, copied questions, answer keys, photos, learner data, private engine code and signing keys out of public Git, CI artifacts and public installers. Record any new candidate version, exact source commit, installer digest, test results and explicit owner feedback in the development ledger. No visual approval or stable promotion is implied by approval of this requirement.
