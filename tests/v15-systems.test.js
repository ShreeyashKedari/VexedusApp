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

test("v2.0 Audio mixer exposes multi-channel buses, mute, ducking, and proximity state", () => {
  const VexAudio = require("../app/src/main/assets/sound.js");
  assert.deepEqual(VexAudio.getBusNames(), ["narration", "ambient", "sfx", "music", "master"]);
  VexAudio.setMuted(true);
  assert.equal(VexAudio.isMuted(), true);
  VexAudio.setMuted(false);
  VexAudio.setNarrationActive(true);
  VexAudio.setDroneProximity(0.75);
  const st = VexAudio.getMixerState();
  assert.equal(st.muted, false);
  assert.equal(st.narrationActive, true);
  assert.ok(typeof st.masterVolume === "number" && typeof st.sfxVolume === "number");
  VexAudio.setNarrationActive(false);
});

test("v2.0 Bilingual NarrationManager splits Hindi Devanagari punctuation and handles hi fallback captions", () => {
  const Nar = require("../app/src/main/assets/audio/narration-manager.js");
  const hiParts = Nar.splitSentences("यह झेलम नदी है। राजा पोरस पूर्वी तट पर थे। क्या मानसून बाधक था?");
  assert.equal(hiParts.length, 3);
  const mgr = Nar.createManager({});
  mgr.setLanguage("hi");
  assert.equal(mgr.getLanguage(), "hi");
  mgr.setSpeed(1.25);
  mgr.load("यह पहला वाक्य है। यह दूसरा चरण है।", 0);
  const st = mgr.getState();
  assert.equal(st.totalSentences, 2);
  assert.equal(st.language, "hi");
  assert.equal(st.rate, 1.25);
  assert.equal(typeof mgr.hasHindiVoice(), "boolean");
});

test("v2.0 Runtime Quality tiers normalize presets and map balanced/mobile aliases", () => {
  const Runtime = require("../app/src/main/assets/engine/experience-runtime.js");
  assert.ok(Runtime.QUALITY_PRESETS.low);
  assert.ok(Runtime.QUALITY_PRESETS.medium);
  assert.ok(Runtime.QUALITY_PRESETS.high);
  assert.ok(Runtime.QUALITY_PRESETS.ultra);
  assert.equal(Runtime.normalizeQualityTier("balanced"), "medium");
  assert.equal(Runtime.normalizeQualityTier("mobile"), "low");
  assert.equal(Runtime.normalizeQualityTier("ultra"), "ultra");
  assert.ok(Runtime.QUALITY_PRESETS.ultra.particleScale > Runtime.QUALITY_PRESETS.low.particleScale);
});

test("v2.0 SimulationManager validates Heart 40-180 BPM range and Hydaspes battle telemetry progression", () => {
  const Sim = require("../app/src/main/assets/engine/simulation-manager.js");
  const slowHeart = Sim.computeHeartTelemetry({ bpm: 40 });
  const fastHeart = Sim.computeHeartTelemetry({ bpm: 180 });
  assert.equal(slowHeart.bpm, 40);
  assert.ok(Math.abs(slowHeart.cycleDurationSec - 1.5) < 1e-6);
  assert.equal(fastHeart.bpm, 180);
  assert.ok(fastHeart.cycleDurationSec < slowHeart.cycleDurationSec);

  const p0 = Sim.computeHydaspesTelemetry({ timelineProgress: 0 });
  const pMid = Sim.computeHydaspesTelemetry({ timelineProgress: 0.45 });
  const pEnd = Sim.computeHydaspesTelemetry({ timelineProgress: 1.0 });
  assert.equal(p0.timelineProgress, 0);
  assert.notEqual(p0.phaseEn, pMid.phaseEn);
  assert.notEqual(pMid.phaseEn, pEnd.phaseEn);
  assert.ok(p0.phaseHi && pEnd.phaseHi);
});

test("v2.0 LessonValidator approves all 4 experiences including Hydaspes & bilingual Hindi fields", () => {
  const Val = require("../app/src/main/assets/engine/lesson-validator.js");
  const Heart = require("../app/src/main/assets/experiences/heart-experience.js");
  const Bh = require("../app/src/main/assets/experiences/blackhole-experience.js");
  const Chem = require("../app/src/main/assets/experiences/chemistry-experience.js");
  const Hyd = require("../app/src/main/assets/experiences/hydaspes-experience.js");

  [Heart, Bh, Chem, Hyd].forEach((exp) => {
    const res = Val.validateExperience(exp);
    assert.equal(res.valid, true, `${exp.id} failed validation: ${res.errors.join("; ")}`);
    assert.ok(exp.stages.every((s) => s.titleHi && s.textHi && s.voiceHi), `${exp.id} missing Hindi stage translations`);
  });
  assert.equal(Hyd.stages.length, 10);
});

