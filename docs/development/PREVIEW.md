# Review builds

## Reconciliation candidate

The next candidate is `0.2.0-preview.9`, from `preview/reasoning-reconciliation`. Its source worktree is `/home/tomas/Projects/epsilon-math-reconciliation`; prior preview.8 and stable checkouts remain untouched. Review the new activity through **Home → Sciences Po → Skills → Derivative reasoning (Test skill)**. It is one whole-question derivative slice, not yet the complete dynamic-table integration.

The new `scripts/reasoning-e2e.mjs` runs alongside the five existing preview suites in development and against exact packaged Linux/macOS artifacts. It covers physical text/maths mode, shared keyboard behavior, equality geometry, save failure/retry, sticky help, native restart, explicit unsupported review, legacy drafts and two themes/four widths. Local Compute Engine parsing is bundled into one ESM adapter; no CDN, Node renderer privileges or relaxed CSP are introduced.

Visual approval is pending. Packaging does not promote or publish a stable release.

The preview is a separate application named **ε-math Preview**. Its bundle ID is
`com.tomasdelon.epsilonmath.preview`; its local profile is `epsilon-math-preview`.
It is for testing an exact candidate before its design is approved. The stable
application and stable release version remain separate.

## Build

Use the lockfile with `npm ci`. Run the original type, unit and Electron checks
against the stable build first, then build the preview on its target platform:

```sh
npm run typecheck
npm test
npm run build
npm run e2e
node scripts/package-preview.mjs linux
node scripts/preview-e2e.mjs
```

On Linux without a display, prefix the Electron checks with `xvfb-run -a`.
On an Apple Silicon Mac, use `node scripts/package-preview.mjs mac`. Mac builds
produce a DMG and ZIP; Linux builds produce an x64 AppImage. The package script
uses the immutable preview build channel and checks `dist/build-info.json`
before packaging. It never rewrites the stable `package.json`.

The approved figure candidate is `0.2.0-preview.3`. The approved stage 2 candidate is `0.2.0-preview.5`. The approved stage 3 candidate is `0.2.0-preview.6`. The approved stage 3A candidate is `0.2.0-preview.7`. The stage 4 candidate is `0.2.0-preview.8`; select its exact version with `EPSILON_PREVIEW_VERSION=0.2.0-preview.8` when packaging. To identify a later
candidate, use a new `major.minor.patch-preview.N` version.
Keep the workflow version in sync. Each platform writes a
`release-preview/preview-record-*.json` with source commit, dirty-source flag,
artifact filename, size and SHA-256. A review delivery must identify the exact
artifact and source commit. Build a clean committed tree for a final candidate.

## Current design checkpoint

The owner requested changes to `0.2.0-preview.1` (`7ef9366`): its question graphs
allowed answers to be read before calculation. Preview.2 (`294f86d`) corrected
this by showing the expression, task and input first, with graphs only after
Check feedback or explicit Show solution. Its Linux development and packaged
tests passed; Mac CI run 47540644518 exposed a timing assertion in the keyboard
test. The test now waits for its asynchronous accessibility state as well as visibility.

After trying preview.2, the owner requested removal of the solution's vertical
scrollbar and more space between mathematical lines. Preview.3 targets separate
block steps with 16 px gaps and natural height, preserving the graph constraint.
Its source `4b03a36` passed Linux and macOS verification in
[run 47541301141](https://github.com/TomasDelon/epsilon-math/actions/runs/47541301141).
The exact packaged Linux build was installed and opened for review. Owner visually approved the exact preview.3 candidate on 2026-12-05; subsequent adaptive designs require separate approval. Automated checks do not replace review.

## Local stage 2 review

Preview.4 is a historical separate review copy; its Linux and Mac CI passed but the owner requested design corrections. Preview.5 passed Linux and macOS CI and was visually approved on 2026-12-05; stage 3 is authorized. After first-run setup, select Home > Skills > Distribution & derivatives (Test skill). The figure fixtures are under Quadratics, Geometric sequences and Tangents. See STATUS.md for exact candidate and evidence. Neither stable publication nor new visual approval is implied.

## Install on Linux

```sh
bash scripts/install-preview-linux.sh /path/to/epsilon-math-preview-VERSION-linux-x64.AppImage SHA256
```

Use the SHA-256 in the matching preview record. The launcher is **ε-math Preview**.
The installer writes `~/Applications/epsilon-math-preview/` and
`~/.local/share/applications/epsilon-math-preview.desktop`. Do not use the stable
`install-linux.sh` for preview artifacts, as that installer targets the stable
application location.

## Install on Mac

Open the preview DMG and drag **ε-math Preview.app** to Applications. Its name and
bundle identity differ from the stable app. The preview has a valid ad-hoc code
signature, not Apple Developer ID notarization. A first-open security prompt may
require the user's approval through the normal macOS interface.

## Updates and data

Preview packaging has no publisher configuration or embedded `app-update.yml`.
The preview runtime also blocks the stable update operations. It does not
subscribe to the stable application's update feed. Download a new versioned
preview candidate when reviewing a later iteration; the stable one-button updater
continues to serve stable releases. An automatic preview update channel is not
implemented by this milestone.

The preview uses its own local progress. Do not select or copy the real study
database into a test environment. Keep personal photos and private course sources
out of the repository, CI artifacts and public installers.

## CI and release boundary

`.github/workflows/preview.yml` runs for `preview/**` branch pushes and manual
dispatches. It uses Linux and Apple Silicon macOS runners, checks the original
application, packages the separate preview, verifies its native identity and
tests the installed candidate. It only uploads test artifacts. It has no
permission or step to publish a GitHub release or update metadata.

Do not run the old `mac-updates.yml` workflow for previews. Its original fixture
versions and draft release are specific to stable `0.1.2`. Before a subsequent
stable release, parameterize and revalidate that workflow, run a real upgrade
test, and sign the verified Mac record on the release owner's computer. A stable
release must contain its Linux update metadata and signed Mac manifest together.

### Relevant upstream documentation

- [electron-builder v26 configuration](https://www.electron.build/v26/docs/configuration/)
- [electron-builder v26 configuration API](https://www.electron.build/v26/docs/api/app-builder-lib.interface.configuration/)

The package script uses the project's installed v26 configuration contract,
including `extraMetadata`, explicit `publish: null`, and `--publish never`.

## Stage 3 review

Preview.6 uses the original Home/Train shell. Select Sciences Po in the course picker, then Start diagnostic, Choose or a skill. The approved stage 2 bridge and figure fixtures remain accessible in the Skills grid. Algebra is selectable separately and unchanged. See COURSE.md and STATUS.md.

## Stage 3A review

Preview.6 has explicit visual approval and successful Linux/macOS CI. Preview.7 adds Function study (test skill) under Home > Sciences Po > Skills. Review the real five-part exercise, editable charts, manual written rubric, intermediate fact provenance, history and resume. No original private worksheet material is shipped. See MULTIPART.md and STATUS.md.

## Stage 4 review

Preview.7 was visually approved and both platform CI jobs passed. In preview.8 choose Sciences Po > Skills, then Quadratic roots, Arithmetic sums, Rational domains or Reference equations. See CURRICULUM_STAGE4.md for the new exact set and manual-expression input contracts, evidence and remaining coverage.
