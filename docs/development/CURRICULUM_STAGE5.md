# Curriculum reconciliation: source-grounded completion

Date: 2026-12-06. This document describes the additive content in `src/renderer/curriculum-stage5.js`. It does not declare owner visual approval, physical macOS acceptance, official syllabus certification, or readiness merely from an activity count.

## Source audit and scope

The owner-provided `COURSE_CONTENT(2).pdf` was read in full: 28 pages, 1,445 extracted text lines. The supplied mock examination and its solutions were also read in full. These documents were used privately to identify mathematical objectives, conditions, and relevant exercise families. Their questions, answer-key wording, private fixtures, and diagrams are not included in the repository, tests, generated app assets, or binary resources.

The course-content file is an authored revision pack. Its 62 objective identifiers provide the mapping used here. It distinguishes revision targets (R), additional taught scope (E), and foundational repair (F). Those tags describe the supplied pack, not a new assertion that every extended topic belongs to an official examination specification.

At the start of this increment, the course contained 21 skills, 254 activities, and 37 atomic recall objectives. The audit found 41 missing skill identifiers. The new module adds all 41 without renaming or replacing the existing skills or activity definitions. The mapping now contains 35 R objectives, 14 E objectives, and 13 F objectives, including the original 21.

All new numerical parameters, formulations, worked examples, and correction explanations are independently authored. Generic mathematical formulas and objective identifiers are reused where necessary to preserve the intended curriculum. The private sources must remain outside public Git, CI artifacts, and installation packages.

## Additive catalogue

| Measure | Before | Added | Integrated total |
| --- | ---: | ---: | ---: |
| Skills | 21 | 41 | 62 |
| Activities | 254 | 456 | 710 |
| Atomic recall objectives | 37 | 50 | 87 |

The 456 activities comprise:

- 328 base activities: two diagnostic variants, four practice variants, and two reserved delayed variants for each of the 41 new skills.
- 100 recall activities: two distinct variants for each of 50 new atomic recall objectives.
- Eight complete written sequence proofs, added to the existing `S.diff` and `S.bound` skills.
- Four actual drawing tasks, attached to `R.graph`, with separate correction figures.
- Sixteen supplements for earlier skills: four exact irrational-root tasks, four constant-affine root cases, two complete arithmetic-sequence analyses, two complete geometric-sequence analyses, and four impossible exponential or reciprocal equations.

There are 320 new automatically checked final-answer tasks, 36 manual-expression tasks, 96 manual-written tasks, and four manual-sketch tasks. These counts describe the authored pool, not 456 independently validated mathematical demonstrations. The original 254 activities and their persistent identifiers remain intact.

The module exports `STAGE5_SKILLS`, `STAGE5_ITEMS`, `STAGE5_RECALL_TOPICS`, and `STAGE5_COVERAGE`. `STAGE5_COVERAGE` explicitly records answer-validation limits and supplements. It can contain several rows for an existing skill; consumers must not silently overwrite rows by treating it as a unique-key table.

## Objective mapping

### Preserved skills

| Family | Existing identifiers | Additive work affecting these skills |
| --- | --- | --- |
| Foundations | `F.sign`, `F.dist` | Preserved as prerequisites for the new repair exercises. |
| Sequences | `S.index`, `S.arith`, `S.geom`, `S.asum`, `S.gsum`, `S.diff`, `S.bound` | Whole written classification/recurrence/sum tasks and complete monotonicity/bounds/convergence proofs. Initial-index and inclusive-sum conventions remain explicit. |
| Quadratics | `Q.delta`, `Q.roots`, `Q.sign`, `Q.ineq` | Exact irrational solution sets have explicit written review; rational finite endpoints retain their exact checker. |
| Reference functions | `R.sqrt`, `R.den`, `R.log`, `R.domain`, `R.equations`, `R.logineq`, `R.affine` | Zero and nonzero constant functions, impossible exponentials, and nonzero-numerator reciprocal equations. |
| Differentiation | `D.quot` | Existing quotient-rule activities remain authoritative. New mixed derivatives use this prerequisite without replacing its activity bank. |

### New skills

