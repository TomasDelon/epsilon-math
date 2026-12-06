# Design approvals

| Surface | Status | Scope |
| --- | --- | --- |
| Existing v0.1.2 application | Preserved baseline | Four tabs, approved settings, yellow palette, existing practice and rewards |
| Mathematical figure preview.1 (`0.2.0-preview.1`, `7ef9366`) | Changes requested | Question graphs and grid disclose answers before calculation; design not approved |
| Mathematical figure preview.2 (`0.2.0-preview.2`, `294f86d`) | Changes requested | Graph disclosure corrected; solution shows a vertical scrollbar and crowded mathematical lines |
| Mathematical figure preview.3 (`0.2.0-preview.3`, `4b03a36`) | Visually approved by owner (2026-12-05); verified | Linux/Mac checks passed; installed and open on Linux. Separate block solution steps, 16 px spacing and natural height; expression/input first and correction-only graphs |
| Adaptive lesson (stage 2; preview.4, `35139aa`) | Linux/Mac CI passed; changes requested by owner | From signs to derivatives; independently authored finite variants, sticky assistance, recall/method observations, bounded repair, delayed review; unscored. See [ADAPTIVE_LESSON.md](ADAPTIVE_LESSON.md) |
| Adaptive lesson (stage 2; preview.5, `d84d5b5`) | Linux/macOS verified; visually approved by owner (2026-12-05) | Compact short equations; automatically adjusted support per skill without toggles; test skills inside normal Skills grid, no special feature panels. |
| Course selection, diagnostics and recall queue (stage 3; preview.6, `e4987de`) | Linux/macOS verified; visually approved by owner (2026-12-06) | Select Algebra/Sciences Po in original shell; 3 adaptive skills, short diagnostic, atomic recall, deterministic review queue, separate evidence, resumable sessions. See [COURSE.md](COURSE.md). |
| Stage 4 initial curriculum (preview.8, `e6a4082`) | Linux/macOS verified; opened on Linux; visual approval pending | 18 new skills, exact rational set entry and explicit manual expression route; see [CURRICULUM_STAGE4.md](CURRICULUM_STAGE4.md). |
| Reasoning reconciliation Gate 1 (preview.9, `bc99a33`) | Linux/macOS verified; installed on Linux; visual approval pending | Whole-question public derivative, reused document editor, per-line feedback and versioned SQLite assessment; no prescribed intermediate input fields. Exact source, installer and evidence: [RECONCILIATION_PREVIEW9.md](RECONCILIATION_PREVIEW9.md). |
| Full reconciliation and exam practice (preview.10) | Linux/macOS verified; installed on atlas; visual acceptance pending | Dynamic tables, retained revisions, free-answer exam sessions, expanded curriculum, graph reading/sketching, draft recovery and follow-up practice. See [RECONCILIATION_PREVIEW10.md](RECONCILIATION_PREVIEW10.md). |
| Response expectations and learner usability (preview.11, `10bab89`) | Linux/macOS verified; installed and open on atlas; owner visual acceptance pending | Clear response formats, discoverable writing controls, wrapping prose with reusable mathematical working, plain feedback and resumable session actions. See [USABILITY_PREVIEW11.md](USABILITY_PREVIEW11.md). |
| Multi-part exercises (stage 3A; preview.7, `cdef873`) | Linux/macOS verified; visually approved by owner (2026-12-06) | One real five-part exercise, semantic inputs, detailed correction, Continue/history, fact provenance and resume; initial fixture unscored. Review before bulk import; see [MULTIPART.md](MULTIPART.md) |

The instruction to proceed authorizes building and testing the candidate. It does not record approval of a visual design the owner has not tried. Record approval against a precise candidate version and source commit, including its scope and any requested changes.

The requested teaching constraint applies to calculation exercises: a graph must not provide the answer before the learner calculates it. Removing root or vertex labels while leaving a readable grid is insufficient. Graph-reading activities would require a separately defined objective and review.

The requested presentation correction is readable spacing between mathematical steps without an internal vertical scrollbar. Passing automated layout checks will support, but not replace, review of the actual candidate.

