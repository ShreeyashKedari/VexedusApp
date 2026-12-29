# NeuroSync Core Intelligence — Foundation v1.0

**NeuroSync** is the core educational intelligence technology **inside VEXEDUS** (Virtual Experiential Education System). It is not a separate application, standalone platform, or chatbot — it is the modular intelligence layer that coordinates all seven foundational capabilities of VEXEDUS inside the existing Android WebView application.

## Integrated Capabilities & Module Responsibilities

| Capability | Module | Responsibility |
| --- | --- | --- |
| **Knowledge Intelligence** | `app/src/main/assets/neurosync/knowledge-heart.js` | Reusable domain → subject → topic → concept graph, prerequisite DAG, provenance metadata, misconception catalog, and verified BodyParts3D mesh mappings (`heart.glb`). |
| **Curriculum Intelligence** | `app/src/main/assets/neurosync/knowledge-heart.js` | `hsc-xii-heart-v1` pathway mapping lessons to concepts, difficulty tiers, prerequisite checks, and remediation rerouting. |
| **Instruction Intelligence** | `app/src/main/assets/neurosync/knowledge-heart.js`, `engine.js` | Deterministic strategy selection (`direct`, `analogy`, `worked-example`, `socratic`, `demonstration-3d`, `retrieval`, `spaced-revision`) backed by authored explanation variants. |
| **Experience Intelligence** | `engine.js` + `app.js` | Coordinates text lessons, adaptive quizzes, 3D Heart Lab highlighting/cutaway/flow directives, interactive mesh identification, and stereoscopic VR session events. |
| **Assessment Intelligence** | `engine.js` | Evaluates MCQ, scenario, reasoning, interactive 3D mesh identification, and written reasoning (explicitly marked `rubric-keyword-assisted`, not semantic AI grading). |
| **Learner Development Intelligence** | `app/src/main/assets/neurosync/learner-model.js` | Evolving per-competency model tracking demonstrated mastery, inferred estimate, uncertainty, self-confidence (separate), active misconceptions, prerequisite status, and retention decay. |
| **Education Governance Intelligence** | `app/src/main/assets/neurosync/governance.js` | Role/permission matrix (`learner`, `educator`, `guardian`, `institution`, `curriculum-authority`, `assessor`, `creator`, `admin`), content provenance check, event sanitization, FNV-1a integrity digest, contest/correction notes, export, and erasure. |
| **Persistence Adapter** | `app/src/main/assets/neurosync/persistence.js` | Local-only storage via `localStorage` on Android WebView and in-memory adapter for automated Node tests. Zero cloud dependencies. |

## Data Flow

```text
User Action (Heart Lab / 3D Inspection / VR / Quiz / Written Reasoning)
        │
        ▼
Governance.validateEvent()  ──▶  FNV-1a Integrity Digest + Sanitization
        │
        ▼
LearnerModel.applyEventToModel()  ──▶  Dimensions, Misconceptions, Retention, Uncertainty
        │
        ▼
Engine.diagnose()  ──▶  Prerequisite Gaps, Misconceptions, Recall vs Reasoning, Decay
        │
        ▼
Engine.decide()  ──▶  Explainable Next Action + Instruction Strategy + Experience Format
        │
        ▼
Engine.buildIntervention()  ──▶  Authored Explanation + 3D Directives + Follow-Up Item
        │
        ▼
Engine.verify()  ──▶  Misconception resolves ONLY after verified follow-up evidence
```

## Extension Points

To add a new VEXEDUS domain (e.g., *Beyond the Event Horizon* physics, brain anatomy, atomic orbitals):
1. Create a new knowledge pack module matching the shape of `knowledge-heart.js` (`domains`, `subjects`, `topics`, `concepts`, `curriculum`, `misconceptions`, `instructionVariants`, `items`).
2. Pass it into `NeuroSyncEngineFactory.createEngine({ knowledge: newPack, storage })`.
3. Connect the domain's interactive experience to emit validated events through `engine.observe(...)` and `engine.evaluateAssessment(...)`.

## Known Limitations

- Deterministic rules engine only (no remote LLM or neural inference).
- Written reasoning uses local rubric-keyword matching and is flagged `reviewRequired: true` for educator review.
- Single-learner on-device storage (`localStorage`); multi-role enforcement (`educator`, `guardian`, etc.) exists in the governance permission schema without cloud accounts.
- FNV-1a digest detects accidental corruption/tampering locally; it is **not** a cryptographic signature.
- Textbook alignment and mastery thresholds in `knowledge-heart.js` should be reviewed by qualified educators before formal classroom certification.
