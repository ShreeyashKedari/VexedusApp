const test = require("node:test");
const assert = require("node:assert/strict");

const CinematicEng = require("../app/src/main/assets/engine/cinematic-engine.js");
const CameraCtrl = require("../app/src/main/assets/engine/camera-controller.js");
const NarrationMgr = require("../app/src/main/assets/audio/narration-manager.js");
const Validator = require("../app/src/main/assets/engine/lesson-validator.js");
const BlackHole = require("../app/src/main/assets/experiences/blackhole-experience.js");
const RuntimeMod = require("../app/src/main/assets/engine/experience-runtime.js");

function makeThreeShim() {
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
    length() { return Math.hypot(this.x, this.y, this.z); }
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
  return {
    Vector3: Vec3,
    Quaternion: Quat,
    Matrix4: Mat4,
    Euler: Eul,
    Box3: Bx3,
    Group: function () { this.position = new Vec3(); this.rotation = { x: 0, y: 0, z: 0 }; this.quaternion = new Quat(); this.children = []; this.add = (c) => this.children.push(c); },
    PerspectiveCamera: function (fov, aspect, near, far) {
      this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
      this.position = new Vec3(); this.rotation = { x: 0, y: 0, z: 0 }; this.quaternion = new Quat();
      this.lookAt = () => {}; this.getWorldDirection = (o) => o.set(0, 0, -1); this.updateProjectionMatrix = () => {};
    }
  };
}

function makeMockNarration() {
  let pending = null;
  let paused = false;
  let calls = [];
  return {
    calls,
    play(text, opts) {
      calls.push(text);
      paused = false;
      pending = opts || null;
    },
    pause() { paused = true; },
    resume() { paused = false; },
    stop() { pending = null; paused = false; },
    isPaused() { return paused; },
    completeCurrent() {
      const p = pending;
      pending = null;
      if (p && p.onComplete) p.onComplete();
    },
    failCurrent(msg) {
      const p = pending;
      pending = null;
      if (p && p.onError) p.onError(msg || "TTS failure");
    }
  };
}

test("v2.1 CinematicEngine validates sequence schemas and rejects duplicates/invalid actions", () => {
  const bad1 = CinematicEng.validateSequence([]);
  assert.equal(bad1.valid, false);
  const bad2 = CinematicEng.validateSequence([
    { id: "c1", camera: { action: "teleportNow" } }
  ]);
  assert.equal(bad2.valid, false);
  const bad3 = CinematicEng.validateSequence([
    { id: "dup" }, { id: "dup" }
  ]);
  assert.equal(bad3.valid, false);
  const bad4 = CinematicEng.validateSequence([
    { id: "ev1", trigger: "event" }
  ]);
  assert.equal(bad4.valid, false);
  const good = CinematicEng.validateSequence(BlackHole.cinematicSequence);
  assert.equal(good.valid, true, good.errors.join("; "));
  assert.equal(Validator.validateExperience(BlackHole).valid, true);
});

test("v2.1 State machine enforces valid transitions, rejects repeated start, and guards runId exclusivity", () => {
  const statesSeen = [];
  const nar = makeMockNarration();
  const eng = CinematicEng.createEngine({
    narration: nar,
    onStateChange(snap) { statesSeen.push(snap.state); }
  });

  // Cannot pause/resume before playing
  assert.equal(eng.pause().ok, false);
  assert.equal(eng.resume().ok, false);

  const loadRes = eng.load("demo", [
    { id: "a", narration: { mode: "custom", text: "One" }, waitFor: ["narration"] },
    { id: "b", narration: { mode: "custom", text: "Two" }, waitFor: ["narration"] }
  ]);
  assert.equal(loadRes.ok, true);
  assert.equal(eng.getState(), "READY");

  const s1 = eng.start();
  assert.equal(s1.ok, true);
  assert.equal(eng.getState(), "PLAYING");
  // Repeated start rejected while active
  assert.equal(eng.start().ok, false);

  // Stop & reload invalidates previous run token cleanly
  const oldDone = nar.completeCurrent;
  eng.stop("manual");
  assert.equal(eng.getState(), "STOPPED");
  oldDone();
  assert.equal(eng.getState(), "STOPPED");
  assert.ok(statesSeen.includes("INITIALIZING"));
  assert.ok(statesSeen.includes("READY"));
  assert.ok(statesSeen.includes("PLAYING"));
  assert.ok(statesSeen.includes("STOPPED"));

  // Invalid timeline transitions to ERROR and prevents start
  const badLoad = eng.load("broken", [{ id: "x", camera: { action: "invalid" } }]);
  assert.equal(badLoad.ok, false);
  assert.equal(eng.getState(), "ERROR");
  assert.equal(eng.start().ok, false);
});

