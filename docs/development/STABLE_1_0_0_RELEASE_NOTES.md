# ε-math 1.0.0

First stable Sciences Po edition. Offline mathematics practice with 99 authored question units across six examination topics, free mathematical reasoning, sign and variation tables, adaptive assistance and exam practice.

- Local progress, rewards, drafts and recovery backups.
- Import the old web progress JSON in Settings > Import web progress.
- Local attempt history and optional encrypted question feedback export.
- No automatic sharing of answers or comments.

## Installation

Linux x64: download the AppImage and keep its executable filename fixed for future updates.

macOS: the DMG supports Apple Silicon (M-series processors), macOS 13 or later. Open the DMG and drag ε-math into Applications. The application is ad-hoc signed, **not Apple Developer ID signed or notarized**. A native code-signature integrity check is not Apple malware certification. Gatekeeper can still reject the application.

Verify the downloaded DMG against the published SHA-256 checksum. If macOS displays a security warning, distinguish an unverified-developer warning from an actual malware or damaged-app alert. Follow [Apple's official guidance](https://support.apple.com/en-us/102445). If macOS reports damage, known malware, or that the app will harm the computer, do not open it. Do not disable Gatekeeper or remove quarantine attributes.

## Verification

The exact stable packages are tested on Linux and Apple Silicon macOS runners, with isolated profiles created by the previous 0.1.2 release. The native tests verify learning functionality, import/export, preservation of old progress and local persistence. See the accompanying production records. The physical Mac and browser-download Gatekeeper experience have not been independently tested. A full automatic 0.1.2-to-1.0.0 binary replacement test has not been rerun for these exact packages; the existing signed update mechanism is retained.

Native MathML uses XCharter Math. Editable MathLive and pre-rendered illustration typography remain partially different. Unsupported written reasoning requires manual comparison. Eleven moderate build-tool advisories remained at the pre-production audit; the runtime npm audit and high-severity dependency gate passed.

