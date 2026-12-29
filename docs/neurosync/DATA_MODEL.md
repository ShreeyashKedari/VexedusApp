# NeuroSync Data Model & Mastery Framework

## Learning Event Schema

Every event passes through `NeuroSyncGovernance.validateEvent()` before storage:

| Field | Type | Purpose |
| --- | --- | --- |
| `id` | string | Unique event identifier |
| `learnerId` | string | Local learner identifier (`"local-learner"`) |
| `conceptId` | string\|null | Target concept in the knowledge graph |
| `activityId` | string\|null | Lesson, quiz item, intervention, or 3D structure ID |
| `type` | enum | Allow-listed event type (e.g., `lesson.opened`, `structure.inspected`, `assessment.submitted`, `identification.submitted`, `reasoning.submitted`, `hint.requested`, `intervention.verified`, `revision.completed`, `evidence.contested`) |
| `timestamp` | number | Unix epoch ms |
| `outcome` | object | Sanitized scalar evidence (`correct`, `isIndependent`, `dimension`, `selectedIndex`, `selectedMesh`, `confidence`, `score`, `misconceptionId`, `evaluationMethod`, `limitation`, etc.) |
| `context` | object | `{ mode, difficulty, dataClass: "minimal-educational" }` |
| `provenance` | object | `{ source, version, automated }` |
| `integrity` | string | Deterministic FNV-1a 32-bit digest over canonical event fields |

Disallowed event types (e.g., behavioral surveillance) are rejected immediately.

## Learner State & Competency Schema

Each concept in `state.competencies[conceptId]` tracks:

- **`explorations`**: Activity count from viewing lessons, inspecting structures, or entering VR. **Never grants mastery.**
- **`evidenceCount` / `independentCount` / `hintAssistedCount`**: Count of real evaluative evidence items.
- **`dimensions`**: Separate accuracy records for `recall`, `conceptual`, `reasoning`, `application`, `practical`, `retention`, and `transfer`.
- **`demonstratedMastery`** (boolean): True only when **all** competency-specific criteria are met (minimum evidence, minimum independent items, weighted accuracy threshold, required cognitive dimensions, 3D identification if required, reasoning if required, and zero unresolved misconceptions).
- **`inferredEstimate`** (`0..1 | null`): Weighted accuracy multiplied by retention decay factor (`null` when unassessed).
- **`uncertainty`** (`0.08..1.0`): Starts at `1.0`; decreases with evidence count and dimension diversity; increases with active misconceptions and retention decay.
- **`selfConfidenceAvg`** (`0..1 | null`): Tracked **strictly separately** from mastery to detect overconfidence gaps.
- **`misconceptions`**: Active or resolved records `{ id, label, detectedAt, evidenceIds, count, resolved, resolvedAt }`.
- **`prerequisiteStatus`**: `"unknown" | "missing" | "developing" | "met"`.
- **`retention`**: `{ status: "none" | "fresh" | "due" | "overdue" | "verified", lastEvidenceAt, nextReviewAt, intervalHours, decayFactor }`.

## Mastery Progression Stages

Descriptive stages (not universal certifications):
1. **`unassessed`**: No lesson views or assessment evidence.
2. **`introduced`**: Explored via lesson/3D/VR, but zero evaluative evidence.
3. **`developing`**: Some assessment evidence exists, or an active misconception blocks mastery.
4. **`competent`**: All concept-specific mastery criteria satisfied with independent evidence and zero active misconceptions.
5. **`proficient`**: Competent + retention verified OR high accuracy (≥90%) across ≥3 cognitive dimensions with extra evidence.
6. **`advanced`**: Competent + retention verified + successful transfer/application evidence.

## Privacy & Recovery

- On-device `localStorage` key: `vxNeuroSyncState_v1`.
- Corrupted JSON or incompatible schema versions gracefully recover to a clean state without crashing VEXEDUS.
- Learners can inspect/copy their full JSON export and contest individual events with append-only correction notes (`evidence.contested`).
- Resetting learning data clears all local evidence while keeping accessibility/theme/sound preferences intact.