test("v2.0 CameraController handles camera orbit, reset, tour auto-yield on drag, and Free-Fly movement", () => {
  const Cam = require("../app/src/main/assets/engine/camera-controller.js");
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vec3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
    crossVectors(a, b) {
      this.x = a.y * b.z - a.z * b.y;
      this.y = a.z * b.x - a.x * b.z;
      this.z = a.x * b.y - a.y * b.x;
      return this;
    }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    length() { return Math.hypot(this.x, this.y, this.z) || 0; }
    normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
    applyQuaternion() { return this; }
    lerpVectors(a, b, t) {
      this.x = a.x + (b.x - a.x) * t;
      this.y = a.y + (b.y - a.y) * t;
      this.z = a.z + (b.z - a.z) * t;
      return this;
    }
    lerp(b, t) { return this.lerpVectors(this, b, t); }
  }
  class Quat {
    constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
    set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
    copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
    clone() { return new Quat(this.x, this.y, this.z, this.w); }
    identity() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; return this; }
    invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
    normalize() { return this; }
    multiply() { return this; }
    slerp() { return this; }
    setFromEuler() { return this; }
    setFromRotationMatrix() { return this; }
  }
  class Mat4 { lookAt() { return this; } }
  class Eul {
    constructor(x = 0, y = 0, z = 0, order = "YXZ") { this.x = x; this.y = y; this.z = z; this.order = order; }
    set(x, y, z, order) { this.x = x; this.y = y; this.z = z; if (order) this.order = order; return this; }
    setFromQuaternion() { return this; }
  }
  class Bx3 {
    makeEmpty() { return this; }
    setFromObject() { return this; }
    isEmpty() { return false; }
    getCenter(v) { return v.set(0, 0, 0); }
    getSize(v) { return v.set(2, 2, 2); }
  }
  const THREE_SHIM = {
    Vector3: Vec3,
    Quaternion: Quat,
    Matrix4: Mat4,
    Euler: Eul,
    Box3: Bx3,
    Group: function () { this.position = new Vec3(); this.rotation = { x: 0, y: 0, z: 0 }; this.quaternion = new Quat(); this.children = []; this.add = (c) => this.children.push(c); },
    PerspectiveCamera: function (fov, aspect, near, far) {
      this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
      this.position = new Vec3(0, 0, 0);
      this.rotation = { x: 0, y: 0, z: 0 };
      this.quaternion = new Quat();
      this.lookAt = () => {};
      this.getWorldDirection = (out) => out.set(0, 0, -1);
      this.updateProjectionMatrix = () => {};
    }
  };
  let tourStoppedReason = null;
  const ctrl = Cam.createController(THREE_SHIM, { orbitMode: "camera" });
  ctrl.setDefaultPose({ pos: [0, 8, 12], target: [0, 0, 0] });
  ctrl.reset(true);
  const root = new THREE_SHIM.Group();
  ctrl.update(0.1, root);
  assert.ok(Math.abs(ctrl.rig.position.z - 12) < 0.01);
  ctrl.startTour(
    [
      { pose: { pos: [0, 6, 10], target: [0, 0, 0] }, durationSec: 2 },
      { pose: { pos: [4, 4, 8], target: [1, 0, 0] }, durationSec: 2 }
    ],
    { onStop: (reason) => { tourStoppedReason = reason; } }
  );
  assert.equal(ctrl.isTourPlaying(), true);
  // User drag must immediately yield tour
  ctrl.setInteracting(true);
  assert.equal(ctrl.isTourPlaying(), false);
  assert.equal(tourStoppedReason, "user-input");
  ctrl.setFreeFly(true);
  assert.equal(ctrl.isFreeFly(), true);
  const beforeZ = ctrl.rig.position.z;
  ctrl.moveFree(2, 0, 0);
  ctrl.update(0.1, root);
  assert.ok(ctrl.rig.position.z < beforeZ);
});

test("v2.0 History NeuroSync pack evaluates Hydaspes concepts, Hindi reasoning & misconception cues", () => {
  const HistK = require("../app/src/main/assets/neurosync/knowledge-history.js");
  const EngineFactory = require("../app/src/main/assets/neurosync/engine.js");
  const Governance = require("../app/src/main/assets/neurosync/governance.js");
  const Persistence = require("../app/src/main/assets/neurosync/persistence.js");
  const eng = EngineFactory.createEngine({
    knowledge: HistK,
    storageKey: "testHistNs",
    storage: Persistence.createMemoryAdapter()
  });
  const concepts = Object.values(HistK.concepts);
  assert.ok(concepts.length >= 5);
  concepts.forEach((c) => assert.ok(Governance.verifyContentProvenance(c), `Missing provenance on ${c.id}`));
  const wrong = eng.evaluateAssessment("hist-q-river-role", 1, { confidence: 0.7 });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.misconceptionId, "river-stone-wall");
  const wr = eng.evaluateAssessment(
    "hist-wr-envelopment",
    "घुड़सवारों ने पार्श्व (flank) से घेराव किया क्योंकि घोड़े हाथी (elephant) से डरते थे और लंबे भाले केंद्र को रोके रखते थे",
    { confidence: 0.85 }
  );
  assert.equal(wr.correct, true);
  assert.ok(wr.score >= 0.7);
});