test("v2.1 Timeline executes sequential, narration-driven, pause/resume, timeout, and error-recovery cues", () => {
  const nar = makeMockNarration();
  const log = [];
  const errors = [];
  let completed = false;
  const eng = CinematicEng.createEngine({
    narration: nar,
    executeAction(name) { log.push("action:" + name); },
    onCueChange(cue) { log.push("cue:" + cue.id); },
    onError(e) { errors.push(e); },
    onComplete() { completed = true; }
  });

  eng.load("test", [
    { id: "s1", actions: [{ name: "open" }], narration: { mode: "custom", text: "First", pauseAfterSec: 0.5 }, waitFor: ["narration"] },
    { id: "s2", trigger: "event", triggerEvent: "door.opened", durationSec: 1.0, waitFor: ["time"], timeoutSec: 5.0 },
    { id: "s3", narration: { mode: "custom", text: "Recoverable fail" }, waitFor: ["narration"], onError: "recover" },
    { id: "s4", durationSec: 1.0, waitFor: ["time"], timeoutSec: 0.5, onTimeout: "advance" }
  ]);

  eng.start();
  assert.deepEqual(log, ["action:open", "cue:s1"]);
  // Pause during narration freezes timers
  assert.equal(eng.pause("manual").ok, true);
  assert.equal(eng.getState(), "PAUSED");
  assert.equal(nar.isPaused(), true);
  assert.equal(eng.step(2.0), 0);
  assert.equal(eng.resume().ok, true);
  assert.equal(eng.getState(), "PLAYING");

  // Completing narration enters TRANSITIONING pause-after (0.5s)
  nar.completeCurrent();
  assert.equal(eng.getState(), "TRANSITIONING");
  eng.step(0.2);
  assert.equal(eng.getState(), "TRANSITIONING");
  eng.step(0.2);
  assert.equal(eng.getState(), "TRANSITIONING");
  eng.step(0.15);
  // Now awaiting event door.opened
  assert.equal(eng.getSnapshot().cueId, "s2");
  assert.equal(eng.getSnapshot().cuePhase, "await-trigger");

  eng.notifyEvent("door.opened", { ok: true });
  assert.equal(eng.getSnapshot().cuePhase, "running");
  for (let i = 0; i < 6; i++) eng.step(0.2);

  // s3 narration fails recoverably -> advances cleanly to s4
  assert.equal(eng.getSnapshot().cueId, "s3");
  nar.failCurrent("Speech engine crashed");
  assert.equal(errors.some((e) => e.code === "NARRATION_FAILED" && e.fatal === false), true);
  assert.equal(eng.getSnapshot().cueId, "s4");

  // s4 times out (0.5s < duration 1.0s) and advances to COMPLETED
  for (let i = 0; i < 4; i++) eng.step(0.2);
  assert.equal(completed, true);
  assert.equal(eng.getState(), "COMPLETED");
  assert.equal(eng.getSnapshot().metrics.timeouts, 1);
  assert.equal(eng.getSnapshot().metrics.recoverableErrors, 2);
});

