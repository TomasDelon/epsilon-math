# Settings redesign

## Product direction
Keep Settings discoverable in the main navigation. Use "Your learning space" as the page title. Learning preferences come first; device and maintenance controls come last. Keep the existing yellow, warm neutral palette, typography, and light/dark tokens.

## Functional requirements
- Daily goal: Off, 3, 5, 10 wins. Explain the existing definition of a win. Default: 5.
- Session length: 6, 12, 20 exercises. Default: 12.
- Expandable review explanation shows the real six correct-answer review intervals and corresponding mastery weights. Explain the two-minute relearning interval, delayed related practice, and qualification for XP.
- Sound effects: an accessible native checkbox styled as a switch. Default: on.
- Appearance: system, light, dark. Default: system.
- Recommended settings restores these four defaults transactionally, preserving all other progress and unknown preferences.
- Updates: keep the current version and update action visible. When an update is available, the existing notification opens and scrolls to the update controls. Keep the existing download, backup, install, and restart mechanism.
- Progress: expandable disclosure contains the data directory, backup, export, import, and confirmed progress reset. Do not change data paths, SQLite schema, or migration logic.
- Answer checking: expandable technical explanation. Do not overstate the checker’s domain guarantees.
- No new learning-engine switches, analytics, dependencies, storage format changes, or progress resets.

## Visual and interaction requirements
- Single centered column, grouped cards, subtle dividers, yellow selected controls, native radio groups and checkbox, short explanations, keyboard-focus indicators.
- Responsive layout at 1180, 800, 640, and 360 CSS pixels; no horizontal page overflow.
- Preferences are committed before confirmation. Saving and update state changes preserve unrelated expanded sections.
- Disclosure controls are native details/summary; the dangerous progress reset remains behind confirmation.

## Verification
Local Linux development build: typecheck and all 33 existing unit/integration tests pass. Electron E2E verifies all 107 authored MathLive round trips, offline practice, persisted goal/session/theme/sound preferences, expanded review timeline, default restoration without losing wins, four viewport widths, expanded data controls, backup, export, restart, and updater availability messaging. Light, dark, narrow, and expanded-review screenshots reviewed. macOS CI and published upgrade must be verified before stable release.

The candidate is intentionally separate from the installed stable AppImage.