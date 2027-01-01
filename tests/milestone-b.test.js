"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const AssetMgr = require("../app/src/main/assets/engine/asset-manager.js");
const ExperienceRuntime = require("../app/src/main/assets/engine/experience-runtime.js");
const VrFlow = require("../app/src/main/assets/engine/vr-flow.js");

const REPO_ROOT = path.resolve(__dirname, "..");

function makeMockThreeForRig() {
  class MockMatrix {
    constructor(tag) { this.tag = tag; }
    clone() { return new MockMatrix(this.tag + "_copy"); }
  }
  class MockSkeleton {
    constructor(bones, boneInverses) {
      this.bones = bones;
      this.boneInverses = boneInverses || [];
      this.disposed = false;
    }
    dispose() { this.disposed = true; }
  }
  class MockNode {
    constructor(name, flags) {
      this.name = name;
      this.children = [];
      Object.assign(this, flags || {});
      this.rotation = { x: 0, y: 0, z: 0 };
    }
    add(child) { this.children.push(child); }
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse(fn));
    }
    clone(recursive) {
      const copy = new MockNode(this.name, {
        isBone: this.isBone,
        isMesh: this.isMesh,
        isSkinnedMesh: this.isSkinnedMesh,
        geometry: this.geometry,
        material: this.material,
        skeleton: this.skeleton, // deliberately shared like Three.js Object3D.clone(true)
        bindMatrix: this.bindMatrix,
        bind(skel, bm) {
          this.skeleton = skel;
          this.bindMatrix = bm;
          this.boundCalls = (this.boundCalls || 0) + 1;
        }
      });
      if (recursive) {
        this.children.forEach((c) => copy.add(c.clone(true)));
      }
      return copy;
    }
  }
  class MockAction {
    constructor(clip) {
      this.clip = clip;
      this.playing = false;
      this.loopArgs = null;
      this.fadedOutTo = null;
      this.stopped = 0;
      this.resets = 0;
    }
    setLoop(mode, rep) { this.loopArgs = [mode, rep]; return this; }
    setEffectiveTimeScale(s) { this.timeScale = s; return this; }
    reset() { this.resets += 1; return this; }
    fadeIn(d) { this.fadeInDur = d; return this; }
    play() { this.playing = true; return this; }
    stop() { this.playing = false; this.stopped += 1; return this; }
    crossFadeTo(target, dur) { this.fadedOutTo = { target, dur }; return this; }
  }
  class MockMixer {
    constructor(root) {
      this.root = root;
      this.time = 0;
      this.timeScale = 1;
      this.updates = [];
      this.actions = new Map();
      this.uncached = false;
      this.stoppedAll = 0;
    }
    clipAction(clip) {
      const a = new MockAction(clip);
      this.actions.set(clip.name, a);
      return a;
    }
    update(dt) {
      this.updates.push(dt);
      this.time += dt * this.timeScale;
    }
    stopAllAction() {
      this.stoppedAll += 1;
      this.actions.forEach((a) => { a.playing = false; });
    }
    uncacheRoot() { this.uncached = true; }
  }
  class MockVector3 {
    toArray() { return [0, 0, 0]; }
  }
  class MockBox3 {
    constructor() {
      this.min = new MockVector3();
      this.max = new MockVector3();
    }
    setFromObject() { return this; }
    getSize() { return new MockVector3(); }
  }

  return {
    Skeleton: MockSkeleton,
    AnimationMixer: MockMixer,
    LoopOnce: 2200,
    LoopRepeat: 2201,
    Vector3: MockVector3,
    Box3: MockBox3,
    __MockNode: MockNode,
    __MockMatrix: MockMatrix
  };
}