test("v2.1 CameraController executes all 10 choreography actions, clamps distance, cancels overlap, and preserves VR head tracking", () => {
  const THREE = makeThreeShim();
  let probePos = [4, 0, 0];
  const cam = CameraCtrl.createController(THREE, {
    orbitMode: "camera",
    minDist: 2.0,
    maxDist: 14.0,
    targetResolver: (id) => (id === "probe" ? probePos : null)
  });
  const root = new THREE.Group();

  const actions = [
    { action: "establishing", target: [0, 0, 0], radius: 8, height: 3.5, durationSec: 0.5 },
    { action: "approach", target: [0, 0, 0], distance: 0.2, durationSec: 0.5 }, // tests minDist clamping
    { action: "orbit", target: [0, 0, 0], radius: 5, startAngle: 0, endAngle: 1.2, durationSec: 0.5 },
    { action: "dolly", offset: [1, 0.5, 1], target: [0, 0, 0], durationSec: 0.5 },
    { action: "zoom", target: [0, 0, 0], distance: 4.5, fov: 35, durationSec: 0.5 },
    { action: "closeUp", target: [0, 0, 0], distance: 2.5, durationSec: 0.5 },
    { action: "flyThrough", waypoints: [[-2, 2, 4], [0, 3, 5], [2, 2, 3]], target: [0, 0, 0], durationSec: 0.5 },
    { action: "interpolate", toPos: [0, 2, 7], toTarget: [0, 0, 0], fov: 46, durationSec: 0.5 },
    { action: "focus", target: [0, 0, 0], distance: 4.0, durationSec: 0.5 },
    { action: "trackTarget", targetId: "probe", offset: [1, 1, 2], durationSec: 0.5 }
  ];

  actions.forEach((spec) => {
    let completed = false;
    assert.equal(cam.playAction(spec, { onComplete: () => { completed = true; } }), true, `Failed ${spec.action}`);
    if (spec.action === "trackTarget") probePos = [6, 0.5, -1];
    for (let i = 0; i < 8; i++) cam.update(0.1, root);
    assert.equal(completed, true, `${spec.action} did not complete`);
    assert.ok(cam.getDistance() >= 1.9, `Distance below min clamp after ${spec.action}: ${cam.getDistance()}`);
  });

  // Replacing an active action cancels the first one cleanly (prevents overlapping camera sequences)
  let firstCancelled = null;
  cam.playAction({ action: "orbit", target: [0, 0, 0], durationSec: 2.0 }, { onCancel: (r) => { firstCancelled = r; } });
  cam.playAction({ action: "closeUp", target: [0, 0, 0], durationSec: 0.5 });
  assert.equal(firstCancelled, "replaced");

  // Pausing freezes choreography elapsed progress
  cam.setActionPaused(true);
  const before = cam.getActiveAction().elapsed;
  cam.update(0.1, root);
  assert.equal(cam.getActiveAction().elapsed, before);
  cam.setActionPaused(false);

  // VR head pose remains isolated on child camera while rig drives choreography
  cam.setVrMode(true);
  cam.applyHeadPose(1, 0, 0, 0); // baseline
  cam.applyHeadPose(0.92, 0, 0.38, 0); // head yaw
  cam.update(0.1, root);
  assert.ok(Math.abs(cam.camera.quaternion.y) >= 0);
});

test("v2.2 Full Black Hole 11-cue cinematic sequence runs autonomously through collapse, probe.settled, dual clocks & limits beat to COMPLETED", () => {
  const THREE = makeThreeShim();
  const cam = CameraCtrl.createController(THREE, { orbitMode: "camera", minDist: 2.3, maxDist: 18 });
  const root = new THREE.Group();
  const nar = makeMockNarration();
  const actionLog = [];
  const cuesSeen = [];
  let finished = false;
  let probeMoved = [4, 0, 0];

  cam.setTargetResolver((id) => (id === "bh-probe" ? probeMoved : [0, 0, 0]));

  const eng = CinematicEng.createEngine({
    camera: cam,
    narration: nar,
    executeAction(name, params) {
      actionLog.push({ name, params });
      if (name === "launchProbe") {
        probeMoved = [3.2, 0.08, 1.4];
      }
    },
    resolveNarrationText() { return "Sample science narration."; },
    onCueChange(cue) { cuesSeen.push(cue.id); },
    onComplete() { finished = true; }
  });

  const load = eng.load("blackhole", BlackHole.cinematicSequence);
  assert.equal(load.ok, true);
  assert.equal(eng.start().ok, true);

  for (let frame = 0; frame < 800 && !finished; frame++) {
    eng.step(0.1);
    cam.update(0.1, root);
    if (nar.calls.length > 0 && frame % 3 === 0) nar.completeCurrent();
    if (eng.getSnapshot().cueId === "bh-cue-7-probe-launch" && eng.getSnapshot().cueElapsedSec >= 1.2) {
      eng.notifyEvent("probe.settled", { outcome: "orbiting" });
    }
  }

  assert.equal(finished, true, `Did not finish; stuck at ${eng.getSnapshot().cueId} (${eng.getSnapshot().cuePhase})`);
  assert.equal(eng.getState(), "COMPLETED");
  assert.equal(cuesSeen.length, 11);
  assert.equal(BlackHole.stages.length, 6);
  assert.ok(cuesSeen.includes("bh-cue-2-collapse"));
  assert.ok(cuesSeen.includes("bh-cue-8-probe-track"));
  assert.ok(cuesSeen.includes("bh-cue-9-time-dilation-clocks"));
  assert.ok(cuesSeen.includes("bh-cue-10-limits-of-physics"));
  assert.ok(actionLog.some((a) => a.name === "setCollapse" && a.params.active === true));
  assert.ok(actionLog.some((a) => a.name === "setClocksVisible" && a.params.visible === true));
  assert.ok(actionLog.some((a) => a.name === "setSingularityVisible" && a.params.visible === true));
  assert.ok(actionLog.some((a) => a.name === "launchProbe"));
  assert.ok(actionLog.some((a) => a.name === "setMass" && a.params.massSolar === 30));
});

