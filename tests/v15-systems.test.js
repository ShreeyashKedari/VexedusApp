"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const Validator = require("../app/src/main/assets/engine/lesson-validator.js");
const SimMgr = require("../app/src/main/assets/engine/simulation-manager.js");
const TimelineEng = require("../app/src/main/assets/engine/timeline-engine.js");
const NarrationMgr = require("../app/src/main/assets/audio/narration-manager.js");

const HeartExp = require("../app/src/main/assets/experiences/heart-experience.js");
const BlackHoleExp = require("../app/src/main/assets/experiences/blackhole-experience.js");
const ChemistryExp = require("../app/src/main/assets/experiences/chemistry-experience.js");

const Persistence = require("../app/src/main/assets/neurosync/persistence.js");
const Governance = require("../app/src/main/assets/neurosync/governance.js");
const PhysicsKnowledge = require("../app/src/main/assets/neurosync/knowledge-physics.js");
const ChemistryKnowledge = require("../app/src/main/assets/neurosync/knowledge-chemistry.js");
const { createEngine } = require("../app/src/main/assets/neurosync/engine.js");

test("LessonValidator approves all three bundled multi-subject experiences", () => {
  [HeartExp, BlackHoleExp, ChemistryExp].forEach((def) => {
    const res = Validator.validateExperience(def);
    assert.equal(res.valid, true, `Validation failed for ${def.id}: ${res.errors.join("; ")}`);
    assert.ok(def.stages.length >= 5, `${def.id} should define multiple guided stages`);
  });

  const invalid = Validator.validateExperience({ id: "", title: "Broken", stages: [] });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 2);
});

test("SimulationManager computes SI Schwarzschild values and orbital outcomes accurately", () => {
  const rs10Km = SimMgr.schwarzschildRadiusMeters(10) / 1000;
  // ~29.53 km for 10 solar masses (2 * G * 10 * M_sun / c^2)
  assert.ok(rs10Km > 29.3 && rs10Km < 29.8, `Expected ~29.5 km, got ${rs10Km}`);

  const tHover = SimMgr.computeBlackHoleTelemetry({ massSolar: 10, probeRadiusRs: 4.0, tangentialSpeedC: 0.4 });
  assert.ok(Math.abs((tHover.iscoKm / tHover.rsKm) - 3.0) < 1e-9);
  assert.ok(tHover.timeRateRatio > 0.85 && tHover.timeRateRatio < 0.88); // sqrt(1 - 1/4) = 0.866

  // Plunge trajectory inside ISCO with low tangential speed -> captured
  const plunge = SimMgr.createBlackHoleProbeState({ probeRadiusRs: 2.2, tangentialSpeedC: 0.15 });
  for (let i = 0; i < 400 && plunge.active; i++) SimMgr.stepBlackHoleProbe(plunge, 0.04);
  assert.equal(plunge.outcome, "captured");

  // High speed outward escape -> escaped
  const escape = SimMgr.createBlackHoleProbeState({ probeRadiusRs: 4.0, tangentialSpeedC: 0.72 });
  for (let i = 0; i < 500 && escape.active; i++) SimMgr.stepBlackHoleProbe(escape, 0.04);
  assert.equal(escape.outcome, "escaped");
});

test("SimulationManager calculates Chemistry kinetics catalysis and Heart BPM cycle", () => {
  assert.ok(SimMgr.MOLECULES.H2O && SimMgr.MOLECULES.CO2 && SimMgr.MOLECULES.CH4 && SimMgr.MOLECULES.NH3);
  const coldNoCat = SimMgr.computeChemistryTelemetry({ temperatureK: 320, catalyst: false });
  const warmWithCat = SimMgr.computeChemistryTelemetry({ temperatureK: 450, catalyst: true });
  assert.equal(coldNoCat.activationEnergyKj, 42.0);
  assert.equal(warmWithCat.activationEnergyKj, 19.0);
  assert.ok(warmWithCat.effectiveFraction > coldNoCat.effectiveFraction * 5);

  const restHeart = SimMgr.computeHeartTelemetry({ bpm: 60 });
  const fastHeart = SimMgr.computeHeartTelemetry({ bpm: 120 });
  assert.equal(restHeart.cycleDurationSec, 1);
  assert.equal(fastHeart.cycleDurationSec, 0.5);
  assert.ok(fastHeart.illustrativeOutputLMin === restHeart.illustrativeOutputLMin * 2);
});

