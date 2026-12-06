# Preview.13 interaction contracts and usability verification

## Scope and authorization

2026-12-06. The owner reported moving topic controls, an unexpected confirmation when selecting a different exercise, plain text entry for mathematical intervals, missing explanatory diagrams, and inconsistent Continue placement. This is authorization to implement and review a new isolated candidate, not approval of preview.12 or preview.13.

## Evidence-based design decisions

These are design applications of research, not claims that the studies tested epsilon-math itself.

| Source | Relevant evidence | Application and testable rule |
|---|---|---|
| Findlater & McGrenere (2004), A comparison of static, adaptive, and adaptable menus, CHI, https://doi.org/10.1145/985692.985704 | Controlled comparison of menu personalization and efficiency (27 participants). Static menus were faster than the system-adaptive condition in that experiment. | Keep the control layout stable while learning recommendations adapt. All nine topic control rectangles stay fixed when selecting a topic. |
| Chandler & Sweller (1991), Cognitive Load Theory and the Format of Instruction, https://doi.org/10.1207/s1532690xci0804_2 | Unnecessary mental integration of separated instructional sources can add cognitive load. | Put a worked explanation and its corresponding diagram next to each other when width permits. Stack on narrow screens. |
| Ainsworth (2006), DeFT, https://doi.org/10.1016/j.learninstruc.2006.03.001 | Multiple representations help only under appropriate design, functional and learning-task conditions. | Use number lines to show membership, strict endpoints, isolated points and holes, rather than automatically graphing every calculation. |
| Shute (2008), Focus on Formative Feedback, https://doi.org/10.3102/0034654307313795 | Review of specific, timely and supportive formative feedback. | Explain the exact relevant transformation and distinguish an invalid/incomplete input from a wrong mathematical answer. Do not silently credit unsupported reasoning. |
| Shirai, Nakahara & Fukui (2023), MathTOUCH Editor, https://doi.org/10.2197/ipsjjip.31.775 | Mathematical input workload is an important interface problem in mathematics e-learning. The authors studied their own intelligent editor. | Reuse MathLive and expose set symbols in a contextual keyboard. Do not require ASCII-only interval syntax. |
| W3C WCAG 2.2, https://www.w3.org/WAI/WCAG22/Understanding/focus-order and https://www.w3.org/WAI/WCAG21/Understanding/consistent-navigation | Logical focus sequence and repeated navigation in a consistent relative order. | Topic controls remain native buttons, logical keyboard order follows their DOM order, hidden skill panels are not focusable. Primary forward action is at the right of a shared footer. These checks do not constitute full WCAG certification. |
| Sauro & Dumas (2009), Comparison of three one-question, post-task usability questionnaires, CHI, https://doi.org/10.1145/1518701.1518946 | Brief post-task ratings can provide sensitive usability feedback. | After each actual learner task, record completion, errors, assistance, time and a seven-level ease rating. Do not infer usability solely from automated tests. |

## Shared interaction contracts

1. Topic choices and topic contents are independent layout regions. Search filters contents, never reshuffles the topic buttons. Reserve scrollbar space to avoid width shifts. Only one selected group is open outside search; search can show multiple matching groups. At narrow widths the control grid uses one column. No automatic expansion that moves another control.
2. Select a skill to start or resume it. Switching is navigation, not a scored action. Existing in-flight work is paused with the exact queue, answer, phase and help history. No confirmation for ordinary switching, no skip, no duplicate observation. Explicit End session is separate. Paused item IDs are reserved so fresh sessions cannot use them twice; reserved review variants do not release the next recall variant early. Old course records without the optional paused array are supported. New candidate uses its own profile; backward use of new records by older executables is not approved.
3. Before answering: one prompt, relevant response expectation, necessary mathematical context, automatic existing pedagogical support. For exact sets and expressions use the bundled MathLive field. Its set keyboard includes interval delimiters, union, set difference, infinity, real numbers, empty set, fractions and navigation. Legacy plain-text saved answers remain valid, and mounting a value does not rewrite it. Exact validation remains bounded to rational endpoints and the supported real-set grammar. Unsupported forms remain ungraded with explicit comparison.
4. After valid checking or explicit solution/self-review, show the submitted answer, correction and relevant illustration. Continue is right-aligned; secondary actions precede it in reading and focus order. Do not expose a solution set diagram before checking. The new authored logarithmic-domain calculation explicitly explains the change of inequality direction for a negative divisor. The existing external mathematical figure engine generated the new 128 pairs of correction-only SVG assets; the manifest records their hashes. No user-provided SVG, arbitrary evaluation, new backend or runtime renderer.
5. Keep existing main-app navigation, adaptive policy, curriculum IDs, rewards, profile isolation, and original stable channel. XCharter Math continues to render native MathML; editable MathLive and MathJax outlined figure labels retain their tested font metrics.

