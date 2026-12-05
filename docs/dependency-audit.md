# Dependency audit

Audit date: 2026-12-05. Release baseline: ε-math 0.1.0.

## Results

The installed, locked production dependency graph returned **zero known npm security advisories** from `npm audit --omit=dev --json`. The production graph contains 17 packages, including the direct dependency `electron-updater@6.8.11`.

The full `npm audit --json` returned **12 affected packages: 11 moderate and 1 high**. All findings belong to the development dependencies introduced by `electron-builder@26.18.0`. Several entries count a dependent package because its transitive dependency is affected.

| Underlying package | Locked version | Advisory findings | Dependency path |
| --- | --- | --- | --- |
| `tar` | 7.5.24 | High. Archive extraction and resource-exhaustion advisories affect this version. The current patched version covering all reported findings is 8.0.2. | `app-builder-lib`, also `@electron/rebuild → node-gyp` |
| `glob` | 7.2.3 | Moderate. An absolute ignore pattern can be bypassed when the working directory or root contains braces. Patched in 14.0.6. | `@electron/asar`, also `electron-winstaller → temp → rimraf` |
| `minimatch` | 9.0.9 and 10.2.6 | Moderate. Glob expansion can amplify work, and escaping can produce an incorrect literal match. The current patch covering both findings is 11.0.8. | `@electron/universal` and `app-builder-lib` |

The relevant advisories provide the affected ranges and patched versions. [Tar resource exhaustion](https://github.com/advisories/GHSA-7c32-79xj-j3jp), [tar symlink containment](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4), [glob ignore pattern](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249), [minimatch escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4).

## Exposure in this release

The affected packages run during packaging and native-module build preparation. The shipped application uses `electron-updater` and the Electron runtime. Practice content and personal progress use local assets and validated JSON snapshots. Imported progress enters the SQLite persistence code.

The current build targets are Linux AppImage and macOS DMG/ZIP. `npmRebuild` is `false`, and application persistence uses Electron's built-in `node:sqlite`. Packaging downloads use the build tools' configured upstream sources. The build remains sensitive to the integrity of those tools and downloaded archives.

The audit result records npm advisory coverage for the exact locked packages. Electron and Chromium security updates also depend on keeping the pinned Electron release current.

## Compatibility check and release decision

The project lockfile is retained for 0.1.0. A global major-version override would change APIs used by the build chain.

An isolated `tar@8.0.2` check confirmed that CommonJS loading, asynchronous archive creation and file-based extraction with `strip` work with the call forms used by `app-builder-lib`. The streaming form used by `node-gyp@12.4.0` failed. Its `pipeline(source, tar.extract(options))` call expects a Node writable stream, while the new `extract()` API returns a promise. The compatibility check produced `ERR_MISSING_ARGS` from `node:stream/promises.pipeline`.

A global `glob@14.0.6` override also requires a coordinated consumer upgrade. The installed `rimraf@2.6.3` calls the module as a callback function, and `@electron/asar@3.4.1` promisifies its callback API. Modern glob uses a different module and asynchronous API.

Future dependency maintenance should update the affected build consumers together and verify packaging on both release platforms. A scoped `app-builder-lib → tar@8.0.2` override can be evaluated independently, with the remaining `node-gyp` findings tracked until its streaming extraction is compatible. Changes to glob and minimatch require verification of archive contents and file-selection behavior.

## Reproduction

Run these commands from the project directory using the committed lockfile.

```sh
npm ci
npm audit --omit=dev --json
npm audit --json
npm ls tar glob minimatch rimraf @electron/asar @electron/rebuild --all
```

The recorded checks used Node.js 24.22.3. Direct tooling versions were `electron@45.6.1`, `electron-builder@26.18.0`, `esbuild@0.28.2`, `playwright@1.65.2` and `typescript@7.0.2`.
