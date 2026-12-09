# Stable 1.0.0 release candidate

2026-12-09. Owner authorized the public stable release after the audited preview.18, including a fresh Mac installation. The exact earlier macOS warning is unknown. The intended physical Mac remains unavailable.

The stable activation preserves the app ID, data path, update endpoints and existing public publisher trust anchor. The learning features are enabled for both channels, without weakening preview profile isolation or activating the preview updater. The 99 question prompts and corrections remain unchanged.

Both platform installers require actual native package regression tests and an exact old-profile compatibility test. Only authenticated production artifacts are eligible for release. Existing stable and review installations remain untouched. No private learner data or private keys are released.

Mac packaging uses ad-hoc bundle signing, not Developer ID or notarization. A passing code-signature integrity check does not establish Gatekeeper acceptance or the absence of malware. Do not disable system security or remove quarantine. Physical-device acceptance and the exact warning must be checked separately. For any actual damage or malware detection warning, stop and investigate rather than override it.

The audited preview.18 passed both native jobs. Stable activation type checking, 315 unit tests and the original 107-answer baseline have passed locally. Remaining checks and publication are tracked separately.
