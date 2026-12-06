# preview.9: first reasoning reconciliation checkpoint

Date: 6 December 2026 (Europe/Paris).

## Candidate identity

- Version: `0.2.0-preview.9`.
- Source: `bc99a33bad0ee425c9f65a0d4147c7cc662a6e7f`, branch `preview/reasoning-reconciliation`.
- Main reference: `3145bcdf5de7d086c364906ad3795a886cff2b0f`.
- Imported component reference: Reasoning Lab r6, `bfacb22bb300d5ee944f9dbfa3a4a32409adf040`.
- Linux AppImage: `epsilon-math-preview-0.2.0-preview.9-linux-x64.AppImage`, 128,042,719 bytes.
- SHA-256: `afeed62e65550912d6872c7ab4162f7cb30887740802860100738e130f8db21c`.
- Packaging record: `sourceDirty:false`, app ID `com.tomasdelon.epsilonmath.preview`.
- CI: [47591842339](https://github.com/TomasDelon/epsilon-math/actions/runs/47591842339), completed successfully for the exact source above on Ubuntu 24.04 and macOS 15.

This is the first installable reconciliation slice. Visual approval is pending. Preview.8 remains pending its separate visual review. The owner's request to reconcile the developments does not record approval of either design or a stable release.

## What was reconciled

The main application remains authoritative for navigation, curriculum, adaptive support, scheduling, rewards, SQLite and updates. Selected r6 editor and mathematical modules were adapted to those contracts in an isolated worktree. The prototype shell, private fixtures and experimental session engine were excluded.

The new **Derivative reasoning** test skill presents one complete public question. The learner writes their own mathematical document with MathLive, mixes prose and mathematics using invisible double quotes, and creates measured, aligned equality continuations with Enter. The answer has no prescribed intermediate calculation fields. The existing public workshop statement is used, with its own euros/item units and domain.

Checking separates final mathematical correctness, required final form, supported transformations and completion. A correct final expression cannot erase a false earlier equality. Copying a final answer or padding it with neutral operations does not complete the requested calculation. Optional domain declarations accept supported equivalent forms and cannot change the authored domain.

Per-line status icons expose compact details by hover, focus or tap. Original answers remain separate from worked corrections. Unsupported reasoning stays editable with an explicit Self-check route. The bounded checker does not certify arbitrary proofs; reports retain `methodCertified:false`.

The existing multipart engine now supports a distinct version 2 answer record under `previewReasoning`. Original `previewMultipart` version 1 records remain readable and resumable using their original definitions and grading. Checks and corrections commit through the same revision-guarded SQLite path. Substantive mathematical feedback remains recorded across edits and restarts, so a later assisted success cannot become independent evidence. These review activities award no XP.

## Verified evidence

| Check | Result |
| --- | --- |
| Typecheck | Passed |
| Unit suite | 124 passed: 75 existing, 40 public mathematical validation checks, 9 session-contract checks |
| Original stable-channel Electron suite | Passed, including 107 actual MathLive answer round trips |
| Development preview suites | All 6 passed: figures/isolation, adaptive, course, multipart, curriculum, reasoning |
| Exact local Linux AppImage | All 6 packaged suites passed |
| Native CI | Ubuntu 24.04 and macOS 15 successful at the exact source commit |
| macOS installer | DMG verification, installed identity, signature verification and installed-app suites passed in CI |
| Layout and interaction | Light/dark; widths 360, 640, 800 and 1180; keyboard input in Electron, native quote mode, measured equals alignment, shared keyboard, accessible feedback |
| Persistence and recovery | Draft/navigation/graceful restart; injected save failure and exactly-once retry; sticky assistance; incompatible saved-record exit; legacy draft preservation |
| Offline operation | No renderer errors or remote practice requests in the preview reports |

macOS evidence comes from the native CI runner. No inspection on the learner's physical Mac or owner visual acceptance is claimed.

The new reasoning suite is `scripts/reasoning-e2e.mjs`. Reports are `test-results/*-e2e-{development,packaged}.json`; the package identity is recorded in `release-preview/preview-record-linux-x64.json`. CI retains its platform-specific reports and installers as run artifacts.

Two integration issues were fixed before this source was frozen: unsupported future record formats could block leaving an unavailable exercise, and tooltip disclosure failed when a status button had true focus without Chromium's focus-visible state. The respective regression tests pass. Tooltip disclosure leaves row heights unchanged.

## Installed review

Launcher on atlas: **ε-math Preview.9 (Reasoning review)**.

Installed executable:
`/home/tomas/Applications/epsilon-math-preview.9-review/epsilon-math-preview.9.AppImage`

Separate profile base:
`/home/tomas/.config/epsilon-math-preview-reviews/0.2.0-preview.9`

The installed app was initialized through its actual interface, selected Sciences Po and opened the blank reasoning question. Its record contains zero submitted attempts. The installed binary was then launched through `epsilon-math-preview9-review.service`. Earlier installations and profiles were preserved.

Review path: **Home → Sciences Po → Skills → Derivative reasoning (Test skill)**.

Focus the review on free typing, invisible quote mode, Enter/Backspace continuation, compact per-line feedback, the editable unfinished state, and the distinction between final result and supported steps. The first checkpoint preserves the current explicit Check/Continue flow. Revising completed parts and confirming downstream resets belongs to the full compound-exercise checkpoint.

## Next incremental checkpoint

After visual review of this new interaction:

1. Adapt the existing lab sign table to the current multipart controller. Let the learner supply interior points and signs.
2. Adapt the variation table through the same answer and persistence contracts, including learner-supplied values and arrows.
3. Complete the public five-question free-response flow with history, supplied-fact provenance, euro units and explicit written self-review. Preserve earlier attempt records and confirm any dependent-answer reset.
4. Connect the bounded equation/solution-set checker to existing curriculum activities while retaining the main exact real-set parser and unsupported-case review.
5. Continue the previously documented derivatives/tangents and later exam curriculum, keeping outstanding Stage 4 objectives visible.

The app's original bank, course items and IDs, adaptive model, exact real-set parser, public v1 problem/solutions and native storage were checked unchanged against the main reference. Stable v0.1.2 and the prior preview/lab worktrees remain clean. No stable release or update feed was published.
