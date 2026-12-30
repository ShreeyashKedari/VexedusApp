/* ==========================================================================
   VEXEDUS Universal Immersive Experience Runtime (v2.0)
   Coordinates:
     - SceneManager (mount/unmount experiences + full GPU disposal)
     - Adaptive Quality Tiers (low | medium | high | ultra, plus legacy aliases)
     - CameraController (orbit, zoom, pan, focus, tours, free-fly, reset, VR rig)
     - InteractionManager (Raycaster picking, highlight, isolate, cutaway, explode)
     - TimelineEngine (Play/Pause/Replay/Speed/Scrub)
     - Stereoscopic VR (StereoCamera side-by-side + head tracking)
     - Bilingual 3D Leader-Line Callout Labels
     - Audio & Narration Cleanup + NeuroSync Event Routing
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(
      require("./lesson-validator.js"),
      require("./asset-manager.js"),
      require("./camera-controller.js"),
      require("./interaction-manager.js"),
      require("./timeline-engine.js"),
      require("./simulation-manager.js")
    );
  } else {
    root.VexedusExperienceRuntime = factory(
      root.VexedusLessonValidator,
      root.VexedusAssetManager,
      root.VexedusCameraController,
      root.VexedusInteractionManager,
      root.VexedusTimelineEngine,
      root.VexedusSimulationManager
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (Validator, AssetMgr, CameraCtrl, InteractionMgr, TimelineEng, SimMgr) {
  "use strict";

  const QUALITY_PRESETS = {
    low: { tier: "low", maxDpr: 1.0, shadows: false, shadowSize: 512, starCount: 380, segments: 48, particleScale: 0.45 },
    medium: { tier: "medium", maxDpr: 1.5, shadows: true, shadowSize: 512, starCount: 950, segments: 96, particleScale: 1.0 },
    high: { tier: "high", maxDpr: 2.0, shadows: true, shadowSize: 1024, starCount: 1650, segments: 144, particleScale: 1.45 },
    ultra: { tier: "ultra", maxDpr: 2.5, shadows: true, shadowSize: 2048, starCount: 2500, segments: 192, particleScale: 2.0 }
  };

  function normalizeQualityTier(tier) {
    if (tier === "mobile") return "low";
    if (tier === "balanced") return "medium";
    return QUALITY_PRESETS[tier] ? tier : "medium";
  }

  function createRuntime(options) {
    const opts = options || {};
    const THREE = opts.THREE || (typeof window !== "undefined" ? window.THREE : null);
    const registry = new Map();
    const simManager = SimMgr.createManager();
    const timeline = TimelineEng.createTimeline();

    let hostEl = opts.hostElement || null;
    let renderer = null;
    let scene = null;
    let stereo = null;
    let camCtrl = null;
    let assetMgr = null;
    let interactMgr = null;
    let clock = null;
    let rafId = 0;
    let qualityTier = normalizeQualityTier(opts.quality || "medium");
    let vrMode = false;
    let pausedWhenHidden = false;

    let activeExperience = null;
    let activeCtx = null;
    let activeRoot = null;
    let secondaryRoot = null;
    let envRoot = null;
    let labelsGroup = null;
    let labelEntries = {};
    let showLabels = true;
    let selectedEntities = [];
    let cutawayActive = false;
    let currentLang = "en";
    const pressedKeys = new Set();

    const callbacks = {
      onEntitySelected: opts.onEntitySelected || (() => {}),
      onPhaseChanged: opts.onPhaseChanged || (() => {}),
      onStatusChanged: opts.onStatusChanged || (() => {}),
      onAudioCue: opts.onAudioCue || (() => {}),
      onObserve: opts.onObserve || (() => {}),
      onTourStateChange: opts.onTourStateChange || (() => {})
    };

    function registerExperience(def) {
      const check = Validator.validateExperience(def);
      if (!check.valid) {
        console.error("Invalid experience definition:", def && def.id, check.errors);
        return check;
      }
      registry.set(def.id, def);
      return check;
    }

    function getQualityConfig() {
      return QUALITY_PRESETS[normalizeQualityTier(qualityTier)] || QUALITY_PRESETS.medium;
    }

    function ensureRenderer(host) {
      if (host) hostEl = host;
      if (!THREE || !hostEl) return false;
      if (renderer) {
        resize();
        return true;
      }

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xe5edf3);
      scene.fog = new THREE.Fog(0xe5edf3, 14, 58);

      camCtrl = CameraCtrl.createController(THREE, {
        fov: 46,
        aspect: Math.max(1, hostEl.clientWidth) / Math.max(1, hostEl.clientHeight)
      });
      scene.add(camCtrl.rig);

      assetMgr = AssetMgr.createManager(THREE);
      interactMgr = InteractionMgr.createManager(THREE);
      clock = new THREE.Clock();
      stereo = new THREE.StereoCamera();
      stereo.eyeSep = 0.064;

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
      renderer.setSize(hostEl.clientWidth || 360, hostEl.clientHeight || 360);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      applyQualitySettings();
      hostEl.insertBefore(renderer.domElement, hostEl.firstChild);

      bindPointerControls(renderer.domElement);
      bindKeyControls();
      startLoop();
      return true;
    }

    function applyQualitySettings() {
      if (!renderer || typeof window === "undefined") return;
      const preset = getQualityConfig();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = !!preset.shadows;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      if (scene) {
        scene.traverse((obj) => {
          if (obj.isDirectionalLight && obj.castShadow && obj.shadow && obj.shadow.mapSize) {
            if (obj.shadow.mapSize.width !== preset.shadowSize) {
              obj.shadow.mapSize.width = preset.shadowSize;
              obj.shadow.mapSize.height = preset.shadowSize;
              if (obj.shadow.map) { obj.shadow.map.dispose(); obj.shadow.map = null; }
            }
          }
        });
      }
      if (activeCtx && typeof activeCtx.onQualityChange === "function") {
        activeCtx.onQualityChange(preset);
      }
    }

    function setQualityTier(tier) {
      qualityTier = normalizeQualityTier(tier);
      applyQualitySettings();
    }

    function bindKeyControls() {
      if (typeof window === "undefined") return;
      window.addEventListener("keydown", (e) => {
        if (camCtrl && camCtrl.isFreeFly()) {
          pressedKeys.add(e.key.toLowerCase());
        }
      });
      window.addEventListener("keyup", (e) => {
        pressedKeys.delete(e.key.toLowerCase());
      });
    }

    function bindPointerControls(dom) {
      let down = false;
      let lastX = 0, lastY = 0;
      let moved = 0;
      let isPan = false;
      let lastTouchDist = 0;

      dom.addEventListener("pointerdown", (e) => {
        if (vrMode) return;
        down = true;
        isPan = !!(e.shiftKey || e.button === 2);
        lastX = e.clientX;
        lastY = e.clientY;
        moved = 0;
        camCtrl.setInteracting(true);
        camCtrl.setAutoRotate(false);
        try { dom.setPointerCapture(e.pointerId); } catch (_e) {}
      });
      dom.addEventListener("contextmenu", (e) => e.preventDefault());

      const finish = (e) => {
        if (!down) return;
        down = false;
        camCtrl.setInteracting(false);
        if (!vrMode && moved < 8 && e && typeof e.clientX === "number") {
          const hit = interactMgr.pick(e.clientX, e.clientY, dom, camCtrl.camera);
          if (hit) {
            selectedEntities = [hit.entityId];
            applyCurrentHighlights();
            callbacks.onAudioCue("raySelect", hit.panX);
            callbacks.onEntitySelected(hit);
            if (activeExperience && activeExperience.id) {
              callbacks.onObserve({
                experienceId: activeExperience.id,
                conceptId: hit.meta.conceptId || null,
                type: "structure.inspected",
                outcome: { selectedMesh: hit.entityId }
              });
            }
          }
        }
      };

      dom.addEventListener("pointerup", finish);
      dom.addEventListener("pointercancel", () => { down = false; camCtrl.setInteracting(false); });
      dom.addEventListener("pointermove", (e) => {
        if (!down || vrMode) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        moved += Math.hypot(dx, dy);
        if (isPan) camCtrl.panBy(dx * 0.008, dy * 0.008);
        else camCtrl.orbitBy(dx * 0.0085, dy * 0.0075);
        lastX = e.clientX;
        lastY = e.clientY;
      });

      dom.addEventListener("wheel", (e) => {
        if (vrMode) return;
        e.preventDefault();
        camCtrl.zoomBy(e.deltaY * 0.003);
      }, { passive: false });

      dom.addEventListener("touchmove", (e) => {
        if (vrMode || e.touches.length !== 2) return;
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (lastTouchDist) camCtrl.zoomBy((lastTouchDist - d) * 0.012);
        lastTouchDist = d;
      }, { passive: true });
      dom.addEventListener("touchend", () => { lastTouchDist = 0; });
    }

    function createPillLabel(spec) {
      const grp = new THREE.Group();
      const cv = document.createElement("canvas");
      cv.width = 512; cv.height = 116;
      const ctx = cv.getContext("2d");
      const r = 22, x = 6, y = 6, w = 500, h = 104;
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
      ctx.fillStyle = "rgba(10,20,30,0.92)"; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = spec.color || "#38cfc4"; ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const titleText = currentLang === "hi" && spec.titleHi ? spec.titleHi : spec.title;
      const subText = currentLang === "hi" && spec.subHi ? spec.subHi : spec.sub;
      ctx.font = "700 30px system-ui,-apple-system,sans-serif"; ctx.fillStyle = "#ffffff";
      ctx.fillText(titleText, 256, subText ? 42 : 58);
      if (subText) {
        ctx.font = "500 22px system-ui,-apple-system,sans-serif"; ctx.fillStyle = "#b8d0e3";
        ctx.fillText(subText, 256, 79);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.minFilter = THREE.LinearFilter;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sprite.position.set(spec.labelPos[0], spec.labelPos[1], spec.labelPos[2]);
      sprite.scale.set(spec.scale ? spec.scale[0] : 0.96, spec.scale ? spec.scale[1] : 0.22, 1);
      sprite.renderOrder = 10;
      grp.add(sprite);

      const lp = spec.labelPos, ap = spec.anchorPos;
      const edgeX = lp[0] < ap[0] ? lp[0] + 0.36 : lp[0] - 0.36;
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(edgeX, lp[1], lp[2]), new THREE.Vector3(ap[0], ap[1], ap[2])]),
        new THREE.LineBasicMaterial({ color: spec.color || 0x38cfc4, transparent: true, opacity: 0.9, depthTest: false })
      );
      line.renderOrder = 9;
      grp.add(line);

      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(spec.dotSize || 0.028, 12, 10),
        new THREE.MeshBasicMaterial({ color: spec.color || 0x38cfc4, depthTest: false })
      );
      dot.position.set(ap[0], ap[1], ap[2]);
      dot.renderOrder = 10;
      grp.add(dot);
      return grp;
    }

    let lastLabelSpecs = [];
    function setLabels(specs) {
      lastLabelSpecs = Array.isArray(specs) ? specs : [];
      if (!labelsGroup) return;
      while (labelsGroup.children.length > 0) {
        const ch = labelsGroup.children.pop();
        assetMgr.disposeObject3D(ch);
      }
      labelEntries = {};
      lastLabelSpecs.forEach((sp) => {
        const g = createPillLabel(sp);
        g.visible = false;
        labelsGroup.add(g);
        labelEntries[sp.id] = g;
      });
    }

    function updateVisibleLabels(visibleIds) {
      const ids = Array.isArray(visibleIds) ? visibleIds : [];
      Object.keys(labelEntries).forEach((id) => {
        labelEntries[id].visible = showLabels && ids.includes(id);
      });
    }

    function setLanguage(lang) {
      currentLang = lang === "hi" ? "hi" : "en";
      if (lastLabelSpecs.length > 0 && labelsGroup) {
        const curStage = timeline.getCurrentStage();
        setLabels(lastLabelSpecs);
        updateVisibleLabels(curStage ? curStage.labels : []);
      }
      if (activeCtx && typeof activeCtx.onLanguageChange === "function") {
        activeCtx.onLanguageChange(currentLang);
      }
    }

    function applyCurrentHighlights() {
      if (!interactMgr || !activeExperience) return;
      interactMgr.applyVisualState(selectedEntities, {
        cutaway: cutawayActive,
        cutawayIds: activeExperience.cutawayEntityIds || [],
        accentResolver: activeExperience.accentResolver || null
      });
    }

    function unmountActive() {
      if (camCtrl) {
        camCtrl.stopTour("unmount");
        camCtrl.setFreeFly(false);
      }
      if (activeCtx && typeof activeCtx.dispose === "function") {
        try { activeCtx.dispose(); } catch (_e) {}
      }
      if (activeRoot && scene) { scene.remove(activeRoot); assetMgr.disposeObject3D(activeRoot); }
      if (secondaryRoot && scene) { scene.remove(secondaryRoot); assetMgr.disposeObject3D(secondaryRoot); }
      if (envRoot && scene) { scene.remove(envRoot); assetMgr.disposeObject3D(envRoot); }
      if (interactMgr) interactMgr.clear();
      activeRoot = null;
      secondaryRoot = null;
      envRoot = null;
      labelsGroup = null;
      labelEntries = {};
      lastLabelSpecs = [];
      activeCtx = null;
      activeExperience = null;
      selectedEntities = [];
      cutawayActive = false;
    }

    function mountExperience(id, host, stageIdx) {
      const def = registry.get(id);
      if (!def) return Promise.reject(new Error("Unregistered experience: " + id));
      if (!ensureRenderer(host)) return Promise.reject(new Error("WebGL renderer unavailable"));

      unmountActive();
      activeExperience = def;

      envRoot = new THREE.Group();
      activeRoot = new THREE.Group();
      secondaryRoot = new THREE.Group();
      labelsGroup = new THREE.Group();
      activeRoot.add(labelsGroup);
      scene.add(envRoot, activeRoot, secondaryRoot);

      camCtrl.setRotationLimits(def.minDist || 1.9, def.maxDist || 18.0);
      camCtrl.setOrbitMode(def.orbitMode || "object");
      camCtrl.setFreeFly(false);
      camCtrl.setAutoRotate(false);
      if (def.stages && def.stages[0] && def.stages[0].cameraPose) {
        camCtrl.setDefaultPose(def.stages[0].cameraPose);
      }

      const api = {
        THREE,
        scene,
        envRoot,
        root: activeRoot,
        secondaryRoot,
        camera: camCtrl,
        assetMgr,
        interactMgr,
        simManager,
        timeline,
        getQualityConfig,
        getLanguage() { return currentLang; },
        setLabels,
        updateVisibleLabels,
        setSceneBackground(hex, fogNear, fogFar) {
          scene.background.setHex(hex);
          scene.fog.color.setHex(hex);
          scene.fog.near = fogNear || 14;
          scene.fog.far = fogFar || 58;
        },
        emitPhase(label, dotColor) { callbacks.onPhaseChanged(label, dotColor); },
        emitAudioCue(cue, panX) { callbacks.onAudioCue(cue, panX); },
        emitStatus(status) { callbacks.onStatusChanged(status); },
        emitObserve(ev) { callbacks.onObserve(Object.assign({ experienceId: def.id }, ev)); }
      };

      const loadMsg = currentLang === "hi" ? def.title + " तैयार हो रहा है…" : "Preparing " + def.title + "…";
      callbacks.onStatusChanged({ loading: true, title: loadMsg, sub: def.loadingNote || "Building 3D scene locally." });

      return Promise.resolve(def.mount(api))
        .then((ctx) => {
          if (activeExperience !== def) return null;
          activeCtx = ctx || {};
          applyQualitySettings();
          timeline.loadStages(def.stages, stageIdx || 0);
          applyStage(timeline.getCurrentStage(), timeline.getStageIndex());
          callbacks.onStatusChanged({ loading: false });
          return activeCtx;
        })
        .catch((err) => {
          callbacks.onStatusChanged({ loading: false, error: err ? (err.message || "Failed to load 3D experience") : "3D load error" });
          throw err;
        });
    }

    function applyStage(stage, idx) {
      if (!stage || !activeExperience) return;
      if (stage.cameraPose) {
        camCtrl.setDefaultPose(stage.cameraPose);
        camCtrl.flyTo(stage.cameraPose);
      }
      cutawayActive = !!stage.cutaway;
      selectedEntities = Array.isArray(stage.highlight) ? stage.highlight.slice() : [];
      if (interactMgr && typeof stage.exploded === "number") interactMgr.setExploded(stage.exploded);
      applyCurrentHighlights();
      updateVisibleLabels(stage.labels || []);
      if (activeCtx && typeof activeCtx.onStage === "function") activeCtx.onStage(stage, idx);
    }

    timeline.setCallbacks({
      onStageChange(stage, idx) {
        applyStage(stage, idx);
      },
      onCue(cue) {
        if (cue && cue.sfx) callbacks.onAudioCue(cue.sfx, cue.panX || 0);
      }
    });

    function startLoop() {
      const tick = () => {
        rafId = requestAnimationFrame(tick);
        if (pausedWhenHidden && !vrMode) return;
        const rawDt = Math.min(clock.getDelta(), 0.05);
        const dt = timeline.step(rawDt);

        if (camCtrl && camCtrl.isFreeFly() && pressedKeys.size > 0) {
          const fwd = (pressedKeys.has("w") || pressedKeys.has("arrowup") ? 1 : 0) - (pressedKeys.has("s") || pressedKeys.has("arrowdown") ? 1 : 0);
          const strafe = (pressedKeys.has("d") || pressedKeys.has("arrowright") ? 1 : 0) - (pressedKeys.has("a") || pressedKeys.has("arrowleft") ? 1 : 0);
          const elev = (pressedKeys.has("e") ? 1 : 0) - (pressedKeys.has("q") ? 1 : 0);
          if (fwd || strafe || elev) camCtrl.moveFree(fwd * rawDt * 3.8, strafe * rawDt * 3.8, elev * rawDt * 2.5);
        }

        if (interactMgr) interactMgr.updateExplode(rawDt);
        if (activeCtx && typeof activeCtx.update === "function") {
          activeCtx.update(dt, timeline.getSimTime(), rawDt);
        }
        camCtrl.update(rawDt, activeRoot, secondaryRoot);

        if (vrMode && hostEl) {
          const w = hostEl.clientWidth || 1, h = hostEl.clientHeight || 1, half = Math.floor(w / 2);
          camCtrl.camera.aspect = (w / 2) / h;
          camCtrl.camera.updateProjectionMatrix();
          stereo.update(camCtrl.camera);
          renderer.setScissorTest(true);
          renderer.setViewport(0, 0, half, h); renderer.setScissor(0, 0, half, h);
          renderer.render(scene, stereo.cameraL);
          renderer.setViewport(half, 0, w - half, h); renderer.setScissor(half, 0, w - half, h);
          renderer.render(scene, stereo.cameraR);
          renderer.setScissorTest(false);
        } else {
          renderer.render(scene, camCtrl.camera);
        }
      };
      tick();
    }

    function resize() {
      if (!renderer || !hostEl || !camCtrl) return;
      const w = hostEl.clientWidth || 1, h = hostEl.clientHeight || 1;
      camCtrl.camera.aspect = vrMode ? (w / 2) / h : w / h;
      camCtrl.camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function setVrMode(on) {
      vrMode = !!on;
      if (camCtrl) camCtrl.setVrMode(vrMode);
      resize();
    }

    function setSelectedEntities(ids, cutaway, labels, pose) {
      selectedEntities = Array.isArray(ids) ? ids : [];
      if (typeof cutaway === "boolean") cutawayActive = cutaway;
      applyCurrentHighlights();
      if (Array.isArray(labels)) updateVisibleLabels(labels);
      if (pose && camCtrl) camCtrl.flyTo(pose);
    }

    function setCutaway(on) {
      cutawayActive = !!on;
      applyCurrentHighlights();
      if (activeCtx && typeof activeCtx.onCutaway === "function") activeCtx.onCutaway(cutawayActive);
    }

    function setShowLabels(on, activeIds) {
      showLabels = !!on;
      updateVisibleLabels(activeIds || (timeline.getCurrentStage() ? timeline.getCurrentStage().labels : []));
    }

    function setBackdrop(kind) {
      if (activeCtx && typeof activeCtx.setBackdrop === "function") activeCtx.setBackdrop(kind);
    }

    function disposeAll() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      unmountActive();
      if (assetMgr) assetMgr.clearCache();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
        renderer = null;
      }
    }

    return {
      registerExperience,
      getExperience(id) { return registry.get(id) || null; },
      listExperiences() { return Array.from(registry.values()); },
      mountExperience,
      unmountActive,
      resize,
      setQualityTier,
      getQualityTier() { return normalizeQualityTier(qualityTier); },
      getQualityConfig,
      setLanguage,
      getLanguage() { return currentLang; },
      setPausedWhenHidden(flag) { pausedWhenHidden = !!flag; },
      setVrMode,
      applyHeadPose(w, x, y, z) { if (camCtrl) camCtrl.applyHeadPose(w, x, y, z); },
      recenterVr() { if (camCtrl) camCtrl.recenterVr(); },
      setSelectedEntities,
      setCutaway,
      isCutaway() { return cutawayActive; },
      setShowLabels,
      isShowLabels() { return showLabels; },
      setExploded(v) { if (interactMgr) interactMgr.setExploded(v); },
      setAutoRotate(on) { if (camCtrl) camCtrl.setAutoRotate(on); },
      isAutoRotate() { return camCtrl ? camCtrl.isAutoRotate() : false; },
      resetCamera() {
        const st = timeline.getCurrentStage();
        if (camCtrl) {
          if (st && st.cameraPose) { camCtrl.stopTour("reset"); camCtrl.setFreeFly(false); camCtrl.flyTo(st.cameraPose); }
          else camCtrl.reset();
        }
      },
      startTour(frames) {
        if (!camCtrl) return;
        camCtrl.startTour(frames, { onStop: () => callbacks.onTourStateChange(false) });
        callbacks.onTourStateChange(true);
      },
      stopTour() { if (camCtrl) camCtrl.stopTour("manual"); callbacks.onTourStateChange(false); },
      isTourPlaying() { return camCtrl ? camCtrl.isTourPlaying() : false; },
      setFreeFly(on) { if (camCtrl) camCtrl.setFreeFly(on); },
      isFreeFly() { return camCtrl ? camCtrl.isFreeFly() : false; },
      getCameraController() { return camCtrl; },
      focusOnEntity(id) {
        if (!interactMgr || !camCtrl) return;
        const ent = interactMgr.getEntity(id);
        if (ent && ent.meshes[0]) camCtrl.focusOnObject(ent.meshes[0], 2.2);
      },
      isolateEntity(id) {
        if (!interactMgr) return;
        interactMgr.setIsolated(id);
        applyCurrentHighlights();
      },
      setBackdrop,
      simManager,
      timeline,
      getActiveContext() { return activeCtx; },
      getActiveExperience() { return activeExperience; },
      disposeAll
    };
  }

  return {
    QUALITY_PRESETS,
    normalizeQualityTier,
    createRuntime
  };
});
