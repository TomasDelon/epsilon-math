# Final compact interface: preview.16

## Scope and design

8 December 2026: owner approved the compact question-card proposal, with the original “Question 1 of 4” wording retained, and requested implementation across the interface. Approval of the proposal is not recorded as visual acceptance of the actual new build.

- Shared writing component fills the available width. One frame and one toolbar integrate MathLive calculations and optional wrapping paragraphs. Existing saved prose and raw mathematics retain the same codec, grading and persistence.
- Add line, clear, help, paragraph and keyboard controls use recognizable icons and accessible names. Text remains labelled. The existing keyboard action is relocated, not duplicated. Writing tips are contextual, close on Escape or focus exit, and do not count as mathematical help.
- Required question and response-format wording remains visible. Repeated explanations and labels are removed from the visual hierarchy, with relevant accessible descriptions retained. Review and Check have compact visible labels and descriptive accessible names.
- Topic title, version selection, question navigation and Save and leave occupy a compact shared top panel. No second repeated version title. Question counters retain “Question N of M”.
- The 33 exam question types have compact two-tier help presentation, using mathematical rules where useful. Expressions wrap individually at narrow widths. No numerical answers are inserted into hints. Existing assistance levels, persistence and assessment rules are unchanged.
- Light/dark themes, four main tabs, feedback colors and primary-right controls remain. The 99 question prompts and corrections remain byte-for-byte identical in their source file. Legacy written answers remain supported, and the original stable application remains untouched.

## Verification before packaging

Typecheck, 301 unit tests and all seven Linux development interaction suites passed. Real Electron checks include all 99 question views, 128 historical MathLive set round trips, full-width writing area, one toolbar at 360px, no inner duplicate frame, complete wrapping of sequence hints, actual help disclosure, Text mode, keyboard and paragraph actions, retained input node, drafts, all previous correction paths, both themes and four viewport widths. The screenshots were visually inspected in desktop and narrow layouts. No renderer errors or remote practice requests reported.

The initial screenshots revealed a double border and a wrapped toolbar on narrow screens. Both were corrected and explicitly retested. The source bank and existing records were not modified.

Preview.15 CI 48134558311 completed with Linux success and cancelled macOS job; it is not a full cross-platform pass. Full editable XCharter and outlined figure typography remain the previously disclosed limitations. This interface-only revision does not replace MathLive's metrics.

## Acceptance

The next steps are verification of the exact preview.16 installers, visual acceptance and the physical Mac trial. No stable migration/publication or physical Mac acceptance is authorized or claimed.
