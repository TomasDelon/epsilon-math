# Product acceptance: preview.17

9 December 2026. Owner authorized web migration, local question comments, encrypted developer feedback export and individual practice history. No stable publication or physical-device acceptance is implied.

## Migration

Settings > Import web progress > drop the old exported JSON or click Choose. The actual old standalone HTML was opened in a fresh test browser, one correct answer was entered, and its own export button generated the synthetic version-1 fixture. Only the fixture's dates were normalized. The source bank and previous review layouts remain unchanged.

The native importer validates JSON, size, counters and known containers, checks aggregate consistency and applies a revision-guarded transaction after a verified backup. Algebra records, XP, wins, earned rewards, review scheduling and daily totals are imported together. Existing desktop study records and preferences are preserved. Reimport of the same normalized snapshot is idempotent. Nonempty overlapping algebra histories are rejected rather than guessing how to combine cumulative counts. Full desktop snapshot restore is a separate existing action. No old history timestamps, raw answers or durations are fabricated.

## Feedback

Each current exercise card has a small accessible comment icon, including exam, course, algebra, compound and unscored figure examples. Reports carry the exact question ID, optional paper ID, timestamp, app version and comment. They are separate from grading and stay in the local SQLite database. Settings > Question feedback lists, removes and explicitly exports reports.

An encrypted export contains only the feedback records, encrypted with a new random AES-256-GCM key and nonce and authenticated metadata. The AES key is wrapped with the developer's RSA-3072 public key using OAEP SHA-256. Only the public key is distributed. The private key remains on atlas at ~/.config/epsilon-math-developer/feedback-rsa-v1.pem, owner-only permissions; back it up securely before changing machines. Key identifier 6bfc7614d2f96231. No GitHub token, server, telemetry, automatic upload or private key in the installer.

The learner can explicitly send the encrypted JSON to the developer. If GitHub is used as a repository for these files, use a private repository and random file names, never a public issue or plaintext commit. Encryption protects the report payload, not the upload account, file size or other transfer metadata. On atlas run node scripts/decrypt-feedback.mjs <encrypted-json> to inspect it offline; do not commit decrypted output. Local database and backups are not cryptographically encrypted at rest. Removing a local report does not remove previously exported copies or backups.

## History

New native SQLite journal tables store committed attempts, exact submitted raw answer, status, grading mode, help provenance where available, timestamp, question/paper IDs, app version for new records and measured foreground duration. Manual review updates the associated attempt; it does not become an automatic grade. Already saved detailed observations are recovered with null duration. Legacy cumulative web records are exported separately as algebra aggregates. Unscored figure previews are excluded from assessed attempt history. Unanswered exam slots are not counted as attempts.

The clock uses monotonic foreground question exposure while the window has focus and the answer is editable. It excludes the feedback dialog, corrections, background and long clock gaps. Checkpoints run every ten seconds and on navigation/save/close; idempotent segments are consumed at commit to avoid double counting or attaching stale time to a later attempt. Durations are not exact cognitive effort, may omit a final interval after a crash, and are null when unavailable. The raw learning snapshot and journal event commit in the same SQLite transaction. Existing revisions and backup integrity checks are retained.

Settings > Practice history gives a paginated list, exact raw answer, outcome and duration. Explicit history export contains learner answers and aggregates; share only by choice. No report comments included in history export. A normal progress JSON contains the learning snapshot, not the separate activity journal. SQLite backups include the journal tables. Reset learning progress retains local reports and historical attempts; it clears unfinished timing. The app does not automatically transmit logs or infer causes of mistakes.

## Verification and release

Type checking and 306 unit tests pass, including the new migration, encryption/tamper rejection, idempotency, reset and timing checks. Product-specific Electron test passes using the actual legacy export fixture, visible drag/drop, local question feedback, measured foreground timing, manual review, encrypted native export, history export, SQLite persistence and restart; zero remote practice requests and renderer errors. Earlier preview.16 CI completed successfully on both Linux and macOS (48141057484).

No learner data, private key or original private course materials included in Git. The new feature tests operate on temporary isolated profiles and synthetic reports. The exact installer, final regression and native CI outcomes are recorded at delivery. Physical Mac use, visual acceptance and stable promotion remain separate checkpoints.