test("AssetManager.cloneWithSkeleton creates independent bones and skeletons per SkinnedMesh clone", () => {
  const THREE = makeMockThreeForRig();
  const mgr = AssetMgr.createManager(THREE);

  const root = new THREE.__MockNode("RigRoot");
  const rootBone = new THREE.__MockNode("RootBone", { isBone: true });
  const upperBone = new THREE.__MockNode("UpperBone", { isBone: true });
  rootBone.add(upperBone);
  const skinned = new THREE.__MockNode("HeroMesh", {
    isMesh: true,
    isSkinnedMesh: true,
    geometry: { attributes: { position: { count: 102 }, normal: {}, uv: {} }, index: { count: 420 } },
    material: { type: "MeshStandardMaterial" },
    skeleton: new THREE.Skeleton([rootBone, upperBone], [new THREE.__MockMatrix("inv0"), new THREE.__MockMatrix("inv1")]),
    bindMatrix: new THREE.__MockMatrix("bind"),
    bind(skel, bm) { this.skeleton = skel; this.bindMatrix = bm; }
  });
  root.add(rootBone);
  root.add(skinned);

  const info = mgr.inspectModel(root);
  assert.equal(info.hasSkins, true);
  assert.equal(info.skinnedMeshCount, 1);
  assert.equal(info.boneCount, 2);
  assert.equal(info.totalTriangles, 140);

  const cloneA = mgr.cloneWithSkeleton(root);
  const cloneB = mgr.cloneWithSkeleton(root);

  const meshA = cloneA.children.find((c) => c.isSkinnedMesh);
  const meshB = cloneB.children.find((c) => c.isSkinnedMesh);
  const boneA = meshA.skeleton.bones[1];
  const boneB = meshB.skeleton.bones[1];

  assert.notEqual(meshA.skeleton, skinned.skeleton);
  assert.notEqual(meshA.skeleton, meshB.skeleton);
  assert.notEqual(boneA, upperBone);
  assert.notEqual(boneA, boneB);
  assert.equal(meshA.boundCalls, 1);

  // Mutating cloneA bone must NOT mutate source or cloneB.
  boneA.rotation.x = 0.75;
  assert.equal(upperBone.rotation.x, 0);
  assert.equal(boneB.rotation.x, 0);
});

test("AssetManager.createAnimationController plays, crossfades, throttles by Hz, and disposes cleanly", () => {
  const THREE = makeMockThreeForRig();
  const mgr = AssetMgr.createManager(THREE);
  const root = new THREE.__MockNode("Rig");
  const clips = [{ name: "Idle" }, { name: "March" }];

  const ctrl = mgr.createAnimationController(root, clips, { updateRateHz: 20 });
  assert.deepEqual(ctrl.listClips(), ["Idle", "March"]);
  assert.equal(ctrl.play("Idle", { loop: true }), true);
  assert.equal(ctrl.getState().activeClip, "Idle");

  // 20 Hz -> minimum step is 0.05s. Four 0.02s ticks accumulate to 0.08s and trigger on 3rd tick.
  assert.equal(ctrl.update(0.02), false);
  assert.equal(ctrl.update(0.02), false);
  assert.equal(ctrl.update(0.02), true);
  assert.equal(ctrl.mixer.updates.length, 1);
  assert.ok(Math.abs(ctrl.mixer.updates[0] - 0.06) < 1e-9);

  // Crossfade to March
  assert.equal(ctrl.crossFadeTo("March", 0.3), true);
  assert.equal(ctrl.getState().activeClip, "March");
  assert.ok(ctrl.mixer.actions.get("Idle").fadedOutTo);
  assert.equal(ctrl.mixer.actions.get("Idle").fadedOutTo.dur, 0.3);

  // Pause prevents update
  ctrl.setPaused(true);
  assert.equal(ctrl.update(0.2), false);
  ctrl.setPaused(false);
  ctrl.setTimeScale(2.0);
  assert.equal(ctrl.update(0.1), true);
  assert.ok(ctrl.getState().time > 0.25);

  // Dispose cleans up and blocks future calls
  ctrl.dispose();
  assert.equal(ctrl.mixer.uncached, true);
  assert.equal(ctrl.getState().disposed, true);
  assert.equal(ctrl.play("Idle"), false);
  assert.equal(ctrl.update(0.1), false);
});

test("ExperienceRuntime keeps UI language and narration language completely independent", () => {
  const spoken = [];
  const rt = ExperienceRuntime.createRuntime({
    narration: {
      play(txt, opts) { spoken.push(txt); if (opts && opts.onComplete) opts.onComplete(); },
      stop() {},
      pause() {},
      resume() {},
      isPlaying() { return false; },
      isPaused() { return false; }
    }
  });

  rt.setLanguage("hi");
  assert.equal(rt.getLanguage(), "hi");
  assert.equal(rt.getNarrationLanguage(), "en");

  rt.setNarrationLanguage("hi");
  rt.setLanguage("en");
  assert.equal(rt.getLanguage(), "en");
  assert.equal(rt.getNarrationLanguage(), "hi");

  assert.equal(ExperienceRuntime.QUALITY_PRESETS.low.animUpdateHz, 20);
  assert.equal(ExperienceRuntime.QUALITY_PRESETS.medium.animUpdateHz, 30);
  assert.equal(ExperienceRuntime.QUALITY_PRESETS.high.animUpdateHz, 60);
  assert.equal(ExperienceRuntime.QUALITY_PRESETS.ultra.animUpdateHz, 60);
});