2026-12-05: owner explicitly stated “Apruebo visualmente preview.3. Registra la aprobación y comienza la etapa 2.” Approval applies to the actual verified figure candidate `4b03a3607bdcc72af80492e103f227a006aeb450`, including calculation-first disclosure, spacing and natural solution height. It authorizes stage 2, not its future design or stable publication.

2026-12-05: owner reviewed preview.4. The interior capabilities and general behavior were accepted as a basis, not as full design approval. Requested: short equalities on a single line, automatic per-skill support that fades and returns according to difficulties, no manual help-level buttons, and no separate feature cards at the top of Home or Train. Test skills in the normal grid are permitted. Preview.5 must be reviewed in the actual app.

2026-12-05: owner explicitly stated “Apruebo visualmente preview.5. Registra la aprobación, verifica macOS y continúa con la siguiente etapa.” Approval applies to source `d84d5b5356fa5104ef553097c00339a05d666828`, automatic per-skill assistance, compact short equations and the normal Skills layout. CI run 47568651213 subsequently confirmed success on both platforms. This authorizes stage 3; its design and stable promotion are not yet approved.

2026-12-06: owner explicitly stated “Apruebo visualmente preview.6. Registra la aprobación, verifica la CI y comienza la etapa 3A de ejercicios compuestos.” Approval applies to source `e4987decdb2fececbe2c3b6c7f7123872a90d4ca`. CI run 47580350620 passed Linux and macOS. Stage 3A is authorized; its design and stable promotion are not yet approved.

2026-12-06: owner explicitly stated “Apruebo visualmente preview.7. Registra la aprobación, verifica la CI y comienza la integración progresiva del currículo.” Approval applies to source `cdef873467d7cc140df6b6003329b3ba6158a15b`, the five-part interaction, semantic inputs, correction history and fact provenance. CI run 47584165929 passed Linux/macOS. Authorizes progressive curriculum integration; not a new stable release or blanket approval of new answer types.

2026-12-06: owner requested reconciliation of the implemented Reasoning Lab r6 with the main application. This authorizes isolated incremental development and real installable review checkpoints; it does not visually approve preview.8, the lab, preview.9 or a stable release.

2026-12-06: owner instructed “haz todo tu de manera autonoma.” This authorizes completing implementation, testing, packaging and documentation through further reviewable previews without asking to begin each stage. It does not record visual acceptance of preview.8, preview.9 or preview.10, physical-Mac acceptance, or stable promotion.

2026-12-06: owner said “let’s go” after the usability assessment and proposed preview.11. This authorizes implementation, tests and a separate installable candidate. It does not record visual acceptance of the chat mockups or the installed result.

2026-12-06: owner requested accumulated ergonomics changes to be implemented. Preview.12 groups skills, adds search and direct exam access, simplifies response instructions, compacts corrections, improves vertex and sequence examples, and bundles XCharter Math for native MathML. Full typography migration, owner visual acceptance and stable publication are not claimed. See [ERGONOMICS_PREVIEW12.md](ERGONOMICS_PREVIEW12.md).

2026-12-06: preview.12 reviewed; owner requested correction of the jumping topic control, session-switch dialog, non-MathLive set input, missing diagrams and inconsistent Continue placement. Preview.12 is not visually approved. Preview.13 is a separate candidate with shared interaction contracts. See [INTERACTION_PREVIEW13.md](INTERACTION_PREVIEW13.md). Visual acceptance and stable promotion remain pending.

2026-12-06: after the source-grounded exam-focused plan, the owner instructed “Do it”. This authorizes preview.14 implementation, isolated installation and verification. The six-topic preparation scope excludes multivariable work by the owner's newer instruction; historical data remains preserved. Complete exam questions, compact corrections, short optional sessions, automatic per-skill help and semantic feedback are implemented for review. This is not visual approval of preview.14, a physical Mac pass or authorization to promote an unaccepted stable release. See [EXAM_FOCUS_PREVIEW14.md](EXAM_FOCUS_PREVIEW14.md).
