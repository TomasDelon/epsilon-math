# Mathematical figures

The preview uses the owner's existing **Mathematical Illustration Studio**, `math-diagram-engine` 1.0.0, as an external authoring dependency. It uses that engine's `plane`, `plot`, shape and label primitives, and its MathJax-to-SVG renderer. The original studio is not edited, bundled or started by ε-math.

## Runtime

The app loads committed standalone SVG images from `src/renderer/assets/figures/`. They contain their mathematical glyph paths and require no fonts, MathJax installation, network requests or Python service. Existing surrounding mathematics still uses KaTeX, and answer input still uses MathLive.

The authored asset set contains question and correction variants for each of the three figures, each in light and dark colors drawn from the existing app tokens. These asset names do not authorize displaying a graph before an answer. The calculation fixtures must show the expression and input first; graphs are disclosed only after Check produces feedback or explicit Show solution. The SVG viewBox is 420 by 240. Render images responsively with preserved aspect ratio. For a useful readable label size, display them up to 420 CSS pixels wide. Use the manifest's `alt` text and select the image matching the actual theme. These are learning illustrations, not clickable graphs or a graph editor.

The sequence uses separate points at integer indices. It is not drawn as a continuous curve. The tangent correction includes a rise/run triangle. Although question assets omit explicit root, vertex, limit and slope annotations, their geometry and grid can still disclose an answer. Preview.2 (`294f86d`) corrected the disclosure issue reported against preview.1 (`7ef9366`). A future graph-reading activity would need its own objective and approval.

After reviewing preview.2, the owner requested correction of the solution's vertical scrollbar and crowded mathematical lines. Preview.3 uses separate block steps with a 16 px gap and natural content height as its target layout. This changes presentation around the figures, not the mathematical scene models. Verification and design approval for preview.3 are pending.

## Regeneration

Install the exact authoring dependency `mathjax-full@3.2.2` in a private copy of the owner's studio if it is not already present. Do not run that studio's complete build just to regenerate ε-math assets, because its public gallery is an independent product.

Run from the ε-math checkout:

```bash
EPSILON_FIGURE_ENGINE_DIR=/absolute/path/to/reviewed/studio node scripts/generate-figures.mjs
npm test
```

`authoring/figures/engine-source.json` pins the SHA-256 of the three engine inputs. Regeneration refuses modified inputs or a different MathJax version. Update those hashes only after reviewing and testing an intended upstream revision. The generator compiles the necessary engine modules into a temporary directory, renders the twelve fixed scenes, writes their hashes and exact models to `manifest.json`, and removes the temporary bridge. No generated timestamp is included, so identical inputs produce identical output.

The new scene source remains editable in `authoring/figures/scenes.mjs`; mathematical functions, domains and expected invariants live in `models.mjs`. The scene API preserves access to the engine's native SVG escape hatch for trusted reviewed authoring, although these fixtures do not need raw SVG. No learner-supplied SVG, TeX macros or executable scene modules enter this authoring path.

## Provenance and redistribution

The recovered upstream engine is private and has no explicit redistribution license. Its implementation is **not copied into this repository or release**. This integration publishes only independently authored ε-math scenes and their rendered illustrations. Source hashes identify the reviewed external authoring input without shipping it or exposing local paths. A public reusable engine package can be added later if the owner chooses a license.

Generated mathematical glyph paths originate from MathJax 3.2.2, under the Apache License 2.0. The figure directory includes the applicable license and copyright notice. This does not change the license of the external studio's implementation.

## Verification

The focused unit tests check exact roots and vertex, a positive decreasing zero-indexed geometric sequence, tangent value and derivative slope, rise/run geometry, actual projected sequence coordinates, question/correction disclosure, asset hashes, local-only references, accessibility metadata and unique IDs. Curves are sampled only on their declared continuous finite segments and clipped to the mathematical plotting region. These three fixtures have no poles or discontinuities; this is not a general discontinuity detector.

Electron review separately checks the actual app in both themes and narrow layouts, including whether the figures are legible, correctly placed and free of clipping. Preview.3 (`4b03a36`) passed Linux and macOS run 47541301141, including packaged applications, expression-first calculation, correction-stage graph disclosure, solution scroll sizes, mathematical content bounds and gaps between steps at widths from 360 to 1180 pixels. The exact Linux build was also installed and opened on the owner's desktop. Unit tests and screenshots do not substitute for the owner's approval of the integrated interface.
