# NeuroSync Adaptive Decision Engine & Testing

## Adaptive Loop

`OBSERVE → MODEL → DIAGNOSE → DECIDE → ADAPT → VERIFY → UPDATE`

### Priority Order in `engine.decide()`

Every recommendation emits an explicit human-readable `reason` derived from live learner evidence:

1. **Spaced Revision (`spaced-revision`)** — When an already-assessed concept crosses its review interval (`due` at `intervalHours`, `overdue` at `2× intervalHours`; default `72h`). Successful revision doubles the interval (up to `720h` / 30 days) and sets retention to `verified`.
2. **Active Misconception (`address-misconception`)** — When distractor analysis or error evidence flags an unresolved misconception. Selects the misconception's authored remediation strategy (`analogy`, `worked-example`, `demonstration-3d`, `socratic`, or `retrieval`) and pairs it with a follow-up check.
3. **Missing Prerequisite (`remediate-prerequisite`)** — When an upstream prerequisite concept has an unresolved misconception or estimate `< 0.60`. Reroutes the learner to the prerequisite before advancing.
4. **Memorization Without Understanding (`verify-reasoning`)** — When recall accuracy `≥ 75%` while conceptual or reasoning accuracy `< 60%`. Selects `socratic` or `worked-example` explanation plus a reasoning check.
5. **Next Unmastered Competency**
   - `diagnostic-check`: zero evidence recorded yet.
   - `identify-3d`: conceptual familiarity exists, but required 3D BodyParts3D identification is missing.
   - `advance-evidence`: additional independent evidence needed.
6. **Transfer Challenge (`challenge-transfer`)** — Offered once core criteria across evaluated heart concepts are met.

### Verification Rule

`engine.verify(interventionId, followUpResult)` resolves an active misconception **only** when the linked follow-up assessment succeeds. Failed verification leaves the misconception active and triggers another adapted cycle.

## Automated Testing

Run locally or in CI with:

```bash
node --test tests/neurosync.test.js
```

Covered scenarios:
- Verified BodyParts3D mesh reference & provenance integrity.
- Lesson exploration alone never grants mastery.
- Single correct answer never proves mastery; confidence stays separate from mastery.
- **Learner A** (strong terminology, pulmonary artery oxygenation misconception → 3D demo + flow intervention → misconception persists on failed verify → resolves only on passed verify).
- **Learner B** (strong recall, weak mechanism reasoning → Socratic/worked-example intervention).
- **Learner C** (mastered overview, simulated +8 day gap → overdue retention → spaced revision → verified & extended interval).
- Prerequisite rerouting (`heart.double-circulation` blocked by weak `heart.pulmonary-circuit`).
- Written reasoning honest limitation tag (`rubric-keyword-assisted`, `reviewRequired: true`).
- Persistence round-trip, tamper detection via FNV-1a digest, malformed JSON recovery, contest notes, JSON export, and reset.
- Governance rejection of disallowed event types (`spy.keystrokes`).

## Next Recommended Milestone

1. Add a real **Three.js Raycaster** tap-on-mesh mode so `interactive-3d-id` challenges let learners tap directly on the spinning 3D heart anatomy (in addition to selecting mesh labels).
2. Review and expand the authored HSC Class XII Biology question bank and misconception triggers with a subject teacher.
3. Add a second knowledge pack (*Physics: Beyond the Event Horizon*) using the exact same `NeuroSyncEngineFactory.createEngine()` interface to prove cross-domain reuse.