## Human evaluation plan (not yet executed)

Run with a learner unfamiliar with the app, on the intended Mac, using a fresh review profile. Do not coach before a task. Record exact task outcome, navigation steps, errors, requests for assistance, task time, and a short post-task ease rating (1 very difficult to 7 very easy). The following are acceptance goals, not measured results:

- Find a named skill and start its practice without using a guide.
- Begin an answer, leave it, choose another topic, then return to exactly the unfinished work. Zero work loss, zero undesired skip and zero navigation confirmation.
- Enter the French interval ]-infinity;5[ using the actual set keyboard; understand excluded endpoint semantics.
- Interpret a wrong-answer correction with a number line and find Continue without prompting.
- Locate and begin an exam, leave without submission, then resume.
- Repeat on a narrow window and with keyboard-only navigation. Report all friction and accessibility problems.

Compare a prior and new preview only on comparable tasks, with order varied if multiple participants are available. A single learner trial is valuable qualitative evidence, not a statistically established speed or learning-effect improvement.

## Verification status before packaging

Focused model/notation/figure tests and the real Linux navigation suite passed. The latter checked all 128 authored set answers using actual MathLive serialization, entry through visible virtual keys, stable topic positions, exact pause/resume, right-aligned Continue, actual local diagrams and two themes/four widths. No renderer errors or remote practice requests in the focused navigation run.

Preview.12 CI run 47648287037: Linux passed; macOS failed in the installed-app draft-recovery undo test (timeout at scripts/draft-recovery-e2e.mjs:59). Do not reinterpret it as a pass. Full regression, exact new package tests and new native CI are separate gates. Record their outcomes in the delivery ledger; owner and physical-Mac acceptance remain pending.

Local development verification: typecheck, 259 unit tests and all 13 Electron preview suites passed on Linux. Exact installer and platform CI are still separate gates.

## Local delivery (2026-12-06)

- Application source: af6fda6a46475379a5c454106cdab1db20ecb0c5, clean.
- Linux x64 AppImage: 128645133 bytes; SHA-256 eba803f8bdd5790e2f94b64c2f26635c670ff7100ef4cc23e3524a601293cfb7.
- Typecheck, all 259 unit tests, original stable-mode 107 real MathLive round trips, all 13 development suites and five exact local packaged suites (navigation, course, curriculum, draft-recovery, usability) passed. Local verification: test-results/preview13-final-verification.json.
- Actual packaged correction screenshots inspected at desktop light and narrow dark widths. Mathematical derivation and number line have the intended responsive placement; Continue is on the right. Topic selectors keep their desktop coordinates in the automated check. The compact navigation still retains all topic controls above search results: on shorter windows a matching result may require scrolling. This and the minor singular/plural count wording remain visual-review observations, not resolved learner-tested findings.
- Installed at ~/Applications/epsilon-math-preview.13-review/epsilon-math-preview.13.AppImage; launcher ε-math Preview.13 (Interaction review); isolated profile ~/.config/epsilon-math-preview-reviews/0.2.0-preview.13. Launch service active. Prior preview.12 digest unchanged, stable checkout main still d765fbd. No existing learner data copied.
- New CI: https://github.com/TomasDelon/epsilon-math/actions/runs/47657938871 at exact source; Linux/macOS jobs in progress at delivery. Previous macOS installed draft-recovery timeout is not declared resolved by Linux tests. Physical Mac use and first-time learner trial remain unperformed.
- Review: open the separate launcher, complete first-run setup, choose Sciences Po. Select Sequences, then Quadratics and verify fixed positions. Begin a skill, leave, select another skill and return. Use Reference functions > Logarithmic domains to test the MathLive interval keyboard, mathematical correction and number line. No new stable publication or visual acceptance.