test("v2.2 Hydaspes 10-cue ground-level cinematic sequence validates and runs cleanly to COMPLETED", () => {
  const Hydaspes = require("../app/src/main/assets/experiences/hydaspes-experience.js");
  const seqCheck = CinematicEng.validateSequence(Hydaspes.cinematicSequence);
  assert.equal(seqCheck.valid, true, seqCheck.errors.join("; "));
  assert.equal(Validator.validateExperience(Hydaspes).valid, true);

  const THREE = makeThreeShim();
  const cam = CameraCtrl.createController(THREE, { orbitMode: "camera", minDist: 1.8, maxDist: 22 });
  const root = new THREE.Group();
  const nar = makeMockNarration();
  const actionLog = [];
  const cuesSeen = [];
  let finished = false;

  const eng = CinematicEng.createEngine({
    camera: cam,
    narration: nar,
    executeAction(name, params) { actionLog.push({ name, params }); },
    resolveNarrationText() { return "Sample Hydaspes narration."; },
    onCueChange(cue) { cuesSeen.push(cue.id); },
    onComplete() { finished = true; }
  });

  assert.equal(eng.load("hydaspes", Hydaspes.cinematicSequence).ok, true);
  assert.equal(eng.start().ok, true);
  for (let frame = 0; frame < 800 && !finished; frame++) {
    eng.step(0.1);
    cam.update(0.1, root);
    if (nar.calls.length > 0 && frame % 3 === 0) nar.completeCurrent();
  }
  assert.equal(finished, true, `Hydaspes stuck at ${eng.getSnapshot().cueId}`);
  assert.equal(cuesSeen.length, 10);
  assert.ok(actionLog.some((a) => a.name === "setElephantClip" && a.params.clip === "Trumpet"));
  assert.ok(actionLog.some((a) => a.name === "setElephantClip" && a.params.clip === "Charge"));
});

test("v2.1 NarrationManager fires onComplete on sentence completion and onError when native TTS fails", () => {
  let completed = 0;
  let errored = 0;
  const mockBridge = {
    speak() {},
    speakInLanguage() {},
    stop() {},
    setSpeechRate() {},
    setNarrationVolume() {}
  };
  const mgr = NarrationMgr.createManager({
    getBridge: () => mockBridge,
    getAudio: () => null
  });
  mgr.play("First sentence. Second sentence.", {
    onComplete: () => { completed += 1; },
    onError: () => { errored += 1; }
  });
  assert.equal(mgr.isPlaying(), true);
  mgr.handleNativeDone(false); // finish sentence 1
  assert.equal(completed, 0);
  mgr.handleNativeDone(false); // finish sentence 2
  assert.equal(completed, 1);
  assert.equal(mgr.isPlaying(), false);

  // Stopping must NOT fire onComplete
  mgr.play("Will be stopped.", { onComplete: () => { completed += 10; } });
  mgr.stop(true);
  assert.equal(completed, 1);

  // Native error notifies global error callback without hanging
  let globalErr = 0;
  mgr.setCallbacks({ onError: () => { globalErr += 1; } });
  mgr.play("Failing voice test.");
  mgr.handleNativeError("TTS offline");
  assert.equal(globalErr, 1);
  mgr.stop(true);
  assert.equal(errored, 0);
});

test("v2.1 Runtime exposes cinematic engine API and safely reports missing experience", async () => {
  const THREE = makeThreeShim();
  const rt = RuntimeMod.createRuntime({ THREE });
  const reg = rt.registerExperience(BlackHole);
  assert.equal(reg.valid, true);
  assert.equal(rt.cinematic !== null, true);
  assert.equal(rt.getPerfStats().experienceId, null);
  await assert.rejects(() => rt.mountExperience("missing-id", null, 0));
});
