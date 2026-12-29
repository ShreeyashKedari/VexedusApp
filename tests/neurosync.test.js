"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const Persistence = require("../app/src/main/assets/neurosync/persistence.js");
const Governance = require("../app/src/main/assets/neurosync/governance.js");
const LearnerModel = require("../app/src/main/assets/neurosync/learner-model.js");
const HeartKnowledge = require("../app/src/main/assets/neurosync/knowledge-heart.js");
const { createEngine, STORAGE_KEY } = require("../app/src/main/assets/neurosync/engine.js");

const DAY_MS = 24 * 3600 * 1000;

function makeTestEngine(startTime = 1_700_000_000_000, storage = Persistence.createMemoryAdapter()) {
  let nowMs = startTime;
  const engine = createEngine({
    storage,
    knowledge: HeartKnowledge,
    learnerId: "test-learner",
    now: () => nowMs
  });
  return {
    engine,
    storage,
    advance(ms) { nowMs += ms; },
    getNow() { return nowMs; }
  };
}

test("Knowledge pack references only verified BodyParts3D heart.glb meshes", () => {
  const valid = new Set(HeartKnowledge.VERIFIED_MESHES);
  assert.equal(valid.size, 11);
  Object.values(HeartKnowledge.concepts).forEach((c) => {
    c.meshes.forEach((m) => assert.ok(valid.has(m), `Unexpected mesh ${m} in ${c.id}`));
  });
  HeartKnowledge.items.forEach((it) => {
    if (it.expectedMeshes) {
      it.expectedMeshes.forEach((m) => assert.ok(valid.has(m), `Unexpected expectedMesh ${m} in ${it.id}`));
    }
  });
  Object.values(HeartKnowledge.concepts).forEach((c) => {
    assert.ok(Governance.verifyContentProvenance(c), `Missing provenance on ${c.id}`);
  });
});

test("Lesson completion alone NEVER grants mastery and leaves evidence empty", () => {
  const { engine } = makeTestEngine();
  HeartKnowledge.curriculum.sequence.forEach((cid) => {
    engine.observe({ conceptId: cid, activityId: "lesson", type: "lesson.opened" });
    engine.observe({ conceptId: cid, activityId: "inspect", type: "structure.inspected" });
  });
  const summary = engine.getMasterySummary();
  assert.equal(summary.masteredCount, 0);
  summary.concepts.forEach((c) => {
    assert.equal(c.demonstratedMastery, false);
    assert.equal(c.stage, "introduced");
    assert.equal(c.inferredEstimate, null);
    assert.equal(c.evidenceCount, 0);
    assert.ok(c.explorations >= 2);
  });
});

test("Single correct answer does NOT prove mastery and confidence stays separate", () => {
  const { engine } = makeTestEngine();
  const res = engine.evaluateAssessment("q-chambers-receive", 1, { confidence: 1.0 });
  assert.equal(res.correct, true);
  const diag = engine.diagnose("heart.chambers");
  assert.equal(diag.demonstratedMastery, false);
  assert.equal(diag.stage, "developing");
  assert.equal(diag.selfConfidenceAvg, 1.0);
  assert.ok(diag.findings.some((f) => f.type === "insufficient-evidence"));
  assert.ok(diag.findings.some((f) => f.type === "practical-3d-gap"));
});

test("Learner A: strong anatomical terminology, weak pulmonary circulation with misconception", () => {
  const { engine } = makeTestEngine();
  // Strong on overview & chambers (including 3D id)
  engine.evaluateAssessment("q-overview-pump", 1, { confidence: 0.9 });
  engine.evaluateAssessment("q-chambers-receive", 1, { confidence: 0.9 });
  engine.evaluateAssessment("q-chambers-thickness", 1, { confidence: 0.8 });
  engine.evaluateAssessment("id-3d-left-ventricle", "left-ventricle", { confidence: 0.9 });
  // Confuses pulmonary artery oxygenation (distractor index 1 = Pulmonary vein)
  const wrong = engine.evaluateAssessment("q-pulm-vessel", 1, { confidence: 0.95 });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.misconceptionId, "pulmonary-artery-oxygenation");

  const diag = engine.diagnose("heart.pulmonary-circuit");
  assert.ok(diag.findings.some((f) => f.type === "misconception" && f.misconceptionId === "pulmonary-artery-oxygenation"));
  assert.ok(diag.findings.some((f) => f.type === "overconfidence-gap"));

  const decision = engine.decide();
  assert.equal(decision.action, "address-misconception");
  assert.equal(decision.conceptId, "heart.pulmonary-circuit");
  assert.equal(decision.strategy, "demonstration-3d");
  assert.equal(decision.experienceFormat, "3d-heart");

  // ADAPT -> VERIFY loop resolves misconception ONLY after verified follow-up
  const intervention = engine.buildIntervention(decision);
  assert.equal(intervention.experienceDirectives.showFlow, true);
  assert.ok(engine.diagnose("heart.pulmonary-circuit").findings.some((f) => f.type === "misconception"));

  // Failed verification keeps misconception active
  const failVerify = engine.evaluateAssessment("q-pulm-exception", 0, { interventionId: intervention.id });
  assert.equal(failVerify.verification.improved, false);
  assert.ok(engine.diagnose("heart.pulmonary-circuit").findings.some((f) => f.type === "misconception"));

  // New intervention + successful verification resolves misconception
  const iv2 = engine.buildIntervention(engine.decide());
  const passVerify = engine.evaluateAssessment("q-pulm-exception", 2, { interventionId: iv2.id });
  assert.equal(passVerify.verification.improved, true);
  assert.ok(!engine.diagnose("heart.pulmonary-circuit").findings.some((f) => f.type === "misconception"));
});