test("VrFlow enforces 5-15s countdown bounds, skip, cancel cleanup, and exit", () => {
  assert.equal(VrFlow.clampCountdownSec(1), 5);
  assert.equal(VrFlow.clampCountdownSec(20), 15);
  assert.equal(VrFlow.clampCountdownSec(7), 7);
  assert.equal(VrFlow.clampCountdownSec("bad"), 12);

  let tickFn = null;
  let cleared = 0;
  const ticks = [];
  let entered = 0;
  let cancelled = 0;
  let exited = 0;

  const flow = VrFlow.createController({
    countdownSec: 5,
    setIntervalFn(fn) { tickFn = fn; return 42; },
    clearIntervalFn() { cleared += 1; tickFn = null; },
    onTick(s) { ticks.push(s.remainingSec); },
    onReadyToEnter() { entered += 1; },
    onCancel() { cancelled += 1; },
    onExit() { exited += 1; }
  });

  assert.equal(flow.getState(), VrFlow.STATES.IDLE);
  flow.begin("blackhole", { autonomous: true, countdownSec: 5 });
  assert.equal(flow.getState(), VrFlow.STATES.COUNTDOWN);
  assert.deepEqual(ticks, [5]);

  for (let i = 0; i < 5; i++) tickFn();
  assert.deepEqual(ticks, [5, 4, 3, 2, 1, 0]);
  assert.equal(flow.getState(), VrFlow.STATES.ACTIVE);
  assert.equal(entered, 1);
  assert.equal(flow.exit("done"), true);
  assert.equal(exited, 1);
  assert.equal(flow.getState(), VrFlow.STATES.IDLE);

  // Cancel mid-countdown must clear interval and never enter ACTIVE
  flow.begin("hydaspes", { autonomous: false, countdownSec: 6 });
  tickFn();
  assert.equal(flow.cancel("back"), true);
  assert.equal(cancelled, 1);
  assert.equal(tickFn, null);
  assert.ok(cleared >= 2);
  assert.equal(entered, 1);

  // StartNow skips remaining countdown immediately
  flow.begin("blackhole", { autonomous: true, countdownSec: 8 });
  assert.equal(flow.startNow(), true);
  assert.equal(entered, 2);
  assert.equal(flow.getState(), VrFlow.STATES.ACTIVE);
});

test("Manifest and Blender uncompressed skinned test fixture pass Python validators", () => {
  const manifestPath = path.join(REPO_ROOT, "docs", "assets-manifest.json");
  const fixtureGlb = path.join(REPO_ROOT, "blender", "fixtures", "pipeline_test_rig.glb");
  assert.ok(fs.existsSync(manifestPath), "docs/assets-manifest.json must exist");
  assert.ok(fs.existsSync(fixtureGlb), "blender/fixtures/pipeline_test_rig.glb must exist");

  const manifestOut = execFileSync("python3", [
    path.join(REPO_ROOT, "blender", "validate_manifest.py"),
    manifestPath
  ], { encoding: "utf8" });
  const manifestJson = JSON.parse(manifestOut);
  assert.equal(manifestJson.valid, true);

  const glbOut = execFileSync("python3", [
    path.join(REPO_ROOT, "blender", "validate_glb.py"),
    fixtureGlb,
    "--tier", "low",
    "--require-skin",
    "--require-animation"
  ], { encoding: "utf8" });
  const glbJson = JSON.parse(glbOut);
  assert.equal(glbJson.valid, true);
  assert.equal(glbJson.magic, "676c5446");
  assert.equal(glbJson.skin_count, 1);
  assert.equal(glbJson.animation_count, 1);
  assert.equal(glbJson.animations[0].name, "FixtureWave");
  assert.ok(!glbJson.extensions_used.includes("KHR_draco_mesh_compression"));
});