test("TimelineEngine supports Play, Pause, Speed multiplier, Replay, and Cues", () => {
  const tl = TimelineEng.createTimeline();
  const firedCues = [];
  const stageChanges = [];
  tl.setCallbacks({
    onCue(c) { firedCues.push(c.sfx); },
    onStageChange(st, idx) { stageChanges.push(idx); }
  });
  tl.loadStages([
    { id: "s1", title: "One", cues: [{ atSec: 0.5, sfx: "confirm" }] },
    { id: "s2", title: "Two" }
  ], 0);
  assert.deepEqual(stageChanges, [0]);

  tl.step(0.04);
  assert.equal(firedCues.length, 0);
  tl.pause();
  assert.equal(tl.step(1.0), 0); // paused returns dt = 0 and advances nothing
  assert.equal(firedCues.length, 0);

  tl.play();
  tl.setSpeed(2.0);
  // Note: step() clamps rawDt to 0.05 -> 0.05 * 2.0 = 0.10 per step
  for (let i = 0; i < 6; i++) tl.step(0.05);
  assert.deepEqual(firedCues, ["confirm"]);

  tl.replayStage();
  assert.equal(tl.getStageTime(), 0);
});

test("NarrationManager splits sentences, tracks state & audio ducking, and steps/replays cleanly", () => {
  const duckStates = [];
  let lastCaption = null;
  const mgr = NarrationMgr.createManager({
    getBridge: () => ({ speak() {}, stop() {}, setSpeechRate() {}, setNarrationVolume() {} }),
    getAudio: () => ({ setNarrationActive(flag) { duckStates.push(flag); } }),
    onCaption(c) { lastCaption = c; }
  });

  const count = mgr.load("First sentence about spacetime. Second sentence on event horizon! Third sentence?");
  assert.equal(count, 3);
  mgr.play();
  assert.equal(mgr.getState().status, "playing");
  assert.equal(duckStates[duckStates.length - 1], true);

  mgr.nextSentence();
  assert.equal(mgr.getState().sentenceIndex, 1);
  mgr.prevSentence();
  assert.equal(mgr.getState().sentenceIndex, 0);
  mgr.pause();
  assert.equal(mgr.getState().status, "paused");
  assert.equal(duckStates[duckStates.length - 1], false);

  mgr.resume();
  assert.equal(mgr.getState().status, "playing");
  mgr.handleNativeRange(0, 14);
  assert.ok(lastCaption && lastCaption.text.includes("First sentence"));

  mgr.handleNativeDone(false);
  assert.equal(mgr.getState().sentenceIndex, 1);
  mgr.stop();
  assert.equal(mgr.getState().status, "idle");
});

test("Physics NeuroSync pack detects misconceptions, runs adaptive loop, and requires evidence for mastery", () => {
  let now = 1_700_000_000_000;
  const engine = createEngine({
    knowledge: PhysicsKnowledge,
    storage: Persistence.createMemoryAdapter(),
    storageKey: "test_physics",
    learnerId: "p-learner",
    now: () => now
  });

  Object.values(PhysicsKnowledge.concepts).forEach((c) => {
    assert.ok(Governance.verifyContentProvenance(c), `Missing provenance on ${c.id}`);
  });

  // Simulation exploration alone must NEVER grant mastery
  engine.observe({ conceptId: "bh.orbits", activityId: "probe", type: "simulation.explored" });
  assert.equal(engine.getMasterySummary().masteredCount, 0);
  assert.equal(engine.diagnose("bh.orbits").stage, "introduced");

  // Triggers horizon-solid-surface misconception (distractor 0)
  const wrong = engine.evaluateAssessment("bh-q-horizon-nature", 0, { confidence: 0.9 });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.misconceptionId, "horizon-solid-surface");
  const dec = engine.decide();
  assert.equal(dec.action, "address-misconception");
  assert.equal(dec.conceptId, "bh.horizon");

  const iv = engine.buildIntervention(dec);
  const fix = engine.evaluateAssessment(iv.followUpItemId, 1, { interventionId: iv.id });
  assert.equal(fix.correct, true);
  assert.equal(fix.verification.improved, true);
});

test("Chemistry NeuroSync pack evaluates VSEPR, dipole polarity, and catalysis prediction", () => {
  let now = 1_700_000_000_000;
  const engine = createEngine({
    knowledge: ChemistryKnowledge,
    storage: Persistence.createMemoryAdapter(),
    storageKey: "test_chem",
    learnerId: "c-learner",
    now: () => now
  });

  Object.values(ChemistryKnowledge.concepts).forEach((c) => {
    assert.ok(Governance.verifyContentProvenance(c), `Missing provenance on ${c.id}`);
  });

  // Misconception: catalyst consumed (distractor 0)
  const wrong = engine.evaluateAssessment("chem-q-catalyst", 0, { confidence: 0.8 });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.misconceptionId, "catalyst-consumed-or-yield");

  const predOk = engine.evaluateAssessment("chem-p-temp-collision", 0, { confidence: 0.85 });
  assert.equal(predOk.correct, true);

  const wr = engine.evaluateAssessment("chem-wr-polarity", "CO2 has linear symmetry at 180 degrees so bond dipoles cancel while bent H2O with lone pairs has a net oxygen dipole", { confidence: 0.9 });
  assert.equal(wr.correct, true);
  assert.ok(wr.score >= 0.65);
});
