# Desktop releases and updates

## Installed Linux app

The app checks release metadata when requested by the main process. Startup and daily checks can announce a new version while the app stays usable offline. The **Update now** button explains that it will download and restart. That single click authorizes download, a recovery backup and installation. A downloaded update can also be installed using **Restart & install** if an earlier attempt stopped after download.

`UpdateController` uses `electron-updater` 6.8.11 with `autoDownload = false`, `autoInstallOnAppQuit = false`, prereleases disabled and downgrades disabled. It sends `update:state` messages for checking, availability, download progress, readiness, installation and errors. Repeated clicks share an in-flight operation. Before installation, the main process must finish pending renderer saves and create its progress backup through the controller's awaited callback. A failed backup leaves the downloaded update available for a retry.

Install the application under a stable name such as `~/Applications/epsilon-math.AppImage`. Point the desktop launcher's `Exec` entry to that exact path. The updater replaces a filename without a version in place. If the original filename contains a version, the updater can move the new file to its new versioned name, which would require updating a launcher that still points to the old filename.

The update controller requires a packaged app on Linux with the `APPIMAGE` environment variable set by its launcher. Development runs and extracted app directories report that an installed AppImage is required. The installed file and directory must be writable by the current user. [AppImage update support](https://www.electron.build/docs/appimage/)

## Release feed

The build configuration names the public `TomasDelon/epsilon-math` GitHub repository. Electron Builder writes that provider to `resources/app-update.yml` inside the packaged app. Each published Linux release must contain its generated `latest-linux.yml` and the AppImage named in that file. Keep the generated version, filename, size and SHA-512 hash together. A draft release becomes available to installed apps after publication as the latest stable release. [Publishing configuration](https://www.electron.build/docs/publish/)

If the feed is later changed to a generic provider, its public URL can be `https://github.com/TomasDelon/epsilon-math/releases/latest/download/`. That choice belongs in the build configuration. Existing installations continue using the provider embedded when they were built. [Update setup](https://www.electron.build/docs/features/auto-update/)

The pinned updater checks the downloaded artifact against the checksum in the release metadata. Protect write access to the release repository because it supplies both the program and the metadata. The online documentation also describes newer APIs, including signed update manifests and `autoInstallEvent`. Dependency upgrades should be checked against their installed source and migration notes before those APIs are adopted.

## Build and publish

`ci.yml` type-checks, runs unit tests and launches the real Electron app on native Linux and macOS runners. It produces a Linux x64 AppImage and an Apple silicon DMG/ZIP as workflow artifacts.

The manually dispatched `release.yml` builds Linux, with optional macOS output, then creates a draft release using the version in `package.json`. The workflow uses GitHub's built-in token and refuses to replace an existing release. Update `package.json` and its lockfile for the next version, run the workflow, review the draft assets and publish it when ready.

Starting with v0.1.2, Mac installations use the dedicated Ed25519-verified DMG update driver, independent of electron-updater. The Mac upgrade test and packaged-app tests must pass before publishing. Each stable release needs both the Apple silicon DMG and its signed epsilon-mac-update.json manifest. See [macOS update architecture and release instructions](macos-updates.md). The older Prepare release workflow is a draft builder, not a sufficient publication gate.

## Verify the actual installation path

For a release check, use an isolated copy of the previous AppImage and a separate test profile. Launch that AppImage, create some progress, check for updates and click **Update now**. After the process restarts, verify the new app version, retained progress and stable executable path. Verify that the backup was completed before installation. Use a published update or a private local feed containing a real newer AppImage and its generated metadata.

The published-feed test runs as a normal Linux user with a display. Supply the older AppImage and the exact newer release artifact.

```bash
node scripts/update-e2e.mjs preview.AppImage released.AppImage 0.1.0
```

It copies the preview into a temporary directory, chooses an isolated profile, saves progress through the interface and checks the real update flow. It verifies the updater's restart, executable hash, recovery backup and retained data. Its process cleanup selects only processes carrying that test profile. Results go in `test-results/update-e2e.json`.

The controller's unit tests cover consent, progress events, concurrent requests, offline failures, backup failures, installer failures and unsupported installations. They complement the complete AppImage replacement test.
