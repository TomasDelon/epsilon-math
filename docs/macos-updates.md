# macOS update architecture

## Scope and trust

The Apple Silicon application uses a dedicated native update driver. The existing Linux AppImage updater is unchanged. No updater server or paid Apple Developer account is required. Application signing is ad-hoc (valid bundle integrity, but not Apple Developer ID notarization). macOS may still ask the owner to approve an app or permission to manage applications; never disable Gatekeeper or strip quarantine attributes.

A fixed release channel is compiled into the application. An Ed25519 public key authenticates a small manifest containing the stable version, bundle ID, platform, architecture, expected filename, exact size and SHA-256 digest. The private key is held by the release owner on Linux at a mode-0600 path outside the checkout: ~/.config/epsilon-math-release/mac-update-ed25519.pem. Keep a securely backed-up copy of this key; losing it means existing installations cannot authenticate subsequent releases under the same key. The key must never be embedded in the app, included in a release, committed to Git, or printed in logs.

Manifest URLs and redirects are limited to HTTPS GitHub release hosts. A test-only build channel uses an ephemeral key and loopback endpoint. These are compiled into isolated fixture binaries and never uploaded as releases. Production builds reject loopback and HTTP URLs.

## User flow

The main process checks for updates after startup and daily, and Settings also offers Check for updates. Updates are announced without automatically downloading executable code. Update now downloads the selected release and shows progress. Only after signature, exact length, SHA-256, native bundle version/identity/architecture and strict macOS code-signature checks does installation proceed.

Before installation, the current renderer finishes pending saves and a consistent SQLite recovery backup is created. The installation cannot proceed if progress is stored inside the application bundle. All user data, preferences, rewards and local photo assets are outside the executable and are untouched by updates.

A private staging directory on the same filesystem contains the verified disk image, the extracted app and a small native helper. The helper is launched without privilege escalation, registers for the exact parent process exit, then atomically exchanges the installed and staged bundles using renameatx_np with RENAME_SWAP. It opens the installed app using the normal macOS launch mechanism. A launch-command failure attempts an atomic reversal. The old bundle is retained until the new app confirms its renderer has reached the learning screen with its progress database open. If confirmation is absent, the old bundle is left in the private recovery directory; it is not silently discarded. A new macOS security prompt or a user-managed, unwritable Applications directory can still require intervention. There is no root helper or system-wide security change.

## Publishing

Each stable release must include the verified Apple Silicon DMG and its signed epsilon-mac-update.json manifest, together with the Linux AppImage and Linux update metadata. Publishing a newer release without the Mac manifest would leave the latest-release Mac channel unavailable until corrected; use drafts and publish only complete releases.

The Mac upgrade workflow creates two real test packages with an ephemeral signing key, exercises the UI against a loopback release feed, rejects a bad signature and corrupted DMG, verifies a real replacement and restart, checks saved progress and backup integrity, then builds and tests the production package with the production trust anchor. Only the production DMG and verified release record are staged in a draft. The owner signs the verified record on Linux:

```sh
node --import tsx scripts/sign-mac-release.mjs /path/to/mac-release-record.json /path/to/epsilon-mac-update.json
```

Upload the manifest along with the remaining verified release assets before publishing. Do not edit the manifest after signing. The verified build record's size and hash must match the DMG being published.

## Limits

The present supported Mac architecture is arm64 (Apple Silicon) and macOS 13+. The native upgrade test is run on macOS 15 in CI. The intended user's actual Mac, browser-download quarantine behavior and any OS permission prompts are a separate real-device acceptance check. Code signing integrity and Ed25519 publisher authentication do not constitute Apple notarization. Recovery preserves the old bundle and the SQLite backup; full automatic rollback after all possible failures or incompatible future schema migrations is not claimed. Keep future progress schemas backward-compatible or add an explicit migration-and-recovery test before release.
