/* ==========================================================================
   VEXEDUS Experience 4 — History: Battle of the Hydaspes (326 BCE)
   Modular Rendering Orchestrator (v3.0)
   Delegates to decoupled modules under ./hydaspes/:
     - hydaspes-profiles.js     (DESKTOP_HIGH / ANDROID_STANDARD / ANDROID_VR)
     - hydaspes-stage-config.js (10 stages, moods, labels, 10-cue sequence)
     - hydaspes-shaders.js      (GLSL ES 1.00 layered terrain, river, sky, clouds)
     - hydaspes-terrain.js      (FBM valley, Jhelum ribbon, foothills, foliage)
     - hydaspes-atmosphere.js   (IBL, shadows, storm lighting, mood blending)
     - hydaspes-fx.js           (rain, splash ripples, river mist, mud/dust puffs)
     - hydaspes-postfx.js       (bloom, weather grading, vignette; off in VR)
     - hydaspes-formations.js   (28 GLB rigs, world-space motion, chariots, AO)
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(
      require("./hydaspes/hydaspes-profiles.js"),
      require("./hydaspes/hydaspes-stage-config.js"),
      require("./hydaspes/hydaspes-terrain.js"),
      require("./hydaspes/hydaspes-atmosphere.js"),
      require("./hydaspes/hydaspes-fx.js"),
      require("./hydaspes/hydaspes-postfx.js"),
      require("./hydaspes/hydaspes-formations.js")
    );
  } else {
    root.VexedusHydaspesExperience = factory(
      root.VexedusHydaspesProfiles,
      root.VexedusHydaspesStageConfig,
      root.VexedusHydaspesTerrain,
      root.VexedusHydaspesAtmosphere,
      root.VexedusHydaspesFx,
      root.VexedusHydaspesPostFx,
      root.VexedusHydaspesFormations
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Profiles, StageCfg, Terrain, Atmosphere, Fx, PostFx, Formations) {
  "use strict";

  const experienceDef = {
    id: "hydaspes",
    title: "Battle of the Hydaspes (326 BCE)",
    subtitle: "Alexander (Sikandar) vs. King Porus (Puru) at the Jhelum River",
    subject: "History",
    category: "history",
    ambience: "hydaspes",
    orbitMode: "camera",
    captionFree: true,
    noDimUnselected: true,
    highlightEmissiveIntensity: 0.08,
    neurosyncKey: "vxNeuroSyncState_history_v1",
    minDist: 1.8,
    maxDist: 22.0,
    environment: { type: "historical-battlefield", supportsBackdropSwitch: false },
    scientificDisclosure: {
      classification: "historical-reconstruction-cc0-assets",
      summary: "Educational historical reconstruction using rigged CC0 1.0 GLB characters/animals (see docs/assets-manifest.json) plus procedural valley terrain, monsoon river shader, and atmospheric effects. Eastern infantry attire & commander faces are period approximations, not portraits; unit counts reflect scaled classical accounts (Arrian, Plutarch, Diodorus)."
    },
    assets: [
      { kind: "glb", id: "war_elephant_rig", url: "./models/war_elephant_rig.glb" },
      { kind: "glb", id: "macedonian_hoplite_rig", url: "./models/macedonian_hoplite_rig.glb" },
      { kind: "glb", id: "indian_warrior_rig", url: "./models/indian_warrior_rig.glb" },
      { kind: "glb", id: "warhorse_anim", url: "./models/warhorse_anim.glb" },
      { kind: "glb", id: "camp_tent", url: "./models/camp_tent.glb" }
    ],
    cutawayEntityIds: ["hyd-river"],
    accentResolver() { return 0x5c4218; },
    structures: StageCfg.structures,
    stages: StageCfg.stages,
    tourKeyframes: StageCfg.tourKeyframes,
    cinematicSequence: StageCfg.cinematicSequence,
    simulation: {
      id: "hydaspes",
      title: "Timeline & Strategic Overview",
      titleHi: "समयरेखा और रणनीतिक मानचित्र",
      params: {
        timelineProgress: { label: "Battle Timeline", labelHi: "युद्ध समयरेखा", type: "range", min: 0, max: 1, step: 0.02, unit: "", default: 0 },
        strategicMap: { label: "Strategic Top-Down Map View", labelHi: "रणनीतिक मानचित्र दृश्य", type: "toggle", default: false }
      }
    },
    legend: [
      { color: "#3b82f6", label: "Macedonian (Sikandar)" },
      { color: "#f59e0b", label: "Paurava (King Porus)" },
      { color: "#1d78a6", label: "Jhelum / Monsoon Mud" }
    ],
    loadingNote: "Loading rigged war elephants, ancient warriors, warhorses & Jhelum valley shaders…",

    mount(api) {
      const { THREE, scene, envRoot, root, assetMgr, interactMgr, simManager, getQualityConfig, setLabels, camera, createAnimationController, renderer } = api;

      let activeProfile = Profiles.resolveProfile(getQualityConfig(), false);
      const windUniformRef = { uTime: { value: 0.0 }, uWind: { value: 0.75 } };

      const atmosphereSys = Atmosphere.buildAtmosphereSystem(THREE, scene, renderer || null, activeProfile);
      envRoot.add(atmosphereSys.group);

      const terrainSys = Terrain.buildTerrainSystem(THREE, activeProfile, windUniformRef);
      root.add(terrainSys.group);
      if (interactMgr) {
        interactMgr.registerEntity("hyd-river", terrainSys.waterMesh, StageCfg.ENTITY_META["hyd-river"]);
      }

      const fxSys = Fx.buildFxSystem(THREE, activeProfile);
      envRoot.add(fxSys.group);

      const postFx = PostFx.createPostFx(THREE, activeProfile);

      const formationsSys = Formations.buildFormationsSystem(
        THREE, root, interactMgr, assetMgr, StageCfg.ENTITY_META, activeProfile, createAnimationController
      );

      setLabels(StageCfg.labels);

      let currentProgressT = 0;
      let strategicMapMode = false;
      let lastMoodState = atmosphereSys.update(0, 0);

      function applyStageMoodByStorm(storm) {
        atmosphereSys.setTargetMood({ storm: Math.max(0, Math.min(1, Number(storm) || 0)) }, false);
      }

      function syncProfile(isVr) {
        const next = Profiles.resolveProfile(getQualityConfig(), !!isVr);
        activeProfile = next;
        atmosphereSys.applyProfile(next);
        terrainSys.applyProfile(next);
        fxSys.applyProfile(next);
        postFx.applyProfile(next);
        formationsSys.applyProfile(next);
      }

      const loadJobs = [
        assetMgr.loadGlb("./models/war_elephant_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/macedonian_hoplite_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/indian_warrior_rig.glb").catch(() => null),
        assetMgr.loadGlb("./models/warhorse_anim.glb").catch(() => null),
        assetMgr.loadGlb("./models/camp_tent.glb").catch(() => null)
      ];

      return Promise.all(loadJobs).then((glbs) => {
        formationsSys.populateFromGlbs(glbs);
        atmosphereSys.setTargetMood(StageCfg.STAGE_MOODS[0], true);
        lastMoodState = atmosphereSys.update(0, 0);
        terrainSys.update(0, lastMoodState);

        return {
          cinematicActions: {
            setProgress(params) {
              currentProgressT = Math.max(0, Math.min(1, Number(params && params.t) || 0));
              simManager.setParam("hydaspes", "timelineProgress", currentProgressT);
              formationsSys.setProgress(currentProgressT, false);
            },
            setStorm(params) {
              applyStageMoodByStorm(params && params.storm);
            },
            setArrows(params) {
              formationsSys.setArrowsVisible(!!(params && params.visible));
            },
            setElephantClip(params) {
              if (params && params.clip) formationsSys.setElephantClip(params.clip);
            },
            setSoldierClip(params) {
              if (params) formationsSys.setSoldierClip(params.macedonian, params.indian);
            },
            setHorseClip(params) {
              if (params && params.clip) formationsSys.setHorseClip(params.clip);
            },
            setStrategicMap(params) {
              strategicMapMode = !!(params && params.enabled);
              formationsSys.setArrowsVisible(strategicMapMode);
            }
          },
          getTargetPosition(targetId) {
            const p = formationsSys.getGroupPositions();
            if (targetId === "hyd-porus") return [p.porus.x, p.porus.y + 1.0, p.porus.z];
            if (targetId === "hyd-alexander") return [p.alexander.x, p.alexander.y + 0.8, p.alexander.z];
            if (targetId === "hyd-indian-elephants" && p.leadElephant) {
              return [p.leadElephant.x, p.leadElephant.y + 0.9, p.leadElephant.z];
            }
            return null;
          },
          getActiveProfile() {
            return activeProfile.id;
          },
          resetCinematicState() {
            strategicMapMode = false;
            currentProgressT = 0;
            formationsSys.setArrowsVisible(false);
            formationsSys.setProgress(0, true);
            atmosphereSys.setTargetMood(StageCfg.STAGE_MOODS[0], true);
          },
          onQualityChange() {
            syncProfile(camera && camera.getState && camera.getState().vrMode);
          },
          onVrChange(vrOn) {
            syncProfile(!!vrOn);
          },
          onStage(stage) {
            if (stage.mood) {
              atmosphereSys.setTargetMood(stage.mood, true);
            } else if (typeof stage.storm === "number") {
              applyStageMoodByStorm(stage.storm);
            }
            if (typeof stage.progressT === "number") {
              currentProgressT = stage.progressT;
              simManager.setParam("hydaspes", "timelineProgress", currentProgressT);
              // Snap immediately when user switches stages manually; cinematic cue uses setProgress(..., false)
              formationsSys.setProgress(currentProgressT, true);
            }
            formationsSys.setArrowsVisible(!!stage.showArrows || strategicMapMode);
            if (stage.cueSfx) api.emitAudioCue(stage.cueSfx, 0);
            if (strategicMapMode) {
              camera.flyTo({ pos: [0.2, 14.5, 4.2], target: [0.4, 0, 0] });
            }
          },
          onSimParamChange(keyChanged, val) {
            if (keyChanged === "timelineProgress") {
              currentProgressT = Math.max(0, Math.min(1, Number(val) || 0));
              formationsSys.setProgress(currentProgressT, true);
              const info = simManager.getReadouts("hydaspes");
              api.emitPhase(api.getLanguage() === "hi" ? info.phaseHi : info.phaseEn, "#f59e0b");
            } else if (keyChanged === "strategicMap") {
              strategicMapMode = !!val;
              formationsSys.setArrowsVisible(strategicMapMode);
              if (strategicMapMode) {
                camera.flyTo({ pos: [0.2, 14.5, 4.2], target: [0.4, 0, 0] });
              } else {
                const st = api.timeline.getCurrentStage();
                if (st && st.cameraPose) camera.flyTo(st.cameraPose);
              }
            }
          },
          focusStructureSpec(s) {
            if (!s) return;
            const gp = formationsSys.getGroupPositions();
            if (s.parts && s.parts.includes("hyd-alexander")) {
              camera.flyTo({ pos: [gp.alexander.x + 1.8, gp.alexander.y + 1.6, gp.alexander.z + 2.8], target: [gp.alexander.x, gp.alexander.y + 0.55, gp.alexander.z] });
            } else if (s.parts && (s.parts.includes("hyd-porus") || s.parts.includes("hyd-indian-elephants"))) {
              camera.flyTo({ pos: [gp.porus.x - 2.2, gp.porus.y + 1.8, gp.porus.z + 3.2], target: [gp.porus.x - 0.5, gp.porus.y + 0.85, gp.porus.z] });
            } else if (s.camPos && s.target) {
              camera.flyTo({ pos: s.camPos, target: s.target });
            }
          },
          getTelemetryReadout() {
            const t = simManager.getReadouts("hydaspes");
            const isHi = api.getLanguage() === "hi";
            return [
              { label: isHi ? "चरण" : "Phase", value: isHi ? t.phaseHi : t.phaseEn },
              { label: isHi ? "गज क्रिया" : "Elephants", value: formationsSys.getActiveElClip() },
              { label: isHi ? "प्रोफ़ाइल" : "Profile", value: activeProfile.label },
              { label: isHi ? "प्रगति" : "Timeline", value: Math.round(t.timelineProgress * 100) + "%" }
            ];
          },
          renderFrame(r, s, cam) {
            return postFx.render(r, s, cam, lastMoodState, !!(camera && camera.getState && camera.getState().vrMode));
          },
          getLastRenderStats() {
            return postFx.getLastSceneStats();
          },
          update(dt, simTime) {
            lastMoodState = atmosphereSys.update(dt, simTime);
            windUniformRef.uTime.value = simTime;
            windUniformRef.uWind.value = 0.55 + lastMoodState.storm * 1.15;
            terrainSys.update(simTime, lastMoodState);
            const clashAnchor = formationsSys.update(dt, simTime, lastMoodState.storm);
            fxSys.update(dt, simTime, lastMoodState, camera ? camera.camera : null, clashAnchor);
          },
          dispose() {
            postFx.dispose();
            atmosphereSys.dispose();
          }
        };
      });
    }
  };

  return experienceDef;
});
