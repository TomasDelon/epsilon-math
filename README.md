# ε-math

Offline algebra practice with a yellow, minimal interface, MathLive input, optional sounds and personal rewards. The exercise bank covers 107 substitution problems across 12 categories, including negative distribution, powers, nested replacements and fractions.

## Install

The first release targets Linux x64. Download the AppImage from GitHub Releases and keep it at a stable path such as `~/Applications/epsilon-math.AppImage`. Give it executable permission and launch it. On first run, choose the folder where you want your progress stored. [Releases](https://github.com/TomasDelon/epsilon-math/releases)

```bash
install -Dm755 epsilon-math-0.1.0-linux-x86_64.AppImage "$HOME/Applications/epsilon-math.AppImage"
"$HOME/Applications/epsilon-math.AppImage"
```

The desktop launcher should point to that stable filename. Linux updates can then replace the executable at the same path. The app checks release metadata and shows an available update. Click **Update now** to download the update, save a recovery backup and restart into the new version.

For Apple silicon Macs (macOS 13 or later), download the DMG from Releases, drag ε-math into Applications, eject the disk image, and open the application. Beginning with version 0.1.2, Mac updates work inside the installed app using the signed release channel. The app is ad-hoc signed, not Apple-notarized, so macOS can require normal per-app approval. See the [Mac update guide](docs/macos-updates.md).

## Practice

- Answer from memory using the physical keyboard or the on-screen mathematics keyboard.
- Check your result, read a targeted correction when needed and try another problem using the same skill.
- Due reviews return over expanding intervals. Category mastery reflects those reviews.
- Independent answers on new or due exercises count toward ranks and the optional daily goal.
- Sound can be toggled from the interface. Streak milestones and achievements have visual feedback too.

## Sciences Po exam review candidate

The isolated `0.2.0-preview.14` candidate focuses preparation on six topics: sequences, quadratics, reference functions, differentiation, tangents and function study. It presents complete exam-style questions, two original practice versions and a separate mixed exam, with automatic assistance, compact correction and recoverable free mathematical writing. Multivariable material is excluded from new preparation paths; historical records and the stable algebra application remain preserved.

The 33 editorial question units per form describe a bounded practice bank, not a mandatory completion target or an official marking scheme. Manual reasoning review remains distinct from automatic checks. Native MathML uses XCharter Math; editable MathLive and outlined figure labels retain their existing fonts.

See the [current user guide](docs/development/PREVIEW14_USER_GUIDE.md) and [scope, contracts and verification](docs/development/EXAM_FOCUS_PREVIEW14.md). Owner visual acceptance, the intended physical Mac trial and stable publication remain separate checkpoints.

## Your data

Progress is stored in `progress.sqlite` in the folder selected during setup. The app uses transactional saves with revision checks and consistent SQLite backups in its `backups` subfolder. Settings provides JSON import/export, a manual backup and a button to open the data folder. Use Backup or Export when making a copy while the app is running.

The small application profile stores the selected data-folder path. Its default location is `$XDG_CONFIG_HOME/epsilon-math` on Linux, usually `~/.config/epsilon-math`, and `~/Library/Application Support/epsilon-math` on macOS. An optional `personal-reactions.json` in that profile supplies local reaction photos.

Practice works offline. There is no account, analytics service or hosted progress database. Release checks contact GitHub, and an approved update downloads its application files. The public source and release builds use the bundled prize illustrations. Personal reaction photos stay in the local profile.

## Develop

Use Node.js 24 and install the pinned dependencies from the lockfile.

```bash
npm ci
npm run typecheck
npm test
npm start
```

Build and exercise the real Electron app with the following commands. Linux CI uses a virtual display.

```bash
npm run build
xvfb-run -a npm run e2e
npm run package:linux
```

On macOS, run `npm run e2e` directly and use `npm run package:mac` for native packages. Packaged artifacts go in `release/`.

`EPSILON_PROFILE_DIR` selects a separate profile for testing. `EPSILON_DISABLE_UPDATE_CHECK=1` disables scheduled update checks during an isolated test. Each test profile keeps its own configuration and progress folder.

## Releases

Release drafts are not ready for publication until both desktop platforms and their update metadata are complete. Update `package.json` and the lockfile, adapt the verified Mac upgrade workflow for the new version, and validate both platforms. Sign the verified Mac release record locally and attach its signed manifest. Do not publish a Linux-only draft as the latest stable release. See [the update and release guide](docs/updates.md) and [the Mac update guide](docs/macos-updates.md).

## License

Application code is available under the [MIT license](LICENSE). Vendored fonts, mathematical libraries and other dependencies retain their respective licenses, listed in [third-party notices](THIRD_PARTY_NOTICES.md).
