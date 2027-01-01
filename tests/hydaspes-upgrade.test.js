"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const Profiles = require("../app/src/main/assets/experiences/hydaspes/hydaspes-profiles.js");
const StageCfg = require("../app/src/main/assets/experiences/hydaspes/hydaspes-stage-config.js");
const Terrain = require("../app/src/main/assets/experiences/hydaspes/hydaspes-terrain.js");
const Formations = require("../app/src/main/assets/experiences/hydaspes/hydaspes-formations.js");
const Shaders = require("../app/src/main/assets/experiences/hydaspes/hydaspes-shaders.js");
const Hydaspes = require("../app/src/main/assets/experiences/hydaspes-experience.js");
const Runtime = require("../app/src/main/assets/engine/experience-runtime.js");

test("Hydaspes quality profiles enforce budgets and disable motion blur in VR", () => {
  const high = Profiles.resolveProfile("high", false);
  const std = Profiles.resolveProfile("medium", false);
  const vr = Profiles.resolveProfile("high", true);

  assert.equal(high.id, "DESKTOP_HIGH");
  assert.equal(std.id, "ANDROID_STANDARD");
  assert.equal(vr.id, "ANDROID_VR");

  assert.equal(vr.postFx.enabled, false);
  assert.equal(vr.postFx.motionBlur, false);
  assert.equal(std.postFx.motionBlur, false);
  assert.equal(high.postFx.motionBlur, false);
  assert.equal(vr.shadowEnabled, false);

  assert.ok(high.terrainSegsX > std.terrainSegsX && std.terrainSegsX > vr.terrainSegsX);
  assert.ok(high.waterLod > std.waterLod && std.waterLod > vr.waterLod);
  assert.ok(high.treeCount > std.treeCount && std.treeCount > vr.treeCount);
  assert.ok(high.rainCount > std.rainCount && std.rainCount > vr.rainCount);

  assert.equal(Runtime.normalizeQualityTier("desktop_high"), "high");
  assert.equal(Runtime.normalizeQualityTier("android_standard"), "medium");
  assert.equal(Runtime.normalizeQualityTier("android_vr"), "low");
});

test("Hydaspes decoupled stage config preserves all 10 stages, moods, SFX cues, and captionFree flag", () => {
  assert.equal(Hydaspes.captionFree, true);
  assert.equal(StageCfg.stages.length, 10);
  assert.equal(StageCfg.STAGE_MOODS.length, 10);
  assert.equal(StageCfg.cinematicSequence.length, 10);

  StageCfg.stages.forEach((st, idx) => {
    assert.ok(st.id === `hyd-${idx + 1}`, `Unexpected stage id at ${idx}: ${st.id}`);
    assert.ok(st.mood, `Stage ${st.id} missing atmosphere mood`);
    assert.ok(st.voice && st.voiceHi, `Stage ${st.id} missing bilingual narration`);
    assert.ok(st.cameraPose && Array.isArray(st.cameraPose.pos), `Stage ${st.id} missing cameraPose`);
  });

  // Verify key audio SFX cues preserved
  assert.equal(StageCfg.stages[3].cueSfx, "warDrum");
  assert.equal(StageCfg.stages[4].cueSfx, "warHorn");
  assert.equal(StageCfg.stages[5].cueSfx, "elephantTrumpet");
  assert.equal(StageCfg.stages[6].cueSfx, "marchStep");
  assert.equal(StageCfg.stages[7].cueSfx, "warDrum");
});

test("Hydaspes terrain heightfield forms carved river trough, raised island, and wet mudflats", () => {
  const rx0 = Terrain.riverCenterX(0);
  const bedY = Terrain.terrainHeight(rx0, 0);
  const westY = Terrain.terrainHeight(rx0 - 5.5, 0);
  const eastMudY = Terrain.terrainHeight(rx0 + 2.8, 2.5);
  const islandX = Terrain.riverCenterX(-4.6) + 0.12;
  const islandY = Terrain.terrainHeight(islandX, -4.6);

  assert.ok(bedY < Terrain.WATER_LEVEL - 0.3, `Expected submerged riverbed, got ${bedY}`);
  assert.ok(islandY > Terrain.WATER_LEVEL + 0.15, `Expected raised crossing island, got ${islandY}`);
  assert.ok(westY > eastMudY, "Expected western camp ridge higher than eastern flats");
  assert.ok(Terrain.bankWetness(3.1, 3.2, Terrain.terrainHeight(3.1, 3.2)) > 0.65, "Expected wet mudflat at chariot basin");
  assert.ok(Terrain.trampleFactor(2.2, 0.35) > 0.6, "Expected trampled earth at battle clash zone");
});

test("Hydaspes formations stay safely out of the river (Stages 1-3) and separated from cavalry", () => {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const f = Formations.computeFormationTargets(t);
    const sep = Math.hypot(f.cavalry.x - f.phalanx.x, f.cavalry.z - f.phalanx.z);
    assert.ok(sep >= 2.0, `Cavalry clipped near phalanx at t=${t.toFixed(2)}: dist=${sep.toFixed(2)}`);

    if (t <= 0.18) {
      const rx = Terrain.riverCenterX(f.phalanx.z);
      const westShore = rx - Terrain.riverHalfWidth(f.phalanx.z);
      // Front hoplite rank is at phalanx.x + 0.35; must remain west of shoreline
      assert.ok(f.phalanx.x + 0.35 < westShore - 0.35, `Hoplites stepped into river at t=${t.toFixed(2)}: frontX=${(f.phalanx.x + 0.35).toFixed(2)} shore=${westShore.toFixed(2)}`);
    }
  }
  const st5 = Formations.computeFormationTargets(0.5);
  const st1 = Formations.computeFormationTargets(0.0);
  assert.ok(st5.chariots.mudSink > st1.chariots.mudSink, "Expected deeper mud sink during Stage 5");
});

test("Hydaspes GLSL shaders expose valid ES 1.00 sources with sightline-safe cloud discard", () => {
  assert.ok(Shaders.RIVER_VERTEX.includes("aDepth") && Shaders.RIVER_FRAGMENT.includes("uLod"));
  assert.ok(Shaders.SKY_FRAGMENT.includes("uLightning") && Shaders.SKY_FRAGMENT.includes("mieGlow"));
  assert.ok(Shaders.CLOUD_FRAGMENT.includes("elevMask") && Shaders.CLOUD_FRAGMENT.includes("discard"));
  assert.ok(!Shaders.RIVER_FRAGMENT.includes("texture("), "Must use GLSL ES 1.00 compatible sampling");
});
