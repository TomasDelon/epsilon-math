# ε-math

Offline algebra practice with a yellow, minimal interface, MathLive input, optional sounds and personal rewards. The exercise bank covers 107 substitution problems across 12 categories, including negative distribution, powers, nested replacements and fractions.

## Install

The first release targets Linux x64. Download the AppImage from GitHub Releases and keep it at a stable path such as `~/Applications/epsilon-math.AppImage`. Give it executable permission and launch it. On first run, choose the folder where you want your progress stored. [Releases](https://github.com/TomasDelon/epsilon-math/releases)

```bash
install -Dm755 epsilon-math-0.1.0-linux-x86_64.AppImage "$HOME/Applications/epsilon-math.AppImage"
"$HOME/Applications/epsilon-math.AppImage"
```

The desktop launcher should point to that stable filename. Linux updates can then replace the executable at the same path. The app checks release metadata and shows an available update. Click **Update now** to download the update, save a recovery backup and restart into the new version.

CI also builds an Apple silicon macOS DMG/ZIP. Those builds use manual installation. macOS automatic updating requires signing and a separately verified delivery path.

## Practice

- Answer from memory using the physical keyboard or the on-screen mathematics keyboard.
- Check your result, read a targeted correction when needed and try another problem using the same skill.
- Due reviews return over expanding intervals. Category mastery reflects those reviews.
- Independent answers on new or due exercises count toward ranks and the optional daily goal.
- Sound can be toggled from the interface. Streak milestones and achievements have visual feedback too.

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

The manual Prepare release workflow validates and builds the selected platforms, then creates a draft GitHub release. Update `package.json` and the lockfile before preparing a new version. Review the generated AppImage and `latest-linux.yml` together before publishing. See [the update and release guide](docs/updates.md) for the installation test and provider details.

## License

Application code is available under the [MIT license](LICENSE). Vendored fonts, mathematical libraries and other dependencies retain their respective licenses, listed in [third-party notices](THIRD_PARTY_NOTICES.md).
