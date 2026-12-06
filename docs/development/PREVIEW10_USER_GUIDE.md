# Using the reconciled Sciences Po candidate

Date: 6 December 2026 (Europe/Paris).

This guide describes `0.2.0-preview.10`. The candidate keeps the existing Home, Train, Rewards and Settings navigation. It uses a separate preview identity and profile. It is not a published stable update, and automated checks do not constitute owner visual acceptance.

## Start a session

Choose **Sciences Po** on Home. Use the existing diagnostic, recommended practice, recall and Skills controls. The course contains 62 represented objectives, 710 original activities and 87 atomic recall objectives. These counts describe the supplied revision pack's coverage; they do not certify official examination coverage or predict a grade.

Skills cover foundational algebra, sequences, quadratics, reference functions, domains, derivatives, tangents, signs, variation, optimization and functions of two variables. Selecting a skill opens the same course engine used by the earlier approved preview. Existing objectives and saved observations keep their original identifiers.

New or difficult skills receive a rule and an analogous example. After successful fresh attempts the visible help reduces, first to the rule and then to no help. Repeated difficulty restores help for the affected skill. The app records the most help used during an attempt. A later correct edit does not erase the fact that a correction was seen.

Manual self-review can also lead to a less-supported fresh trial. It remains manual evidence and never becomes automatic or independent mastery merely because visible help has faded.

## Write your own reasoning

The **Derivative reasoning** and **Free function study** test skills use the reconciled document editor. The full function study retains five complete original questions: differentiation, a sign table, a variation table, an optimum with units, and a written interpretation. There are no prescribed intermediate calculation questions inside the reasoning answer.

Type mathematics in the MathLive rows. Double quotes enter and leave prose mode without displaying the quote delimiters as part of the mathematical answer. Enter continues a suitable equality and aligns the relation. Ordinary short equalities remain on one line when there is room. The shared mathematics keyboard follows the focused field.

After Check, a small status icon beside a line gives details on hover, focus or tap. The report distinguishes the supported final answer, the requested final form, and the transformations the checker can assess. A correct final expression does not make an invalid preceding equality correct. Optional variable and domain declarations cannot override the question's authored domain.

Unsupported reasoning has an explicit self-review path. The app does not certify arbitrary proofs. Your original rows are retained separately from the authored correction.

## Fill a table

The dynamic sign and variation tables accept the points, signs, values and arrows you choose. Interior critical points are not supplied as answers. Use the table controls to add or remove a point. Physical Enter and the mathematics keyboard's Next cell action move within the table; they do not silently submit the question.

The supported sign checker compares exact finite partitions, signs, zeros and excluded points. The supported variation checker handles the authored finite continuous cases. Unsupported endpoints, discontinuities or symbolic structures require review rather than a false automatic grade. Incorrect cells can receive specific feedback after submission.

Completed questions remain in expandable history. **Edit answer** keeps the original submission in revision history. If later answers depend on the edited question, a confirmation explains which later work will reset. Cancelling leaves the work unchanged. The retained revision includes original raw answers and corrections; an unfinished draft is not silently treated as a completed answer.

## Read and sketch graphs

Graph-reading activities deliberately show the graph because reading it is the question's objective. Calculation questions retain the existing disclosure rule: their reference graph appears after checking or an explicit solution reveal.

Sketch activities start with blank labelled axes. Draw with a mouse, pen or touch. Keyboard users can move the drawing cursor with arrows, use Shift for a larger move, Space to start or stop drawing, and Enter to finish a line. Undo and Clear are available. Clear is undoable in the mounted drawing session.

The app saves actual normalized strokes, not an image claiming mathematical correctness. After checking, the submitted drawing is shown read-only beside a separate reference curve. Compare the important features and record your self-review. Drawing correctness is not automatically certified.

Undo history belongs to the mounted editor. Saved ink remains intact after restart; new local edits create a new undo history. Clear followed by Undo can restore the loaded drawing.

## Practise a complete paper

In the Sciences Po practice setup, select **Exam practice → Choose a paper**. There are three original function-study variants and one mixed foundations paper. They are practice papers, not official examination papers.

Choose an optional time target or leave the session untimed. The timer never submits or deletes answers when time expires. Move between questions, revise freely, and leave and resume the session. No correctness feedback or worked correction is exposed before final submission.

**Submit paper** asks for confirmation and identifies unanswered questions. Answers are committed before correction becomes available. The submitted work remains immutable. Supported checks, unsupported cases and manual self-review are displayed separately. There is no inferred overall exam grade, proof certificate or additional XP.

The correction summary offers relevant existing Skills practice. Opening that practice does not rewrite the exam result or grant course mastery. An unfinished course session remains protected by the existing resume/end flow.

Earlier papers can be reviewed in the local archive. When the archive needs space, **Export history and start a new paper** first asks for confirmation and opens the native progress export. Only a successful export of the exact current record permits older papers to leave the in-app archive. The latest submitted paper remains available. Cancelled or failed exports leave the archive unchanged. Keep the exported JSON if you want to retain the complete older history.

## Save, leave and recover

The application owns all persistence through its existing revision-checked SQLite store. It saves drafts after a short input debounce and flushes them during normal navigation or graceful closure. Confirmed drafts survive abrupt process termination. Edits made before a save has completed can still be lost in a forced shutdown.

Background saves preserve the live editor, including the caret, MathLive text mode, keyboard state and local undo state. A failed save keeps the live answer available and offers Retry. Avoid dismissing a storage error without resolving it. Foreground submissions and navigation wait for pending writes so an older draft cannot overwrite a submitted or revised answer.

Settings retains the existing JSON export/import and backup controls. Use the app's backup or export operation while the application is open. Do not copy only the main SQLite file during an active write. The preview has its own fixed progress folder and cannot be pointed at the stable database.

The earlier v1 multipart and v2 reasoning records remain readable under their original definitions. The full compound record is version 3. Exam sessions are stored separately. Unsupported future record versions remain preserved and can be exited safely.

## Supported mathematical scope

| Area | Automatic support | Review boundary |
| --- | --- | --- |
| Algebra and numeric answers | Authored exact arithmetic, polynomial/rational expressions and finite supported forms | Unsupported syntax or symbolic forms require review |
| Equations and solution sets | Authored supported equations, domain restrictions and complete solution sets | General transcendental solving and arbitrary symbolic sets are not certified |
| Reasoning lines | Supported equality transformations, final equivalence and final-form checks | Textual justifications and general proofs remain unverified |
| Sign and variation tables | Authored finite partitions and continuous variation cases | Unsupported infinite/discontinuous cases remain explicit review |
| Written work | Preserved response, worked correction and self-review rubric | No automatic proof or prose grade |
| Graph sketches | Persisted drawing and separate reference comparison | No automatic geometric correctness claim |
| Learning evidence | Independent, assisted, manual, skipped and delayed observations remain distinct | Counts do not imply examination readiness |

## Acceptance still required

The owner must review new interactions in the real installed application. The intended learner's physical Mac must also be exercised. Native macOS CI verifies an installed bundle and automated interactions, but is different evidence from either of those acceptance checks. Stable publication remains subject to the existing Linux/macOS, signed-update and owner-approval gates.