| Identifier | Scope | Authored work and answer-validation boundary |
| --- | --- | --- |
| `F.combine` | F | Collect signed coefficients and constants. Requested simplified form uses the existing final-form contract. |
| `F.double` | F | Expand two brackets and collect cross-products. An unchanged factorised product is not an expanded final answer. |
| `F.ident` | F | Square identities and difference of squares, including signed middle terms. |
| `F.factor` | F | Extract a greatest positive integer common factor. Explicit self-review checks the requested factorised form. |
| `F.frac` | F | Exact rational arithmetic, signs, reduction, and nonzero-denominator conditions. |
| `F.power` | F | Exponent laws and principal square-root conditions. Requested single-power forms use self-review where equivalence alone is insufficient. |
| `F.eval` | F | Substitute numerical values and give an evaluated exact number. An unevaluated arithmetic expression is not accepted as that final number. |
| `F.eq` | F | Linear equations with complete solution sets. |
| `F.ineq` | F | Linear inequalities, including sign reversal after division by a negative coefficient. Exact interval endpoints. |
| `F.interval` | F | Convert bounds and interval notation, preserving open and closed endpoints. |
| `F.system` | F | Solve a two-equation linear system and give the complete pair with written reasoning. Explicit review. |
| `S.exists` | E | Starting indices and validity of square-root/rational sequence terms. |
| `S.ratio` | E | Compare consecutive terms by ratios while preserving positivity and nonzero-term hypotheses. |
| `S.context` | E | Original additive and multiplicative applications, with indexing and units in the explanation. |
| `S.affine` | E | Fixed points, affine recurrences, shifted geometric sequences, and limits. Whole written reasoning is reviewed explicitly. |
| `Q.coeff` | R | Identify signed coefficients after standardisation. |
| `Q.vertex` | E | Vertex coordinates and interpretation of the extremum. Written work is reviewed explicitly. |
| `Q.profit` | E | Break-even and strict positive-profit regions. Complete rational interval answers. |
| `R.graph` | E | Eight actual plot-reading questions and four freehand sketches. Readings are checked exactly; drawings are explicitly self-reviewed. |
| `R.explog` | R | Exponential/logarithm identities and domain-sensitive laws. |
| `D.meaning` | R | Derivative as tangent slope and local rate. A correct selection is not a proof of differentiability. |
| `D.poly` | R | Polynomial, sum, and scalar-multiple derivatives. Exact symbolic final answers. |
| `D.basic` | R | Reciprocal, root, logarithm, and exponential derivatives with their real-domain conditions. Unsupported radical/exponential expressions use explicit review. |
| `D.prod` | R | Product differentiation. Polynomial results are exact; unsupported exponential results remain manual. |
| `D.chain` | R | Composition and the inner derivative, including non-unit inner coefficients. |
| `D.composite` | R | Composite reciprocal/log/root formulas and restrictions. Supported rational expressions are exact; unsupported forms remain manual. |
| `D.mix` | R | Product, quotient, and chain combinations. Original denominator exclusions are retained. |
| `T.line` | R | Tangent equations. Equivalent expanded and point-slope right-hand sides are accepted on the supported domain. |
| `T.compare` | E | Compare a curve with its tangent through the difference and its sign. Complete written justification, explicitly reviewed. |
| `O.sign` | R | Derivative-sign conclusions with strictness and zero values treated separately. |
| `O.variation` | R | Variation and extrema, including endpoints where relevant. A final-answer check does not certify the full method. |
| `O.econ` | E | Original revenue/profit models, units, and admissible quantities. Written interpretation is explicit review. |
| `O.cost` | R | Average-cost optimization with positive domains, stationary candidates, and global comparison. Whole written reasoning is reviewed. |
| `O.model` | E | Original exponential models and interpretation. Unsupported transcendental proof steps remain manual. |
| `M.eval` | R | Substitute a pair into a function of two variables. Exact numerical final answer. |
| `M.domain` | R | Planar domains for roots, denominators, and logarithms. Complete written sets and boundary explanations use explicit review. |
| `M.partial` | R | First partial derivatives, holding the other variable constant. Exact polynomial/rational expressions. |
| `M.chain` | E | Nonpolynomial partial derivatives with chain factors and domain conditions. Unsupported exponential outputs remain manual. |
| `M.second` | E | Pure and mixed second partial derivatives. Exact supported expressions. |
| `M.crit` | E | Solve both first-partial equations for complete stationary-point sets. Written pair/set review. |
| `M.hessian` | E | Classify using the Hessian determinant and diagonal sign. A zero determinant is explicitly inconclusive. Classification is not automatic verification of the learner's proof. |

No additional chapter was inferred merely from a speculative roadmap title or version number.

## Pedagogy and retained contracts

The main course remains the authority for navigation, curriculum, adaptive support, persistent evidence, and later review. The new module is data, not a second course engine, progress store, or scoring system. Prerequisites refer to genuine existing skill identifiers; the catalogue is ordered so every prerequisite exists before use.

Targeted practice can ask for one mathematical result. It is not presented as a decomposition of a private examination question into compulsory guiding subquestions. The added sequence proofs, full sequence analyses, domain explanations, tangent comparisons, and optimization problems allow a complete written response. The whole-question exam and reasoning-editor integrations are maintained separately by the main application.

Support remains automatic and specific to the skill. New practice variants include concise rules, conditions, and examples; diagnostic and reserved delayed variants do not include those hints. Successful explicit self-reviews can reduce visible support for the next trial, but their observations remain manual with maximum support recorded as 3. They do not become independent success, proof credit, retained mastery, or XP.

New interaction metadata is deliberately narrow:

- `manual-written`: one complete text response, at most 4,000 characters, then explicit comparison with the worked correction.
- `manual-expression`: exact symbolic input when the current checker cannot safely certify the requested form or expression.
- `manual-sketch`: actual stored strokes with an authored viewport; nonempty drawing is required. The canonical stored response is validated by the main sketch model, not treated as an arbitrary text answer.
- `q.figure.purpose === 'graph-reading'`: explicitly authorises showing a reading figure before the answer. Ordinary symbolic exercises do not acquire a plot.
- `q.sketch.figureId`: identifies a correction-only graph. It must not be used as a pre-answer model drawing.

Mathematical equality, required final form, complete solution sets, and validity of a derivation remain separate claims. A learner may use the explicit self-review path when a supported mathematical answer is not understood by the bounded parser. Unsupported work must not be reported as a verified proof.

## Figures and drawing

The eight reading questions use eight distinct public, newly generated mathematical plots. Requested values are obtained from coordinates, scale, shape, or intersections. The formula is supplied in correction rather than in the reading prompt. The two delayed reading figures use different functions from the six diagnostic/practice figures.

The four sketch activities use new affine, square-root, shifted logarithmic, and quadratic functions. They define suitable viewports and have correction-only assets. Two are reserved delayed variants. Their criteria concern shape, domain, characteristic points, and relevant asymptotes. They do not demand pixel-identical strokes.

Actual assets are produced by the application's existing mathematical figure engine, not by image generation or reproduction of private course plots. The drawing input and its native interaction tests belong to the separate sketch integration. Content coverage alone does not demonstrate that a drawing control works on a particular operating system.

## Mathematical and content verification

The dedicated content suite contains ten tests. At the final 710-activity catalogue it passes with no failure, including:

- Additive identifiers, counts, source tags, prerequisite ordering, fresh delayed variants, and atomic recall contracts.
- A 352-entry expected-answer ledger covering every non-recall, non-sketch new activity.
- Correct and deliberately wrong derivatives, omitted partial terms, equivalence, and cancellation holes.
- Final-form requirements, strict/nonstrict interval endpoints, complete root sets, tangent alternatives, and the zero-Hessian caveat.
- Explicit manual evidence, restart-compatible records, rejection of forged automatic evidence, and nonempty-drawing validation.
- Every authored equation and example through the actual bundled KaTeX 0.16.27 renderer.

The independent authoring audit uses SymPy 1.14.0 to check 352 mathematical cases. It reconstructs the relevant expressions, derivatives, exact numbers, roots, domains, recurrence values, optimization conditions, and classifications independently of the product grader. All 352 pass. The portable authoring script consumes only trusted source-generated data; its SymPy parser must never be exposed to learner input. SymPy is not a product runtime dependency.

There are 1,512 authored mathematical blocks, 1,188 distinct. All parse through bundled KaTeX. During authoring, this check caught and corrected four malformed inequality joins. The separate mathematical audit also preceded the final answer-ledger freeze.

Files:

- `src/renderer/curriculum-stage5.js`
- `tests/curriculum-stage5.test.ts`
- `tests/curriculum-stage5-ledger.json`
- `tests/curriculum-stage5-author-audit.py`
- `scripts/curriculum-complete-e2e.mjs`

The Electron suite uses an isolated temporary profile. It checks all authored math with the real desktop renderer, representative MathLive/set/choice answers, support fading and restoration, manual final-form/transcendental review, a long written draft across autosave and restart, manual fading without independent evidence, local graph assets, both themes, four widths, and preservation of original progress. Native drawing details have a separate suite. The development Electron run passed on Linux against the shared final-content build: all checks passed, no renderer error, and no remote practice request. The 1,200-character draft remained intact through both themes, all four viewport widths, autosave, and a real application restart. The test uses explicit awaited state polling, because an asynchronous renderer polling predicate had otherwise allowed an assertion to run before the save debounce. Results are in `test-results/curriculum-complete-e2e-development.json`. This development result does not replace packaged or macOS execution.

## Remaining acceptance boundaries

All 62 objectives in the supplied authored pack now have mapped activity coverage, but the following are separate acceptance questions:

1. Whole-exam sessions must preserve complete questions and free reasoning; their persistence, correction, and follow-up integration require their own tests.
2. General mathematical demonstrations, arbitrary transcendental identities, irrational interval endpoints, planar-domain equivalence, and drawing correctness are not automatically certified by this curriculum. Explicit review is intentional.
3. Development and packaged Electron runs must pass against the same source; Linux evidence does not establish physical macOS acceptance.
4. New written, graph-reading, and drawing interactions still need any owner visual checkpoint required by the release plan. Prior approval is not reassigned to a new interaction.
5. The finite practice bank and heuristic scheduler do not constitute a validated measurement of examination readiness. A correct answer or a self-report is recorded at its actual evidence level.
6. Private-source exclusion must be maintained during packaging, CI evidence collection, and any later publication.

No stable installation is replaced by this content module. Stable publication, owner approval, and macOS release gates are recorded by the main reconciliation workflow.