test("Learner B: strong recall but weak reasoning triggers Socratic/worked-example intervention", () => {
  const { engine } = makeTestEngine();
  // Recall right
  engine.evaluateAssessment("q-valves-tricuspid", 2, { confidence: 0.9 });
  // Reasoning wrong (active valve muscle misconception omitted? Index 3 triggers wrong without misconception tag)
  const res = engine.evaluateAssessment("q-valves-mechanism", 3, { confidence: 0.8 });
  assert.equal(res.correct, false);
  assert.equal(res.misconceptionId, null);

  const diag = engine.diagnose("heart.valves");
  assert.ok(diag.findings.some((f) => f.type === "memorization-without-understanding"));

  const decision = engine.decide({ focusConceptId: "heart.valves" });
  assert.equal(decision.action, "verify-reasoning");
  assert.ok(decision.strategy === "socratic" || decision.strategy === "worked-example");
  assert.ok(decision.reason.includes("reasoning"));
});

test("Learner C: strong mastery decays after 8 days and triggers spaced revision", () => {
  const { engine, advance } = makeTestEngine();
  // Satisfy overview mastery criteria
  engine.evaluateAssessment("q-overview-pump", 1, { dimensionOverride: "recall" });
  engine.evaluateAssessment("q-overview-pump", 1, { dimensionOverride: "conceptual" });
  assert.equal(engine.diagnose("heart.overview").demonstratedMastery, true);
  assert.equal(engine.diagnose("heart.overview").retentionStatus, "fresh");

  // Advance 8 days (> 2 * 72h default interval => overdue)
  advance(8 * DAY_MS);
  const after = engine.diagnose("heart.overview");
  assert.equal(after.retentionStatus, "overdue");
  assert.ok(after.findings.some((f) => f.type === "weak-retention"));

  const decision = engine.decide();
  assert.equal(decision.action, "spaced-revision");
  assert.equal(decision.conceptId, "heart.overview");

  // Complete spaced revision correctly -> retention verified & interval extended
  const rev = engine.evaluateAssessment("q-overview-pump", 1, { isRevision: true });
  assert.equal(rev.correct, true);
  const verified = engine.diagnose("heart.overview");
  assert.equal(verified.retentionStatus, "verified");
  assert.ok(engine.getState().competencies["heart.overview"].retention.intervalHours > LearnerModel.DEFAULT_REVIEW_HOURS);
});

test("Prerequisite gap reroutes learner to upstream prerequisite concept", () => {
  const { engine } = makeTestEngine();
  // Mark pulmonary-circuit weak WITHOUT distractor misconception
  engine.observe({
    conceptId: "heart.pulmonary-circuit",
    activityId: "check",
    type: "assessment.submitted",
    outcome: { correct: false, dimension: "conceptual", isIndependent: true }
  });
  const dec = engine.decide({ focusConceptId: "heart.double-circulation" });
  assert.equal(dec.action, "remediate-prerequisite");
  assert.equal(dec.conceptId, "heart.pulmonary-circuit");
  assert.equal(dec.blockedConceptId, "heart.double-circulation");
});

test("Written reasoning item honestly flags rubric-keyword-assisted limitation", () => {
  const { engine } = makeTestEngine();
  const res = engine.evaluateAssessment(
    "wr-double-circulation",
    "It keeps oxygenated and deoxygenated blood separate across lung and body loops to maintain high pressure."
  );
  assert.equal(res.correct, true);
  assert.equal(res.evaluationMethod, "rubric-keyword-assisted");
  assert.equal(res.reviewRequired, true);
  assert.match(res.limitation, /not semantic AI grading/i);
});

test("Persistence round-trip, corruption recovery, integrity check, contest & reset", () => {
  const storage = Persistence.createMemoryAdapter();
  const run1 = makeTestEngine(1_700_000_000_000, storage);
  const ev = run1.engine.evaluateAssessment("q-overview-pump", 1).event;
  assert.ok(ev && Governance.verifyEventIntegrity(ev));

  // Reload in a fresh engine instance sharing storage
  const run2 = makeTestEngine(1_700_000_010_000, storage);
  assert.equal(run2.engine.getState().events.length, 1);
  assert.equal(run2.engine.getMasterySummary().integrityVerified, true);

  // Tamper with stored event outcome and confirm integrity check flags it
  const tampered = JSON.parse(storage.get(STORAGE_KEY));
  tampered.events[0].outcome.correct = false;
  storage.set(STORAGE_KEY, JSON.stringify(tampered));
  const run3 = makeTestEngine(1_700_000_020_000, storage);
  assert.equal(run3.engine.getMasterySummary().integrityVerified, false);

  // Corrupt JSON completely and confirm graceful recovery
  storage.set(STORAGE_KEY, "{not-valid-json");
  const run4 = makeTestEngine(1_700_000_030_000, storage);
  assert.equal(run4.engine.getMasterySummary().totalEvents, 0);
  assert.equal(run4.engine.getMasterySummary().integrityVerified, true);

  // Governance: contest note & export & reset
  const res = run4.engine.evaluateAssessment("q-overview-pump", 0);
  const contest = run4.engine.contestEvidence(res.event.id, "Misclicked option A");
  assert.equal(contest.ok, true);
  assert.equal(run4.engine.getState().corrections.length, 1);
  const exported = run4.engine.exportData();
  assert.equal(exported.ok, true);
  assert.equal(exported.privacyPolicy.cloudSync, false);
  assert.equal(run4.engine.resetLearnerData().ok, true);
  assert.equal(run4.engine.getMasterySummary().totalEvents, 0);
});

test("Governance rejects disallowed event types", () => {
  const { engine } = makeTestEngine();
  const bad = engine.observe({ conceptId: "heart.overview", type: "spy.keystrokes", outcome: {} });
  assert.equal(bad.ok, false);
});
