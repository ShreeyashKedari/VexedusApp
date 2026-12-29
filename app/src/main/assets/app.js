/* ==========================================================================
   VEXEDUS v1.5 Application Controller & Universal Experience Runtime Orchestrator
   Preserves 11-part BodyParts3D heart.glb, StereoCamera VR, non-fighting
   Android rotation-vector head tracking, and NeuroSync Foundation v1.0 while
   powering multi-subject 3D learning across Biology, Physics, and Chemistry.
   ========================================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const RING_CIRCUMFERENCE = 2 * Math.PI * 28; // r=28 -> ~175.93
  const bridge = () => (window.Vexedus ? window.Vexedus : null);
  const sound = window.VexedusAudio || window.VexedusSound || {
    play() {}, playSpatial() {}, unlock() {}, setEnabled() {}, setMuted() {},
    setMasterVolume() {}, setVolume() {}, setBusVolume() {}, setAmbience() {},
    setMusicActive() {}, stopAmbience() {}, stopMusic() {}, stopSceneAudio() {},
    setNarrationActive() {}, setRingerNormal() {}, suspend() {}, getMixerState() { return {}; }
  };

  /* ---------------------- Safe Storage Helpers ---------------------- */
  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_e) {
      return fallback;
    }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_e) {}
  }

  /* ---------------------- Preferences & Device State ---------------------- */
  const DEFAULT_PREFS = {
    theme: "dark",             // "dark" | "light"
    textScale: "standard",     // "standard" | "large" | "xl"
    highContrast: false,
    masterVolume: 0.90,
    sfxEnabled: true,
    sfxVolume: 0.55,
    ambienceEnabled: true,
    ambienceVolume: 0.35,
    musicEnabled: false,
    musicVolume: 0.25,
    voiceName: "",
    voiceRate: 0.95,
    voiceVolume: 1.0,
    hapticsEnabled: true,
    reducedMotion: false,
    qualityTier: "auto",       // "auto" | "mobile" | "balanced" | "high"
    labBackdrop: "light",      // "light" | "slate"
    vrCaptionSize: "standard", // "standard" | "large"
    vrAutoNarrate: true,
    defaultBeat: true,
    onboardingDone: false
  };

  let prefs = Object.assign({}, DEFAULT_PREFS, readJson("vxPrefs", {}));
  let deviceState = {
    reducedMotion: false,
    systemHaptics: true,
    hasVibrator: false,
    ringerNormal: true,
    hasRotationSensor: false,
    lowRamDevice: false,
    ttsReady: false,
    sdkInt: 0,
    versionName: "1.5",
    versionCode: 5
  };

  function resolveQualityTier() {
    if (prefs.qualityTier && prefs.qualityTier !== "auto") return prefs.qualityTier;
    if (deviceState.lowRamDevice) return "mobile";
    if (typeof navigator !== "undefined" && navigator.deviceMemory && navigator.deviceMemory <= 3) return "mobile";
    return "balanced";
  }

  function refreshDeviceState() {
    const b = bridge();
    if (b && typeof b.getDeviceState === "function") {
      try {
        deviceState = Object.assign(deviceState, JSON.parse(b.getDeviceState()));
      } catch (_e) {}
    } else {
      deviceState.hasVibrator = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
      deviceState.ttsReady = typeof window.speechSynthesis !== "undefined";
      deviceState.reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    sound.setRingerNormal(deviceState.ringerNormal !== false);
    if (runtime) runtime.setQualityTier(resolveQualityTier());
    updateDeviceNotes();
    populateVoiceSelect();
  }

  function haptic(kind) {
    if (!prefs.hapticsEnabled) return;
    const b = bridge();
    if (b && typeof b.haptic === "function") {
      b.haptic(kind);
    } else if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      const pat = { tap: 8, select: 10, toggle: 10, confirm: 16, success: [12, 40, 18], complete: [14, 36, 14, 36, 24], error: [22, 35, 22] }[kind];
      if (pat) { try { navigator.vibrate(pat); } catch (_e) {} }
    }
  }

  function feedback(snd, hap) {
    if (snd && prefs.sfxEnabled) sound.play(snd);
    if (hap) haptic(hap);
  }

  function savePrefs() {
    writeJson("vxPrefs", prefs);
    applyPrefs();
  }

  function applyPrefs() {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.dataset.textScale = prefs.textScale;
    root.dataset.contrast = prefs.highContrast ? "high" : "normal";
    const effectiveReduced = prefs.reducedMotion || deviceState.reducedMotion;
    root.dataset.motion = effectiveReduced ? "reduced" : "full";

    const meta = $("metaThemeColor");
    if (meta) meta.setAttribute("content", prefs.theme === "light" ? "#F4F6F8" : "#0A0F14");
    const themeUse = $("quickThemeIcon") ? $("quickThemeIcon").querySelector("use") : null;
    if (themeUse) themeUse.setAttribute("href", prefs.theme === "light" ? "#i-moon" : "#i-sun");

    sound.setEnabled(!!(prefs.sfxEnabled || prefs.ambienceEnabled || prefs.musicEnabled));
    sound.setMasterVolume(prefs.masterVolume);
    sound.setBusVolume("sfx", prefs.sfxEnabled ? prefs.sfxVolume : 0);
    sound.setBusVolume("ambience", prefs.ambienceEnabled ? prefs.ambienceVolume : 0);
    sound.setBusVolume("music", prefs.musicEnabled ? prefs.musicVolume : 0);
    if (currentView === "lab" && !labStudyOnly) {
      const def = activeExpDef();
      sound.setAmbience(prefs.ambienceEnabled && def ? (def.ambience || "none") : "none");
      sound.setMusicActive(!!prefs.musicEnabled);
    }

    if (narration) {
      narration.setSpeed(prefs.voiceRate);
      narration.setVolume(prefs.voiceVolume);
      if (prefs.voiceName) narration.setVoice(prefs.voiceName);
    }

    const b = bridge();
    if (b) {
      if (typeof b.setHapticsEnabled === "function") b.setHapticsEnabled(prefs.hapticsEnabled);
      if (typeof b.setSpeechRate === "function") b.setSpeechRate(prefs.voiceRate);
      if (typeof b.setNarrationVolume === "function") b.setNarrationVolume(prefs.voiceVolume);
      if (typeof b.setVoice === "function" && prefs.voiceName) b.setVoice(prefs.voiceName);
      if (typeof b.setSystemChrome === "function") b.setSystemChrome(prefs.theme === "light");
    }

    if (runtime) {
      runtime.setQualityTier(resolveQualityTier());
      runtime.setBackdrop(prefs.labBackdrop);
    }

    const cap = $("vrCaption");
    if (cap) cap.classList.toggle("large", prefs.vrCaptionSize === "large");

    const host = $("viewer");
    if (host) {
      const def = activeExpDef();
      const useDarkSlate = (def && def.id === "blackhole") || prefs.labBackdrop !== "light";
      host.classList.toggle("backdrop-slate", useDarkSlate);
    }
    syncToolButtons();
    syncSettingsUI();
    updateDeviceNotes();
  }

  /* ---------------------- Content Catalog & Runtime ---------------------- */
  let runtime = null;
  let narration = null;
  let vrMode = false;
  let pausedTimeline = false;
  let timelineSpeedIdx = 1; // index into [0.5, 1.0, 1.5]
  const TIMELINE_SPEEDS = [0.5, 1.0, 1.5];

  const experiences = [
    { id: "heart", chipLabel: "Biology · Heart", eyebrow: "BIOLOGY · ANATOMY", title: "The Human Heart", category: "anatomy", subject: "Biology", badge: "Active · Class XII HSC", icon: "i-heart", tone: "live", status: "live", desc: "11-part BodyParts3D anatomy, cutaway chambers, blood-flow pathway, cardiac cycle & VR.", meta: "6 stages · 3D & VR", estTime: "12 min", compLabel: "Components", compVal: "11 meshes" },
    { id: "blackhole", chipLabel: "Physics · Black Holes", eyebrow: "PHYSICS · ASTROPHYSICS", title: "Black Holes & Spacetime", category: "physics", subject: "Physics", badge: "Live · Relativity & Orbits", icon: "i-orbit", tone: "phys", status: "live", desc: "Schwarzschild radius, GLSL gravitational lensing & accretion disk, Flamm curvature & probe experiment.", meta: "5 stages · Simulation & VR", estTime: "10 min", compLabel: "Simulation", compVal: "SI & GLSL" },
    { id: "chemistry", chipLabel: "Chemistry · Reactions", eyebrow: "CHEMISTRY · MOLECULAR LAB", title: "Molecules & Reactions", category: "chemistry", subject: "Chemistry", badge: "Live · VSEPR & Kinetics", icon: "i-atom", tone: "chem", status: "live", desc: "3D VSEPR molecular geometry (H₂O, CO₂, CH₄, NH₃), lone-pair repulsion, exploded view & reaction kinetics.", meta: "5 stages · Virtual Lab", estTime: "10 min", compLabel: "Models", compVal: "4 VSEPR + Lab" },
    { id: "brain", title: "Inside the Brain", category: "anatomy", subject: "Biology", icon: "i-brain", tone: "", status: "planned", desc: "Explore cortical lobes, neural pathways, and sensory processing in guided 3D.", meta: "Planned module" },
    { id: "electricity", title: "Electricity & Fields Lab", category: "physics", subject: "Physics", icon: "i-bolt", tone: "phys", status: "planned", desc: "Interactive circuit topology, potential differences, and electromagnetic induction.", meta: "Planned module" },
    { id: "vectors", title: "3D Vectors & Surfaces", category: "mathematics", subject: "Mathematics", icon: "i-cube", tone: "phys", status: "planned", desc: "Vector fields, multivariable calculus surfaces, and geometric transformations.", meta: "Planned module" }
  ];

  const plannedDisciplines = [
    { name: "Mathematics", icon: "i-cube", desc: "3D vectors, calculus surfaces & complex transformations" },
    { name: "Engineering", icon: "i-bolt", desc: "Circuit networks, gear trains & control feedback systems" },
    { name: "Human Systems", icon: "i-brain", desc: "Brain, lungs, skeletal & nervous system labs" },
    { name: "Earth & History", icon: "i-orbit", desc: "Plate tectonics, planetary systems & architectural reconstructions" }
  ];

  const heartFallbackQuestions = [
    ["Which chambers receive blood entering the heart?", ["Ventricles", "Atria", "Aorta", "Septum"], 1, "The right and left atria receive blood returning to the heart before passing it to the ventricles."],
    ["Which valve lies between the right atrium and right ventricle?", ["Mitral", "Aortic", "Tricuspid", "Pulmonary"], 2, "The tricuspid valve guards the right atrioventricular opening to prevent backflow."],
    ["Which vessel carries blood from the right ventricle to the lungs?", ["Pulmonary artery", "Pulmonary vein", "Aorta", "Vena cava"], 0, "The pulmonary artery (trunk) carries oxygen-poor blood away from the right ventricle to the lungs."],
    ["What defines double circulation in humans?", ["Two hearts pump together", "Blood passes through the heart twice per circuit", "Blood loops around the body twice", "Valves open in reverse"], 1, "Blood passes through the heart once for the pulmonary circuit and once for the systemic circuit."],
    ["What does systole mean in the cardiac cycle?", ["Relaxation", "Passive filling", "Contraction", "Gas exchange"], 2, "Systole refers to chamber contraction; diastole refers to relaxation and refilling."],
    ["Which chamber pumps oxygenated blood into the aorta?", ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"], 3, "The thick-walled left ventricle generates the pressure needed for systemic circulation through the aorta."]
  ];

  const EXP_3D_CHOICES = {
    heart: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "pulmonary-trunk", "ascending-aorta", "aortic-arch", "superior-vena-cava", "left-coronary", "right-coronary"],
    blackhole: ["bh-horizon", "bh-photon-sphere", "bh-accretion-disk", "bh-spacetime-grid", "bh-probe"],
    chemistry: ["chem-central-atom", "chem-outer-atom", "chem-covalent-bond", "chem-lone-pair", "chem-reaction-chamber"]
  };

  /* ---------------------- Register Universal Experiences ---------------------- */
  const experienceDefs = {};
  if (window.VexedusExperienceRuntime && window.THREE) {
    runtime = window.VexedusExperienceRuntime.createRuntime({
      THREE: window.THREE,
      hostElement: $("viewer"),
      quality: resolveQualityTier(),
      onEntitySelected(hit) { showInspectedEntity(hit); },
      onPhaseChanged(label, color) {
        if ($("phaseLabel")) $("phaseLabel").textContent = label;
        if ($("vrPhase")) $("vrPhase").textContent = String(label || "").toUpperCase();
        if ($("phaseDot") && color) $("phaseDot").style.background = color;
      },
      onStatusChanged(st) { handleRuntimeStatus(st); },
      onAudioCue(cue, panX) {
        if (!cue) return;
        const mix = sound.getMixerState ? sound.getMixerState() : {};
        if (cue === "raySelect") {
          if (prefs.sfxEnabled) sound.playSpatial("raySelect", panX || 0);
        } else if (prefs.ambienceEnabled || prefs.sfxEnabled) {
          sound.playSpatial(cue, panX || 0);
        }
      },
      onObserve(ev) {
        const eng = nsEngines[ev.experienceId] || activeNs();
        if (eng && ev && ev.type) {
          eng.observe({
            conceptId: ev.conceptId || defaultConceptForExp(ev.experienceId),
            activityId: ev.experienceId + "-3d",
            type: ev.type,
            outcome: ev.outcome || {}
          });
        }
      }
    });
    [window.VexedusHeartExperience, window.VexedusBlackHoleExperience, window.VexedusChemistryExperience].forEach((def) => {
      if (def) {
        const res = runtime.registerExperience(def);
        if (res.valid) experienceDefs[def.id] = def;
      }
    });
  } else {
    if (window.VexedusHeartExperience) experienceDefs.heart = window.VexedusHeartExperience;
    if (window.VexedusBlackHoleExperience) experienceDefs.blackhole = window.VexedusBlackHoleExperience;
    if (window.VexedusChemistryExperience) experienceDefs.chemistry = window.VexedusChemistryExperience;
  }

  /* ---------------------- NeuroSync Multi-Domain Intelligence ---------------------- */
  const nsEngines = {};
  if (window.NeuroSyncEngineFactory && window.NeuroSyncPersistence) {
    const adapter = window.NeuroSyncPersistence.createLocalStorageAdapter();
    if (window.NeuroSyncHeartKnowledge) {
      nsEngines.heart = window.NeuroSyncEngineFactory.createEngine({
        knowledge: window.NeuroSyncHeartKnowledge,
        storage: adapter,
        storageKey: "vxNeuroSyncState_v1",
        learnerId: "local-learner"
      });
    }
    if (window.NeuroSyncPhysicsKnowledge) {
      nsEngines.blackhole = window.NeuroSyncEngineFactory.createEngine({
        knowledge: window.NeuroSyncPhysicsKnowledge,
        storage: adapter,
        storageKey: "vxNeuroSyncState_physics_v1",
        learnerId: "local-learner"
      });
    }
    if (window.NeuroSyncChemistryKnowledge) {
      nsEngines.chemistry = window.NeuroSyncEngineFactory.createEngine({
        knowledge: window.NeuroSyncChemistryKnowledge,
        storage: adapter,
        storageKey: "vxNeuroSyncState_chemistry_v1",
        learnerId: "local-learner"
      });
    }
  }

  /* ---------------------- Per-Experience Progress & Migration ---------------------- */
  let activeExpId = localStorage.getItem("vxActiveExp") || "heart";
  if (!experienceDefs[activeExpId]) activeExpId = "heart";

  let seenMap = readJson("vxSeenMap", null);
  if (!seenMap || typeof seenMap !== "object") {
    seenMap = { heart: readJson("vxSeen", []), blackhole: [], chemistry: [] };
  }
  let lastStageMap = readJson("vxLastStageMap", null);
  if (!lastStageMap || typeof lastStageMap !== "object") {
    lastStageMap = { heart: Number(localStorage.getItem("vxLastLesson") || 0), blackhole: 0, chemistry: 0 };
  }
  let bestScoreMap = readJson("vxBestScoreMap", null);
  if (!bestScoreMap || typeof bestScoreMap !== "object") {
    const legacyBest = localStorage.getItem("vxBestScore");
    bestScoreMap = legacyBest !== null ? { heart: Number(legacyBest) } : {};
  }

  function activeExpMeta() { return experiences.find((e) => e.id === activeExpId) || experiences[0]; }
  function activeExpDef() { return experienceDefs[activeExpId] || experienceDefs.heart; }
  function getStagesFor(id) {
    const def = experienceDefs[id];
    return def && Array.isArray(def.stages) ? def.stages : [];
  }
  function getSeenSet(id) {
    const expId = id || activeExpId;
    return new Set(Array.isArray(seenMap[expId]) ? seenMap[expId] : []);
  }
  function saveSeenSet(id, setObj) {
    const expId = id || activeExpId;
    seenMap[expId] = [...setObj];
    writeJson("vxSeenMap", seenMap);
    if (expId === "heart") writeJson("vxSeen", seenMap.heart);
  }
  function getStageIndex(id) {
    const expId = id || activeExpId;
    const stages = getStagesFor(expId);
    const maxIdx = Math.max(0, stages.length - 1);
    return Math.max(0, Math.min(maxIdx, Number(lastStageMap[expId]) || 0));
  }
  function setStageIndex(id, idx) {
    const expId = id || activeExpId;
    const stages = getStagesFor(expId);
    const clamped = Math.max(0, Math.min(Math.max(0, stages.length - 1), idx));
    lastStageMap[expId] = clamped;
    writeJson("vxLastStageMap", lastStageMap);
    if (expId === "heart") localStorage.setItem("vxLastLesson", String(clamped));
    return clamped;
  }

  function selectExperience(id) {
    if (!experienceDefs[id]) return;
    activeExpId = id;
    localStorage.setItem("vxActiveExp", activeExpId);
    activeStructureIdx = -1;
    activeRouteIdx = -1;
    resetQuizState();
  }

  function activeNs(id) {
    return nsEngines[id || activeExpId] || nsEngines.heart || null;
  }
  function defaultConceptForExp(id) {
    if (id === "blackhole") return "bh.horizon";
    if (id === "chemistry") return "chem.vsepr-shape";
    return "heart.overview";
  }

  let activeAdaptiveSession = null; // { expId, intervention, item }

  function primaryConceptForLesson(idx, id) {
    const eng = activeNs(id || activeExpId);
    if (!eng) return null;
    const map = eng.knowledge.curriculum.lessonConceptMap[idx];
    return Array.isArray(map) && map.length > 0 ? map[0] : null;
  }

  function formatStrategy(s) {
    const labels = {
      direct: "Direct",
      analogy: "Analogy",
      "worked-example": "Worked Example",
      socratic: "Socratic",
      "demonstration-3d": "3D Demo",
      retrieval: "Retrieval",
      "spaced-revision": "Spaced Review"
    };
    return labels[s] || s || "Direct";
  }

  function formatStage(s) {
    const labels = {
      unassessed: "Unassessed",
      introduced: "Introduced",
      developing: "Developing",
      competent: "Competent",
      proficient: "Proficient",
      advanced: "Advanced"
    };
    return labels[s] || s || "Unassessed";
  }

  function stageBadgeClass(s) {
    if (s === "competent" || s === "proficient" || s === "advanced") return "badge-ok";
    if (s === "developing") return "badge-brass";
    if (s === "introduced") return "badge-live";
    return "badge-planned";
  }

  function openExportSheet() {
    const eng = activeNs();
    if (!eng) { showToast("NeuroSync unavailable", "error"); return; }
    const payload = eng.exportData();
    const json = JSON.stringify(payload, null, 2);
    const wrap = document.createElement("div");
    const info = document.createElement("p");
    info.className = "meta";
    info.style.marginBottom = "8px";
    info.textContent = "Subject: " + activeExpMeta().title + " · On-device only · Integrity: " + (payload.summary.integrityVerified ? "Verified" : "Tamper/corruption flagged") + " · Events: " + payload.summary.totalEvents + ".";
    const pre = document.createElement("pre");
    pre.className = "ns-export-pre";
    pre.textContent = json.slice(0, 6000) + (json.length > 6000 ? "\n… (truncated preview; Copy copies full JSON)" : "");
    wrap.append(info, pre);
    openSheet({
      eyebrow: "NEUROSYNC GOVERNANCE · ON-DEVICE",
      title: "Learner Data & Provenance",
      bodyNode: wrap,
      actions: [
        { label: "Close", cls: "btn-secondary" },
        {
          label: "Copy JSON",
          cls: "btn-primary",
          onClick: () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(json).then(() => showToast("Learner JSON copied", "ok")).catch(() => showToast("Copy unavailable", "error"));
            } else {
              showToast("Clipboard unavailable on this WebView");
            }
          }
        }
      ]
    });
  }

  /* ---------------------- Navigation Router & History Stack ---------------------- */
  let quizIndex = 0, quizScore = 0, answered = false, quizResults = [];
  let libraryFilter = "all", libraryQuery = "";

  const ROOT_TABS = new Set(["home", "hub", "library", "progress"]);
  const FOCUSED_VIEWS = new Set(["lab", "detail", "quiz", "settings"]);
  let currentView = "home";
  let navStack = ["home"];
  let labStudyOnly = false;
  let activeStructureIdx = -1, activeRouteIdx = -1;
  let telemetryTimer = 0;

  function renderView(id, pushHistory, opts) {
    if (!$("page-" + id)) return;
    const prev = currentView;
    if (prev === "lab" && id !== "lab") {
      if (vrMode) setVr(false);
      stopVoice();
      sound.stopSceneAudio();
      if (telemetryTimer) { clearInterval(telemetryTimer); telemetryTimer = 0; }
      if (runtime) runtime.setPausedWhenHidden(true);
    }
    if (opts && opts.expId && experienceDefs[opts.expId]) {
      selectExperience(opts.expId);
    }
    currentView = id;

    if (pushHistory !== false) {
      if (ROOT_TABS.has(id)) {
        navStack = [id];
      } else if (navStack[navStack.length - 1] !== id) {
        navStack.push(id);
      }
    }

    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
    $("page-" + id).classList.add("active");
    document.body.classList.toggle("focused-view", FOCUSED_VIEWS.has(id));

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === id);
    });

    window.scrollTo({ top: 0, behavior: "auto" });

    if (id === "home") renderHome();
    if (id === "hub") renderHub();
    if (id === "library") renderLibrary();
    if (id === "detail") renderDetail();
    if (id === "progress") renderProgress();
    if (id === "settings") { refreshDeviceState(); syncSettingsUI(); }
    if (id === "quiz") {
      if (opts && opts.fresh) resetQuizState();
      renderQuiz();
    }
    if (id === "lab") {
      if (runtime) runtime.setPausedWhenHidden(false);
      setLabMode(opts && opts.studyOnly ? "study" : "3d", true);
      if (!opts || !opts.studyOnly) {
        setupLab();
      }
      renderLesson();
      renderStructures();
      renderBloodRoute();
      renderExperimentPanel();
      startTelemetryLoop();
      if (opts && opts.enterVr) {
        setupLab().then(() => setTimeout(() => setVr(true), 80)).catch(() => {});
      }
    }
  }

  function navigate(id, opts) {
    sound.unlock();
    if (id === "lab" || id === "detail") feedback("open", "select");
    else if (ROOT_TABS.has(id)) feedback("nav", "tap");
    else feedback("tap", "tap");
    renderView(id, true, opts);
  }

  function goBack() {
    if (vrMode) {
      setVr(false);
      feedback("toggleOff", "tap");
      return true;
    }
    if (closeTopOverlay()) {
      feedback("tap", "tap");
      return true;
    }
    if ($("onboarding").classList.contains("open")) {
      closeOnboarding();
      return true;
    }
    if (navStack.length > 1) {
      navStack.pop();
      const target = navStack[navStack.length - 1] || "home";
      feedback("nav", "tap");
      renderView(target, false);
      return true;
    }
    if (currentView !== "home") {
      navStack = ["home"];
      feedback("nav", "tap");
      renderView("home", false);
      return true;
    }
    return false;
  }

  window.onAndroidBack = goBack;

  /* ---------------------- Reusable UI: Toast, Sheet, Dialog ---------------------- */
  let toastTimer = 0;
  function showToast(msg, type) {
    const stack = $("toastStack");
    if (!stack) return;
    stack.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    stack.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  }

  function openSheet(opts) {
    $("sheetEyebrow").textContent = opts.eyebrow || "INFO";
    $("sheetTitle").textContent = opts.title || "";
    const body = $("sheetBody");
    body.innerHTML = "";
    if (typeof opts.body === "string") {
      const p = document.createElement("p");
      p.textContent = opts.body;
      body.appendChild(p);
    } else if (opts.bodyNode) {
      body.appendChild(opts.bodyNode);
    }
    const actions = $("sheetActions");
    actions.innerHTML = "";
    (opts.actions || [{ label: "Close", cls: "btn-secondary" }]).forEach((act) => {
      const b = document.createElement("button");
      b.className = "btn " + (act.cls || "btn-secondary");
      b.textContent = act.label;
      b.addEventListener("click", () => {
        closeSheet();
        if (act.onClick) act.onClick();
      });
      actions.appendChild(b);
    });
    $("sheetBackdrop").classList.add("open");
    $("sheetBackdrop").setAttribute("aria-hidden", "false");
    feedback("tap", "tap");
  }
  function closeSheet() {
    $("sheetBackdrop").classList.remove("open");
    $("sheetBackdrop").setAttribute("aria-hidden", "true");
  }
  $("sheetBackdrop").addEventListener("click", (e) => { if (e.target === $("sheetBackdrop")) closeSheet(); });

  let dialogOnConfirm = null;
  function openDialog(opts) {
    $("dialogTitle").textContent = opts.title;
    $("dialogMessage").textContent = opts.message;
    const confirmBtn = $("dialogConfirm");
    confirmBtn.textContent = opts.confirmLabel || "Confirm";
    confirmBtn.className = "btn " + (opts.danger ? "btn-danger" : "btn-primary");
    dialogOnConfirm = opts.onConfirm || null;
    $("dialogBackdrop").classList.add("open");
    $("dialogBackdrop").setAttribute("aria-hidden", "false");
    feedback("tap", "tap");
  }
  function closeDialog() {
    $("dialogBackdrop").classList.remove("open");
    $("dialogBackdrop").setAttribute("aria-hidden", "true");
    dialogOnConfirm = null;
  }
  $("dialogCancel").addEventListener("click", closeDialog);
  $("dialogConfirm").addEventListener("click", () => {
    const fn = dialogOnConfirm;
    closeDialog();
    if (fn) fn();
  });
  $("dialogBackdrop").addEventListener("click", (e) => { if (e.target === $("dialogBackdrop")) closeDialog(); });

  function closeTopOverlay() {
    if ($("dialogBackdrop").classList.contains("open")) { closeDialog(); return true; }
    if ($("sheetBackdrop").classList.contains("open")) { closeSheet(); return true; }
    return false;
  }

  function showPlannedPreview(exp) {
    openSheet({
      eyebrow: (exp.subject || "ROADMAP").toUpperCase() + " · IN DEVELOPMENT",
      title: exp.title,
      body: exp.desc + " This module is planned for a future VEXEDUS release. Explore The Human Heart right now to experience full 3D anatomy, guided narration, and VR.",
      actions: [
        { label: "Close", cls: "btn-secondary" },
        { label: "Open Heart Lab", cls: "btn-primary", onClick: () => navigate("lab") }
      ]
    });
  }

  /* ---------------------- Onboarding ---------------------- */
  let onbStep = 0;
  function openOnboarding() {
    onbStep = 0;
    syncOnboardingUI();
    $("onboarding").classList.add("open");
  }
  function closeOnboarding() {
    prefs.onboardingDone = true;
    savePrefs();
    $("onboarding").classList.remove("open");
    feedback("confirm", "confirm");
  }
  function syncOnboardingUI() {
    document.querySelectorAll(".onb-slide").forEach((s) => {
      s.classList.toggle("active", Number(s.dataset.slide) === onbStep);
    });
    document.querySelectorAll(".onb-dot").forEach((d, i) => d.classList.toggle("active", i === onbStep));
    $("onbBackBtn").classList.toggle("hide", onbStep === 0);
    $("onbNextBtn").innerHTML = onbStep === 2 ? "Enter VEXEDUS" : 'Continue <svg class="ic ic-sm"><use href="#i-arrow-r"/></svg>';
    $("onbSwSfx").setAttribute("aria-checked", String(prefs.sfxEnabled));
    $("onbSwHaptics").setAttribute("aria-checked", String(prefs.hapticsEnabled));
  }
  $("onbSkipBtn").addEventListener("click", closeOnboarding);
  $("onbBackBtn").addEventListener("click", () => { onbStep = Math.max(0, onbStep - 1); syncOnboardingUI(); feedback("tap", "tap"); });
  $("onbNextBtn").addEventListener("click", () => {
    if (onbStep < 2) {
      onbStep++;
      syncOnboardingUI();
      feedback("nav", "tap");
    } else {
      closeOnboarding();
    }
  });
  $("onbSwSfx").addEventListener("click", () => {
    prefs.sfxEnabled = !prefs.sfxEnabled;
    savePrefs();
    $("onbSwSfx").setAttribute("aria-checked", String(prefs.sfxEnabled));
    feedback(prefs.sfxEnabled ? "toggleOn" : "toggleOff", "toggle");
  });
  $("onbSwHaptics").addEventListener("click", () => {
    prefs.hapticsEnabled = !prefs.hapticsEnabled;
    savePrefs();
    $("onbSwHaptics").setAttribute("aria-checked", String(prefs.hapticsEnabled));
    feedback(prefs.hapticsEnabled ? "toggleOn" : "toggleOff", "toggle");
  });

  /* ---------------------- Screen Renderers ---------------------- */
  function setRing(el, pct) {
    if (!el) return;
    el.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct / 100));
  }

  function renderHome() {
    const expMeta = activeExpMeta();
    const eng = activeNs(activeExpId);
    const stages = getStagesFor(activeExpId);
    const stageIdx = getStageIndex(activeExpId);
    const seen = getSeenSet(activeExpId);
    const nsSummary = eng ? eng.getMasterySummary() : null;
    const nextDec = eng ? eng.decide() : null;
    const pct = nsSummary && nsSummary.totalConcepts > 0
      ? Math.round((nsSummary.masteredCount / nsSummary.totalConcepts) * 100)
      : 0;
    const hr = new Date().getHours();
    $("homeGreeting").textContent = hr < 12 ? "Good morning." : hr < 18 ? "Ready to explore." : "Evening study session.";
    if ($("homeSubjectBadge")) $("homeSubjectBadge").textContent = expMeta.subject.toUpperCase() + " · ACTIVE";
    $("homeHeroMeta").textContent = nextDec
      ? expMeta.subject.toUpperCase() + " · NEUROSYNC · " + nextDec.action.replace(/-/g, " ").toUpperCase()
      : expMeta.subject.toUpperCase() + " · STAGE " + (stageIdx + 1) + " OF " + Math.max(1, stages.length);
    $("homeHeroTitle").textContent = nextDec ? nextDec.conceptTitle : (stages[stageIdx] ? stages[stageIdx].title : expMeta.title);
    $("homeHeroDesc").textContent = nextDec ? nextDec.reason : (stages[stageIdx] ? stages[stageIdx].text : expMeta.desc);
    $("homeResumeLabel").textContent = seen.size > 0 ? "Resume Lab" : "Start Lab";
    $("homeProgressPct").textContent = pct + "%";
    setRing($("homeProgressRing"), pct);
    if ($("homeStepperHeading")) $("homeStepperHeading").textContent = expMeta.title + " Path";

    const best = bestScoreMap[activeExpId];
    if (nsSummary && nsSummary.activeMisconceptions > 0) {
      $("homeQuizMeta").textContent = nsSummary.activeMisconceptions + " gap(s) flagged";
    } else if (nsSummary && nsSummary.dueRevisions > 0) {
      $("homeQuizMeta").textContent = nsSummary.dueRevisions + " revision due";
    } else if (typeof best === "number") {
      $("homeQuizMeta").textContent = "Best score: " + best + "%";
    } else {
      const qCount = eng && eng.knowledge.defaultQuizIds ? eng.knowledge.defaultQuizIds.length : heartFallbackQuestions.length;
      $("homeQuizMeta").textContent = qCount + " checks ready";
    }

    // Horizontal stage stepper
    const stepper = $("homeLessonStepper");
    stepper.innerHTML = "";
    stages.forEach((l, i) => {
      const btn = document.createElement("button");
      btn.className = "step-chip" + (i === stageIdx ? " current" : seen.has(i) ? " done" : "");
      btn.innerHTML = `<span class="step-num">${seen.has(i) && i !== stageIdx ? "✓" : i + 1}</span><span class="step-text">${l.title}</span>`;
      btn.addEventListener("click", () => {
        setStageIndex(activeExpId, i);
        navigate("lab");
      });
      stepper.appendChild(btn);
    });

    // Featured shelf: All 3 Live Worlds + 1 Planned teaser
    const shelf = $("homeDiscoverShelf");
    shelf.innerHTML = "";
    experiences.slice(0, 4).forEach((exp) => shelf.appendChild(createExpCard(exp)));
  }

  function createExpCard(exp) {
    const card = document.createElement("button");
    card.className = "exp-card";
    card.setAttribute("aria-label", exp.title + " — " + exp.subject + ", " + (exp.status === "live" ? "Live experience" : "Planned module"));
    card.innerHTML = `
      <div class="exp-card-top">
        <div class="exp-glyph ${exp.tone}"><svg class="ic"><use href="#${exp.icon}"/></svg></div>
        <span class="badge ${exp.status === "live" ? "badge-live" : "badge-planned"}">${exp.status === "live" ? "Live" : "Planned"}</span>
      </div>
      <h3>${exp.title}</h3>
      <p>${exp.desc}</p>
      <span class="meta">${exp.meta}</span>
    `;
    card.addEventListener("click", () => {
      if (exp.status === "live") navigate("detail", { expId: exp.id });
      else showPlannedPreview(exp);
    });
    return card;
  }

  function renderHub() {
    const liveContainer = $("hubLiveModules");
    if (liveContainer) {
      liveContainer.innerHTML = "";
      experiences.filter((e) => e.status === "live").forEach((exp) => {
        const stages = getStagesFor(exp.id);
        const seen = getSeenSet(exp.id);
        const eng = nsEngines[exp.id];
        const sum = eng ? eng.getMasterySummary() : null;
        const pct = stages.length ? Math.round((seen.size / stages.length) * 100) : 0;
        const masteryInfo = sum ? (sum.masteredCount + "/" + sum.totalConcepts + " mastered") : (seen.size + " / " + stages.length + " stages");

        const card = document.createElement("div");
        card.className = "surface";
        card.innerHTML = `
          <div class="exp-card-top">
            <span class="badge badge-live">${exp.badge || exp.subject}</span>
            <span class="meta mono-num">${seen.size}/${stages.length} stages · ${masteryInfo}</span>
          </div>
          <h2 class="title-md" style="margin-top:12px">${exp.subject} — ${exp.title}</h2>
          <p class="body-copy" style="margin-top:6px">${exp.desc}</p>
          <div class="bar" style="margin:14px 0"><i style="width:${pct}%"></i></div>
          <div class="btn-row">
            <button class="btn btn-primary" data-hub-detail="${exp.id}">Module Details</button>
            <button class="btn btn-secondary" data-hub-lab="${exp.id}">Enter 3D Lab</button>
          </div>
        `;
        card.querySelector("[data-hub-detail]").addEventListener("click", () => navigate("detail", { expId: exp.id }));
        card.querySelector("[data-hub-lab]").addEventListener("click", () => navigate("lab", { expId: exp.id }));
        liveContainer.appendChild(card);
      });
    }

    const list = $("hubPlannedList");
    list.innerHTML = "";
    plannedDisciplines.forEach((d) => {
      const btn = document.createElement("button");
      btn.className = "list-row";
      btn.innerHTML = `
        <div class="exp-glyph"><svg class="ic ic-sm"><use href="#${d.icon}"/></svg></div>
        <div class="list-row-main"><strong>${d.name}</strong><small>${d.desc}</small></div>
        <div class="list-row-end"><span class="badge badge-planned">Planned</span></div>
      `;
      btn.addEventListener("click", () => showPlannedPreview({ title: d.name + " Curriculum", subject: d.name, desc: d.desc + "." }));
      list.appendChild(btn);
    });
  }

  function renderLibrary() {
    const filters = [
      { id: "all", label: "All" },
      { id: "live", label: "Live" },
      { id: "anatomy", label: "Biology" },
      { id: "physics", label: "Physics" },
      { id: "chemistry", label: "Chemistry" },
      { id: "planned", label: "Planned" }
    ];
    const bar = $("libraryFilters");
    bar.innerHTML = "";
    filters.forEach((f) => {
      const b = document.createElement("button");
      b.className = "chip" + (libraryFilter === f.id ? " active" : "");
      b.textContent = f.label;
      b.addEventListener("click", () => {
        libraryFilter = f.id;
        feedback("select", "select");
        renderLibrary();
      });
      bar.appendChild(b);
    });

    const q = libraryQuery.trim().toLowerCase();
    const list = experiences.filter((e) => {
      const matchCat =
        libraryFilter === "all" ||
        e.category === libraryFilter ||
        e.status === libraryFilter;
      const matchText = !q || (e.title + " " + e.desc + " " + e.subject).toLowerCase().includes(q);
      return matchCat && matchText;
    });

    const grid = $("libraryGrid");
    grid.innerHTML = "";
    list.forEach((exp) => grid.appendChild(createExpCard(exp)));
    $("libraryEmpty").classList.toggle("hide", list.length > 0);
  }

  $("librarySearch").addEventListener("input", (e) => {
    libraryQuery = e.target.value;
    renderLibrary();
  });

  function renderDetail() {
    const meta = activeExpMeta();
    const def = activeExpDef();
    const stages = getStagesFor(activeExpId);
    const seen = getSeenSet(activeExpId);

    if ($("detailBadge")) $("detailBadge").textContent = meta.badge || "Live Module";
    if ($("detailEyebrow")) $("detailEyebrow").textContent = meta.eyebrow || (meta.subject + " · " + meta.category).toUpperCase();
    if ($("detailTitle")) $("detailTitle").textContent = meta.title;
    if ($("detailDesc")) $("detailDesc").textContent = meta.desc;
    if ($("detailSpec1Label")) $("detailSpec1Label").textContent = meta.compLabel || "Components";
    if ($("detailSpec1Val")) $("detailSpec1Val").textContent = meta.compVal || (def && def.structures ? def.structures.length + " groups" : "3D");
    $("detailLessonCount").textContent = stages.length + " stages";
    if ($("detailSpec3Val")) $("detailSpec3Val").textContent = meta.estTime || "10 min";
    $("detailProgressMeta").textContent = seen.size + " of " + stages.length + " explored";

    const list = $("detailSyllabusList");
    list.innerHTML = "";
    stages.forEach((l, i) => {
      const done = seen.has(i);
      const b = document.createElement("button");
      b.className = "list-row";
      b.innerHTML = `
        <span class="step-num" style="${done ? "background:var(--ok-soft);color:var(--ok)" : ""}">${done ? "✓" : i + 1}</span>
        <div class="list-row-main"><strong>${l.title}</strong><small>${l.key}</small></div>
        <div class="list-row-end"><svg class="ic ic-sm"><use href="#i-next"/></svg></div>
      `;
      b.addEventListener("click", () => {
        setStageIndex(activeExpId, i);
        navigate("lab");
      });
      list.appendChild(b);
    });

    if ($("detailAttribution") && def && def.scientificDisclosure) {
      $("detailAttribution").innerHTML = "<strong>Scientific scope:</strong> " + def.scientificDisclosure.summary;
    }
  }

  let progressExpId = null;
  function renderProgress() {
    if (!progressExpId || !experienceDefs[progressExpId]) progressExpId = activeExpId;
    const tabs = $("progressExpTabs");
    if (tabs) {
      tabs.innerHTML = "";
      experiences.filter((e) => e.status === "live").forEach((exp) => {
        const b = document.createElement("button");
        b.className = "chip" + (progressExpId === exp.id ? " active" : "");
        b.textContent = exp.chipLabel || exp.subject;
        b.addEventListener("click", () => {
          progressExpId = exp.id;
          feedback("select", "select");
          renderProgress();
        });
        tabs.appendChild(b);
      });
    }

    const stages = getStagesFor(progressExpId);
    const seen = getSeenSet(progressExpId);
    const eng = activeNs(progressExpId);
    const best = bestScoreMap[progressExpId];
    const nsSummary = eng ? eng.getMasterySummary() : null;
    const masteryPct = nsSummary && nsSummary.totalConcepts > 0
      ? Math.round((nsSummary.masteredCount / nsSummary.totalConcepts) * 100)
      : 0;

    setRing($("progressRing"), masteryPct);
    $("progressPctLabel").textContent = masteryPct + "%";
    $("statLessons").textContent = seen.size + "/" + stages.length;
    if ($("statMastered")) $("statMastered").textContent = nsSummary ? (nsSummary.masteredCount + "/" + nsSummary.totalConcepts) : "0/5";
    $("statBestQuiz").textContent = typeof best === "number" ? best + "%" : "—";

    const expTitle = (experiences.find((e) => e.id === progressExpId) || experiences[0]).title;
    if ($("progressLessonsHeading")) $("progressLessonsHeading").textContent = expTitle + " Stages";

    if (nsSummary && nsSummary.masteredCount === nsSummary.totalConcepts) {
      $("progressTitle").textContent = "All " + expTitle + " competencies demonstrated";
      $("progressSubtitle").textContent = "Continue spaced revisions and transfer scenarios to retain mastery.";
    } else if (nsSummary && nsSummary.activeMisconceptions > 0) {
      $("progressTitle").textContent = nsSummary.activeMisconceptions + " misconception(s) flagged";
      $("progressSubtitle").textContent = "NeuroSync recommends targeted follow-up checks in " + expTitle + ".";
    } else if (nsSummary && nsSummary.dueRevisions > 0) {
      $("progressTitle").textContent = nsSummary.dueRevisions + " revision check(s) due";
      $("progressSubtitle").textContent = "Quick recall checks keep long-term retention strong.";
    } else if (nsSummary && nsSummary.developingCount > 0) {
      $("progressTitle").textContent = "Building evidence-based mastery";
      $("progressSubtitle").textContent = nsSummary.masteredCount + " mastered · " + nsSummary.developingCount + " developing · " + nsSummary.unassessedCount + " unassessed.";
    } else {
      $("progressTitle").textContent = seen.size > 0 ? "Stages explored — assess next" : "Just getting started";
      $("progressSubtitle").textContent = "Take diagnostic checks to build real competency evidence.";
    }

    if ($("nsIntegrityBadge") && nsSummary) {
      $("nsIntegrityBadge").textContent = (nsSummary.integrityVerified ? "Verified" : "Check flag") + " · " + nsSummary.totalEvents + " ev";
    }

    const compList = $("nsCompetencyList");
    if (compList && nsSummary) {
      compList.innerHTML = "";
      nsSummary.concepts.forEach((c) => {
        const row = document.createElement("button");
        row.className = "list-row";
        const est = c.inferredEstimate !== null ? Math.round(c.inferredEstimate * 100) + "%" : "—";
        const unc = Math.round(c.uncertainty * 100) + "% unc.";
        const retTxt = c.retentionStatus !== "none" ? " · Ret: " + c.retentionStatus : "";
        const miscHtml = c.activeMisconceptions.length > 0
          ? `<div class="ns-misc-note">Gap: ${c.activeMisconceptions[0].label}</div>`
          : "";
        row.innerHTML = `
          <div class="list-row-main">
            <strong>${c.title}</strong>
            <div class="ns-comp-meta">Est: ${est} · Evidence: ${c.evidenceCount} · ${unc}${retTxt}</div>
            ${miscHtml}
          </div>
          <div class="list-row-end"><span class="badge ${stageBadgeClass(c.stage)}">${formatStage(c.stage)}</span></div>
        `;
        row.addEventListener("click", () => {
          setStageIndex(progressExpId, typeof c.lessonIndex === "number" ? c.lessonIndex : 0);
          navigate("lab", { expId: progressExpId });
        });
        compList.appendChild(row);
      });
    }

    const cl = $("progressChecklist");
    cl.innerHTML = "";
    stages.forEach((l, i) => {
      const done = seen.has(i);
      const b = document.createElement("button");
      b.className = "list-row";
      b.innerHTML = `
        <span class="step-num" style="${done ? "background:var(--ok-soft);color:var(--ok)" : ""}">${done ? "✓" : i + 1}</span>
        <div class="list-row-main"><strong>${l.title}</strong><small>${done ? "Explored (activity only)" : "Not visited yet"}</small></div>
        <div class="list-row-end"><svg class="ic ic-sm"><use href="#i-next"/></svg></div>
      `;
      b.addEventListener("click", () => {
        setStageIndex(progressExpId, i);
        navigate("lab", { expId: progressExpId });
      });
      cl.appendChild(b);
    });
  }

  function confirmResetProgress() {
    openDialog({
      title: "Reset all learning progress?",
      message: "This clears completed stages, quiz scores, and all on-device NeuroSync competency evidence across all subjects. Preferences stay intact.",
      confirmLabel: "Reset Data",
      danger: true,
      onConfirm: () => {
        seenMap = { heart: [], blackhole: [], chemistry: [] };
        lastStageMap = { heart: 0, blackhole: 0, chemistry: 0 };
        bestScoreMap = {};
        activeAdaptiveSession = null;
        ["vxSeen", "vxSeenMap", "vxLastLesson", "vxLastStageMap", "vxScore", "vxBestScore", "vxBestScoreMap", "vxQuizAttempts"].forEach((k) => localStorage.removeItem(k));
        Object.values(nsEngines).forEach((eng) => { if (eng) eng.resetLearnerData(); });
        resetQuizState();
        renderProgress();
        renderHome();
        showToast("Learning progress reset", "ok");
        feedback("confirm", "confirm");
      }
    });
  }

  /* ---------------------- Knowledge Check / Adaptive Assessment ---------------------- */
  function resetQuizState() {
    quizIndex = 0;
    quizScore = 0;
    answered = false;
    quizResults = [];
    activeAdaptiveSession = null;
  }

  function startAdaptiveAssessment(decision, expIdOverride) {
    const expId = expIdOverride || activeExpId;
    const eng = activeNs(expId);
    if (!eng) { navigate("quiz", { fresh: true, expId }); return; }
    const iv = eng.buildIntervention(decision);
    const item = iv.followUpItemId ? eng.knowledge.getItem(iv.followUpItemId) : null;
    if (!item) { navigate("quiz", { fresh: true, expId }); return; }
    activeAdaptiveSession = { expId, intervention: iv, item };
    answered = false;
    navigate("quiz", { expId });
  }

  function appendConfidenceAndHint(card, item, stateObj, eng) {
    const confRow = document.createElement("div");
    confRow.className = "ns-conf-row";
    const lbl = document.createElement("span");
    lbl.textContent = "Confidence (optional):";
    confRow.appendChild(lbl);
    [
      { label: "Low", val: 0.3 },
      { label: "Medium", val: 0.65 },
      { label: "High", val: 0.95 }
    ].forEach((c) => {
      const cb = document.createElement("button");
      cb.type = "button";
      cb.className = "ns-conf-btn";
      cb.textContent = c.label;
      cb.addEventListener("click", () => {
        if (answered) return;
        stateObj.confidence = c.val;
        confRow.querySelectorAll(".ns-conf-btn").forEach((x) => x.classList.remove("active"));
        cb.classList.add("active");
        feedback("tap", "tap");
      });
      confRow.appendChild(cb);
    });
    if (item && item.hint) {
      const hb = document.createElement("button");
      hb.type = "button";
      hb.className = "ns-conf-btn";
      hb.style.marginLeft = "auto";
      hb.textContent = "Hint";
      const hintBox = document.createElement("p");
      hintBox.className = "meta hide";
      hintBox.style.marginTop = "8px";
      hb.addEventListener("click", () => {
        if (answered || stateObj.hintUsed) return;
        stateObj.hintUsed = true;
        hintBox.textContent = "Hint: " + item.hint;
        hintBox.classList.remove("hide");
        hb.disabled = true;
        if (eng && item.conceptId) {
          eng.observe({ conceptId: item.conceptId, activityId: item.id, type: "hint.requested", outcome: { itemId: item.id, hintUsed: true } });
        }
        feedback("tap", "tap");
      });
      confRow.appendChild(hb);
      card.append(confRow, hintBox);
      return;
    }
    card.appendChild(confRow);
  }

  function appendContestButton(fb, eventId, eng) {
    if (!eng || !eventId) return;
    const cb = document.createElement("button");
    cb.type = "button";
    cb.className = "link-action";
    cb.style.marginTop = "6px";
    cb.style.fontSize = "0.75rem";
    cb.textContent = "Add correction note";
    cb.addEventListener("click", () => {
      openDialog({
        title: "Add review note",
        message: "If this answer did not reflect your understanding (e.g., accidental tap), record a governance note without erasing history.",
        confirmLabel: "Record Note",
        onConfirm: () => {
          eng.contestEvidence(eventId, "Learner flagged answer for review / accidental selection.");
          showToast("Review note logged", "ok");
        }
      });
    });
    fb.appendChild(document.createElement("br"));
    fb.appendChild(cb);
  }

  function renderAdaptiveItem(area, stepper) {
    const { expId, intervention, item } = activeAdaptiveSession;
    const eng = activeNs(expId);
    stepper.innerHTML = `<div class="quiz-pip current"></div>`;
    $("quizMetaTop").textContent = "Adaptive · " + formatStrategy(intervention.strategy);
    area.innerHTML = "";
    const card = document.createElement("div");
    card.className = "surface";
    card.innerHTML = `
      <div class="ns-head" style="margin-bottom:8px">
        <span class="eyebrow">NEUROSYNC · ${intervention.conceptTitle.toUpperCase()}</span>
        <span class="badge badge-live">${formatStrategy(intervention.strategy)}</span>
      </div>
      <div class="ns-variant" style="margin-bottom:12px">${intervention.explanationText}</div>
    `;
    const h = document.createElement("h2");
    h.className = "title-md";
    h.textContent = item.prompt;
    card.appendChild(h);

    const stateObj = { confidence: null, hintUsed: false };
    appendConfidenceAndHint(card, item, stateObj, eng);

    const fb = document.createElement("div");
    fb.className = "quiz-feedback hide";
    const doneRow = document.createElement("div");
    doneRow.className = "btn-row hide";
    doneRow.style.marginTop = "14px";
    const nextDecBtn = document.createElement("button");
    nextDecBtn.className = "btn btn-primary";
    nextDecBtn.textContent = "Next Step";
    nextDecBtn.addEventListener("click", () => {
      const nextDec = eng.decide();
      if (nextDec && nextDec.itemId) startAdaptiveAssessment(nextDec, expId);
      else { activeAdaptiveSession = null; navigate("lab", { expId }); }
    });
    const backLabBtn = document.createElement("button");
    backLabBtn.className = "btn btn-secondary";
    backLabBtn.textContent = "Return to Lab";
    backLabBtn.addEventListener("click", () => { activeAdaptiveSession = null; navigate("lab", { expId }); });
    doneRow.append(nextDecBtn, backLabBtn);

    function showOutcome(res) {
      answered = true;
      const verifiedTxt = res.verification ? (res.verification.improved ? " · Verified improved" : " · Follow-up needed") : "";
      fb.textContent = (res.correct ? "Verified — " : "Needs review — ") + res.explanation + verifiedTxt;
      if (res.limitation) {
        const lim = document.createElement("p");
        lim.className = "meta";
        lim.style.marginTop = "6px";
        lim.textContent = "Note: " + res.limitation;
        fb.appendChild(lim);
      }
      if (res.event) appendContestButton(fb, res.event.id, eng);
      fb.classList.remove("hide");
      doneRow.classList.remove("hide");
      if (res.correct) feedback("success", "success");
      else feedback("error", "error");
    }

    if (item.format === "mcq" || item.format === "scenario" || item.format === "reasoning" || item.format === "prediction") {
      item.options.forEach((opt, i) => {
        const b = document.createElement("button");
        b.className = "quiz-option";
        b.innerHTML = `<span class="quiz-key">${String.fromCharCode(65 + i)}</span><span>${opt}</span>`;
        b.addEventListener("click", () => {
          if (answered) return;
          const res = eng.evaluateAssessment(item.id, i, {
            confidence: stateObj.confidence,
            hintUsed: stateObj.hintUsed,
            interventionId: intervention.id,
            mode: "adaptive"
          });
          card.querySelectorAll(".quiz-option").forEach((x, j) => {
            x.disabled = true;
            const k = x.querySelector(".quiz-key");
            if (j === item.answer) { x.classList.add("correct"); k.textContent = "✓"; }
            else if (j === i && !res.correct) { x.classList.add("wrong"); k.textContent = "✕"; }
          });
          showOutcome(res);
        });
        card.appendChild(b);
      });
    } else if (item.format === "interactive-3d-id") {
      const note = document.createElement("p");
      note.className = "meta";
      note.style.marginTop = "10px";
      note.textContent = "Select the matching 3D component identifier:";
      card.appendChild(note);
      const chips = document.createElement("div");
      chips.className = "btn-row";
      chips.style.marginTop = "8px";
      const choices = EXP_3D_CHOICES[expId] || EXP_3D_CHOICES.heart;
      choices.forEach((mesh) => {
        const b = document.createElement("button");
        b.className = "btn btn-secondary btn-sm";
        b.textContent = mesh.replace(/^(bh-|chem-)/, "").replace(/-/g, " ");
        b.addEventListener("click", () => {
          if (answered) return;
          const res = eng.evaluateAssessment(item.id, mesh, {
            confidence: stateObj.confidence,
            hintUsed: stateObj.hintUsed,
            interventionId: intervention.id,
            mode: "interactive-3d-id"
          });
          chips.querySelectorAll("button").forEach((x) => { x.disabled = true; });
          b.className = "btn btn-sm " + (res.correct ? "btn-primary" : "btn-danger");
          showOutcome(res);
        });
        chips.appendChild(b);
      });
      card.appendChild(chips);
    } else if (item.format === "written-reasoning") {
      const ta = document.createElement("textarea");
      ta.className = "ns-textarea";
      ta.placeholder = "Type your brief explanation here…";
      ta.setAttribute("aria-label", "Written reasoning response");
      const sub = document.createElement("button");
      sub.className = "btn btn-primary btn-block";
      sub.style.marginTop = "10px";
      sub.textContent = "Evaluate Explanation";
      sub.addEventListener("click", () => {
        if (answered) return;
        const val = ta.value.trim();
        if (val.length < 5) { showToast("Write a short explanation first"); return; }
        ta.disabled = true;
        sub.disabled = true;
        const res = eng.evaluateAssessment(item.id, val, {
          confidence: stateObj.confidence,
          hintUsed: stateObj.hintUsed,
          interventionId: intervention.id,
          mode: "written-reasoning"
        });
        showOutcome(res);
      });
      card.append(ta, sub);
    }

    card.append(fb, doneRow);
    area.appendChild(card);
  }

  function buildQuizItems(expId) {
    const eng = activeNs(expId);
    if (eng && eng.knowledge && Array.isArray(eng.knowledge.defaultQuizIds)) {
      const items = eng.knowledge.defaultQuizIds.map((id) => eng.knowledge.getItem(id)).filter(Boolean);
      if (items.length > 0) return items;
    }
    return heartFallbackQuestions.map((q, idx) => ({
      id: "fallback-" + idx,
      prompt: q[0],
      options: q[1],
      answer: q[2],
      explanation: q[3],
      conceptId: null
    }));
  }

  function renderQuiz() {
    const area = $("quizArea");
    const stepper = $("quizStepper");
    const expTabs = $("quizExpTabs");
    const meta = activeExpMeta();
    const eng = activeNs(activeExpId);

    if ($("quizEyebrow")) $("quizEyebrow").textContent = meta.subject.toUpperCase() + " · ASSESSMENT";
    if ($("quizTitle")) $("quizTitle").textContent = meta.title + " Check";

    if (expTabs) {
      expTabs.classList.toggle("hide", !!activeAdaptiveSession);
      expTabs.innerHTML = "";
      experiences.filter((e) => e.status === "live").forEach((exp) => {
        const b = document.createElement("button");
        b.className = "chip" + (activeExpId === exp.id ? " active" : "");
        b.textContent = exp.subject;
        b.addEventListener("click", () => {
          selectExperience(exp.id);
          feedback("select", "select");
          renderQuiz();
        });
        expTabs.appendChild(b);
      });
    }

    if (activeAdaptiveSession && eng) {
      renderAdaptiveItem(area, stepper);
      return;
    }

    const qList = buildQuizItems(activeExpId);
    stepper.innerHTML = "";
    qList.forEach((_, i) => {
      const pip = document.createElement("div");
      const r = quizResults[i];
      pip.className = "quiz-pip" + (i === quizIndex && quizIndex < qList.length ? " current" : r === true ? " correct" : r === false ? " wrong" : "");
      stepper.appendChild(pip);
    });

    if (quizIndex >= qList.length) {
      const pct = Math.round((quizScore / qList.length) * 100);
      localStorage.setItem("vxScore", String(pct));
      const prevBest = bestScoreMap[activeExpId];
      if (typeof prevBest !== "number" || pct > prevBest) {
        bestScoreMap[activeExpId] = pct;
        writeJson("vxBestScoreMap", bestScoreMap);
        if (activeExpId === "heart") localStorage.setItem("vxBestScore", String(pct));
      }
      const attempts = Number(localStorage.getItem("vxQuizAttempts") || 0) + 1;
      localStorage.setItem("vxQuizAttempts", String(attempts));
      $("quizMetaTop").textContent = "Complete";

      const nextDec = eng ? eng.decide() : null;
      const band = pct >= 84 ? "Strong diagnostic result" : pct >= 50 ? "Developing foundation" : "Needs targeted review";
      area.innerHTML = "";
      const card = document.createElement("div");
      card.className = "surface";
      card.style.textAlign = "center";
      card.innerHTML = `
        <div class="eyebrow">RESULT · ${band.toUpperCase()}</div>
        <div style="font-size:2.8rem;font-weight:750;letter-spacing:-0.03em;margin:10px 0 4px;font-variant-numeric:tabular-nums">${pct}%</div>
        <p class="body-copy">${quizScore} of ${qList.length} answers correct. Recorded as NeuroSync competency evidence.</p>
        ${nextDec ? `<div class="ns-variant" style="text-align:left;margin-top:14px"><strong>Next recommended step:</strong> ${nextDec.reason}</div>` : ""}
      `;
      const row = document.createElement("div");
      row.className = "btn-row";
      row.style.marginTop = "20px";
      if (nextDec && nextDec.itemId) {
        const adaptBtn = document.createElement("button");
        adaptBtn.className = "btn btn-primary";
        adaptBtn.textContent = "Follow Adaptive Step";
        adaptBtn.addEventListener("click", () => startAdaptiveAssessment(nextDec, activeExpId));
        row.appendChild(adaptBtn);
      }
      const retry = document.createElement("button");
      retry.className = "btn btn-secondary";
      retry.textContent = "Retake Check";
      retry.addEventListener("click", () => { resetQuizState(); feedback("tap", "tap"); renderQuiz(); });
      row.appendChild(retry);
      card.appendChild(row);
      area.appendChild(card);

      if (pct >= 84) feedback("lessonDone", "complete");
      else feedback("success", "success");
      return;
    }

    const q = qList[quizIndex];
    $("quizMetaTop").textContent = "Question " + (quizIndex + 1) + " / " + qList.length;
    area.innerHTML = "";
    const card = document.createElement("div");
    card.className = "surface";
    const h = document.createElement("h2");
    h.className = "title-md";
    h.textContent = q.prompt;
    card.appendChild(h);

    const stateObj = { confidence: null, hintUsed: false };
    appendConfidenceAndHint(card, q, stateObj, eng);

    const fb = document.createElement("div");
    fb.className = "quiz-feedback hide";

    const next = document.createElement("button");
    next.className = "btn btn-primary btn-block hide";
    next.style.marginTop = "14px";
    next.textContent = quizIndex === qList.length - 1 ? "See Results" : "Next Question";
    next.addEventListener("click", () => {
      quizIndex++;
      answered = false;
      feedback("nav", "tap");
      renderQuiz();
    });

    q.options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.className = "quiz-option";
      b.innerHTML = `<span class="quiz-key">${String.fromCharCode(65 + i)}</span><span>${opt}</span>`;
      b.addEventListener("click", () => {
        if (answered) return;
        answered = true;
        let ok = i === q.answer;
        let eventId = null;
        if (eng && q.conceptId) {
          const res = eng.evaluateAssessment(q.id, i, {
            confidence: stateObj.confidence,
            hintUsed: stateObj.hintUsed,
            mode: "diagnostic-quiz"
          });
          ok = res.correct;
          eventId = res.event ? res.event.id : null;
        }
        quizResults[quizIndex] = ok;
        if (ok) { quizScore++; feedback("success", "success"); }
        else { feedback("error", "error"); }

        card.querySelectorAll(".quiz-option").forEach((x, j) => {
          x.disabled = true;
          const k = x.querySelector(".quiz-key");
          if (j === q.answer) { x.classList.add("correct"); k.textContent = "✓"; }
          else if (j === i && !ok) { x.classList.add("wrong"); k.textContent = "✕"; }
        });
        fb.textContent = (ok ? "Correct — " : "Not quite — ") + q.explanation;
        if (eventId) appendContestButton(fb, eventId, eng);
        fb.classList.remove("hide");
        next.classList.remove("hide");
      });
      card.appendChild(b);
    });

    card.append(fb, next);
    area.appendChild(card);
  }

  /* ---------------------- Content Updates ---------------------- */
  async function checkContentUpdates() {
    const labLabel = $("labUpdateLabel");
    const setNote = $("settingsUpdateNote");
    if (labLabel) labLabel.textContent = "Checking…";
    if (setNote) setNote.textContent = "Checking repository…";
    try {
      const root = "https://raw.githubusercontent.com/ShreeyashKedari/VexedusBlackHole/main/updates/";
      const mr = await fetch(root + "manifest.json?" + Date.now(), { cache: "no-store" });
      if (!mr.ok) throw new Error("Manifest unavailable");
      const m = await mr.json();
      const current = localStorage.getItem("vxContentVersion") || "0";
      if (String(m.version) === current) {
        if (labLabel) labLabel.textContent = "Up to date";
        if (setNote) setNote.textContent = "Content v" + m.version + " is current";
        showToast("Lessons are up to date", "ok");
        feedback("confirm", "tap");
        return;
      }
      const lr = await fetch(root + m.lessons, { cache: "no-store" });
      if (!lr.ok) throw new Error("Lesson package unavailable");
      const data = await lr.json();
      if (!Array.isArray(data) || data.length !== 6 || data.some((x) => !x.title || !x.text || !x.voice)) {
        throw new Error("Invalid lesson package");
      }
      writeJson("vxRemoteLessons", data);
      localStorage.setItem("vxContentVersion", String(m.version));
      if (experienceDefs.heart && Array.isArray(experienceDefs.heart.stages)) {
        data.forEach((d, idx) => {
          if (experienceDefs.heart.stages[idx]) {
            experienceDefs.heart.stages[idx].title = d.title;
            experienceDefs.heart.stages[idx].text = d.text;
            experienceDefs.heart.stages[idx].voice = d.voice;
            if (d.key) experienceDefs.heart.stages[idx].key = d.key;
          }
        });
      }
      if (currentView === "lab") renderLesson();
      if (labLabel) labLabel.textContent = "Updated";
      if (setNote) setNote.textContent = "Updated to content v" + m.version;
      showToast("Lesson package updated", "ok");
      feedback("success", "success");
    } catch (_e) {
      if (labLabel) labLabel.textContent = "Retry Update";
      if (setNote) setNote.textContent = "Offline — using bundled lessons";
      showToast("Update check failed (offline)", "error");
      feedback("error", "error");
    }
  }
  window.checkContentUpdates = checkContentUpdates;

  /* ---------------------- Voice Narration & Subtitle Engine ---------------------- */
  function updateNarrationPreview(text) {
    const prev = $("narrationSentencePreview");
    if (!prev) return;
    if (text) {
      prev.textContent = text;
      prev.classList.remove("hide");
    } else {
      prev.classList.add("hide");
    }
  }

  narration = window.VexedusNarration ? window.VexedusNarration.createManager({
    getBridge: bridge,
    getAudio: () => sound,
    onState(st) {
      const playing = st.status === "playing";
      const paused = st.status === "paused";
      const lbl = $("speakLabel");
      const btn = $("speakBtn");
      const use = btn ? btn.querySelector("use") : null;
      if (lbl) lbl.textContent = playing ? "Pause" : paused ? "Resume" : "Narrate";
      if (use) use.setAttribute("href", playing ? "#i-pause" : "#i-play");
      if ($("narrationStatus")) $("narrationStatus").textContent = st.message || (playing ? "Narrating…" : "Audio guide ready");
      updateNarrationPreview((playing || paused) && st.currentSentence
        ? ("Sentence " + (st.sentenceIndex + 1) + "/" + st.totalSentences + ": " + st.currentSentence)
        : "");
    },
    onCaption(cap) {
      const vrEl = $("vrCaption");
      const liveEl = $("labLiveCaption");
      if (vrMode && vrEl) {
        if (cap.active && cap.text) { vrEl.textContent = cap.text; vrEl.classList.add("show"); }
        else vrEl.classList.remove("show");
      }
      if (!vrMode && liveEl) {
        if (cap.active && cap.text) { liveEl.textContent = cap.text; liveEl.classList.remove("hide"); }
        else liveEl.classList.add("hide");
      }
    }
  }) : null;

  function speakText(text) {
    if (!narration) return;
    narration.setSpeed(prefs.voiceRate);
    narration.setVolume(prefs.voiceVolume);
    if (prefs.voiceName) narration.setVoice(prefs.voiceName);
    narration.play(text);
  }

  function stopVoice() {
    if (narration) narration.stop();
  }

  window.onSpeechStart = () => {
    if ($("narrationStatus")) $("narrationStatus").textContent = "Native voice speaking";
  };
  window.onSpeechError = (msg) => {
    if ($("narrationStatus")) $("narrationStatus").textContent = msg || "Narration error";
  };
  window.onSpeechRange = (start, end) => {
    if (narration) narration.handleNativeRange(start, end);
  };
  window.onSpeechDone = (interrupted) => {
    if (narration) narration.handleNativeDone(!!interrupted);
  };
  window.onDeviceStateChange = refreshDeviceState;

  function populateVoiceSelect() {
    const sel = $("selVoice");
    if (!sel || !narration) return;
    const voices = narration.getAvailableVoices();
    const cur = prefs.voiceName || "";
    sel.innerHTML = '<option value="">System default voice</option>';
    voices.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.name;
      opt.textContent = v.name + (v.locale ? " (" + v.locale + ")" : "");
      sel.appendChild(opt);
    });
    sel.value = cur;
  }
  if (typeof window !== "undefined" && window.speechSynthesis && "onvoiceschanged" in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = populateVoiceSelect;
  }

  /* ---------------------- Settings Wiring ---------------------- */
  function bindSegMini(id, getter, setter) {
    const el = $(id);
    if (!el) return;
    el.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        setter(b.dataset.val);
        savePrefs();
        feedback("select", "select");
      });
    });
  }

  function syncSettingsUI() {
    const syncSeg = (sel, activeVal) => {
      document.querySelectorAll(sel).forEach((b) => {
        const on = b.dataset.val === activeVal;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    };
    syncSeg("#setThemeCtrl button", prefs.theme);
    syncSeg("#setScaleCtrl button", prefs.textScale);
    syncSeg("#setBackdropCtrl button", prefs.labBackdrop);
    syncSeg("#setVrCapCtrl button", prefs.vrCaptionSize);
    syncSeg("#setQualityCtrl button", prefs.qualityTier || "auto");

    $("swContrast").setAttribute("aria-checked", String(prefs.highContrast));
    $("swSfx").setAttribute("aria-checked", String(prefs.sfxEnabled));
    if ($("swAmbience")) $("swAmbience").setAttribute("aria-checked", String(prefs.ambienceEnabled));
    if ($("swMusic")) $("swMusic").setAttribute("aria-checked", String(prefs.musicEnabled));
    $("swHaptics").setAttribute("aria-checked", String(prefs.hapticsEnabled));
    $("swMotion").setAttribute("aria-checked", String(prefs.reducedMotion));
    $("swVrNarrate").setAttribute("aria-checked", String(prefs.vrAutoNarrate));
    $("swDefaultBeat").setAttribute("aria-checked", String(prefs.defaultBeat));

    if ($("rngMasterVol")) {
      $("rngMasterVol").value = String(Math.round(prefs.masterVolume * 100));
      $("valMasterVol").textContent = Math.round(prefs.masterVolume * 100) + "%";
    }
    $("rngSfxVol").value = String(Math.round(prefs.sfxVolume * 100));
    $("valSfxVol").textContent = Math.round(prefs.sfxVolume * 100) + "%";
    if ($("rngAmbienceVol")) {
      $("rngAmbienceVol").value = String(Math.round(prefs.ambienceVolume * 100));
      $("valAmbienceVol").textContent = Math.round(prefs.ambienceVolume * 100) + "%";
    }
    if ($("rngMusicVol")) {
      $("rngMusicVol").value = String(Math.round(prefs.musicVolume * 100));
      $("valMusicVol").textContent = Math.round(prefs.musicVolume * 100) + "%";
    }
    $("rngVoiceRate").value = String(Math.round(prefs.voiceRate * 100));
    $("valVoiceRate").textContent = prefs.voiceRate.toFixed(2) + "×";
    $("rngVoiceVol").value = String(Math.round(prefs.voiceVolume * 100));
    $("valVoiceVol").textContent = Math.round(prefs.voiceVolume * 100) + "%";
    if ($("selVoice")) $("selVoice").value = prefs.voiceName || "";
  }

  function updateDeviceNotes() {
    $("aboutVersion").textContent = "VEXEDUS v" + deviceState.versionName + " (build " + deviceState.versionCode + ")";
    const sensorTxt = deviceState.hasRotationSensor ? "Rotation sensor ready" : "No hardware rotation sensor detected";
    const ttsTxt = deviceState.ttsReady ? "Speech engine ready" : "Speech engine pending/unavailable";
    const vibTxt = deviceState.hasVibrator ? (deviceState.systemHaptics ? "Haptics supported" : "Disabled in Android settings") : "No vibrator reported";
    $("aboutCapabilities").textContent = sensorTxt + " · " + ttsTxt + " · " + vibTxt + (deviceState.sdkInt ? " · API " + deviceState.sdkInt : "");
    $("hapticDeviceNote").textContent = !deviceState.systemHaptics ? "Turned off in Android system settings" : deviceState.hasVibrator ? "Tactile confirmation on key actions" : "Not supported on this device/browser";
    $("motionDeviceNote").textContent = deviceState.reducedMotion ? "OS reduced-motion preference active" : "Simplifies transitions across the app";
    $("sfxStatusNote").textContent = deviceState.ringerNormal === false ? "Device ringer muted/vibrate — audio silenced" : "Subtle harmonic cues; ducks during voice";
    if ($("qualityDeviceNote")) {
      const resolved = resolveQualityTier();
      $("qualityDeviceNote").textContent = "Active preset: " + resolved + (deviceState.lowRamDevice ? " (low-RAM device detected)" : "");
    }
    if ($("narrationMeta")) {
      $("narrationMeta").textContent = (deviceState.ttsReady ? "Android TTS · " : "Web/Caption engine · ") + prefs.voiceRate.toFixed(2) + "×";
    }
  }

  bindSegMini("setThemeCtrl", () => prefs.theme, (v) => { prefs.theme = v; showToast(v === "light" ? "Atlas Light theme" : "Obsidian Dark theme"); });
  bindSegMini("setScaleCtrl", () => prefs.textScale, (v) => { prefs.textScale = v; });
  bindSegMini("setBackdropCtrl", () => prefs.labBackdrop, (v) => { prefs.labBackdrop = v; });
  bindSegMini("setVrCapCtrl", () => prefs.vrCaptionSize, (v) => { prefs.vrCaptionSize = v; });
  bindSegMini("setQualityCtrl", () => prefs.qualityTier, (v) => { prefs.qualityTier = v; showToast("Quality tier: " + resolveQualityTier()); });

  function bindSwitch(id, key, onToggle) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("click", () => {
      prefs[key] = !prefs[key];
      savePrefs();
      feedback(prefs[key] ? "toggleOn" : "toggleOff", "toggle");
      if (onToggle) onToggle(prefs[key]);
    });
  }
  bindSwitch("swContrast", "highContrast");
  bindSwitch("swSfx", "sfxEnabled");
  bindSwitch("swAmbience", "ambienceEnabled");
  bindSwitch("swMusic", "musicEnabled");
  bindSwitch("swHaptics", "hapticsEnabled");
  bindSwitch("swMotion", "reducedMotion");
  bindSwitch("swVrNarrate", "vrAutoNarrate");
  bindSwitch("swDefaultBeat", "defaultBeat", (v) => {
    const ctx = runtime ? runtime.getActiveContext() : null;
    if (ctx && typeof ctx.setBeatEnabled === "function") ctx.setBeatEnabled(v);
    syncToolButtons();
  });

  if ($("rngMasterVol")) {
    $("rngMasterVol").addEventListener("input", (e) => {
      prefs.masterVolume = Number(e.target.value) / 100;
      $("valMasterVol").textContent = e.target.value + "%";
      sound.setMasterVolume(prefs.masterVolume);
    });
    $("rngMasterVol").addEventListener("change", () => { savePrefs(); feedback("confirm", "tap"); });
  }

  $("rngSfxVol").addEventListener("input", (e) => {
    prefs.sfxVolume = Number(e.target.value) / 100;
    $("valSfxVol").textContent = e.target.value + "%";
    sound.setBusVolume("sfx", prefs.sfxEnabled ? prefs.sfxVolume : 0);
  });
  $("rngSfxVol").addEventListener("change", () => { savePrefs(); if (prefs.sfxEnabled) sound.play("confirm"); });

  if ($("rngAmbienceVol")) {
    $("rngAmbienceVol").addEventListener("input", (e) => {
      prefs.ambienceVolume = Number(e.target.value) / 100;
      $("valAmbienceVol").textContent = e.target.value + "%";
      sound.setBusVolume("ambience", prefs.ambienceEnabled ? prefs.ambienceVolume : 0);
    });
    $("rngAmbienceVol").addEventListener("change", () => { savePrefs(); feedback("tap", "tap"); });
  }

  if ($("rngMusicVol")) {
    $("rngMusicVol").addEventListener("input", (e) => {
      prefs.musicVolume = Number(e.target.value) / 100;
      $("valMusicVol").textContent = e.target.value + "%";
      sound.setBusVolume("music", prefs.musicEnabled ? prefs.musicVolume : 0);
    });
    $("rngMusicVol").addEventListener("change", () => { savePrefs(); feedback("tap", "tap"); });
  }

  if ($("selVoice")) {
    $("selVoice").addEventListener("change", (e) => {
      prefs.voiceName = e.target.value || "";
      savePrefs();
      feedback("select", "select");
    });
  }

  $("rngVoiceRate").addEventListener("input", (e) => {
    prefs.voiceRate = Number(e.target.value) / 100;
    $("valVoiceRate").textContent = prefs.voiceRate.toFixed(2) + "×";
  });
  $("rngVoiceRate").addEventListener("change", () => { savePrefs(); updateDeviceNotes(); feedback("tap", "tap"); });

  $("rngVoiceVol").addEventListener("input", (e) => {
    prefs.voiceVolume = Number(e.target.value) / 100;
    $("valVoiceVol").textContent = e.target.value + "%";
  });
  $("rngVoiceVol").addEventListener("change", () => { savePrefs(); feedback("tap", "tap"); });

  $("testSfxBtn").addEventListener("click", () => {
    sound.unlock();
    if (!prefs.sfxEnabled) showToast("Enable Sound Effects first");
    else sound.play("lessonDone");
  });
  $("testVoiceBtn").addEventListener("click", () => {
    speakText("Welcome to Vexedus. Narration is tuned to your preferred speed.");
  });
  $("testHapticBtn").addEventListener("click", () => {
    if (!prefs.hapticsEnabled) showToast("Enable Haptic Feedback first");
    else { haptic("confirm"); showToast("Haptic pulse sent"); }
  });

  $("quickThemeBtn").addEventListener("click", () => {
    prefs.theme = prefs.theme === "dark" ? "light" : "dark";
    savePrefs();
    feedback("toggleOn", "toggle");
  });
  $("replayOnboardingBtn").addEventListener("click", () => { feedback("open", "tap"); openOnboarding(); });
  $("settingsUpdateBtn").addEventListener("click", () => { feedback("tap", "tap"); checkContentUpdates(); });
  $("settingsResetBtn").addEventListener("click", confirmResetProgress);
  $("progressResetBtn").addEventListener("click", confirmResetProgress);
  if ($("settingsExportBtn")) $("settingsExportBtn").addEventListener("click", openExportSheet);
  if ($("progressExportBtn")) $("progressExportBtn").addEventListener("click", openExportSheet);

  /* ---------------------- Global Navigation Bindings ---------------------- */
  document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.nav)));
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.go, b.dataset.go === "quiz" ? { fresh: true } : undefined)));
  document.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => goBack()));

  $("homeResumeBtn").addEventListener("click", () => navigate("lab"));
  $("homeVrBtn").addEventListener("click", () => navigate("lab", { enterVr: true }));
  $("homeStudyBtn").addEventListener("click", () => navigate("lab", { studyOnly: true }));
  $("detailStartLab").addEventListener("click", () => navigate("lab"));
  $("detailStartStudy").addEventListener("click", () => navigate("lab", { studyOnly: true }));
  $("detailStartVr").addEventListener("click", () => navigate("lab", { enterVr: true }));
  if ($("detailStartQuiz")) $("detailStartQuiz").addEventListener("click", () => navigate("quiz", { fresh: true }));
  if ($("progressTakeQuizBtn")) $("progressTakeQuizBtn").addEventListener("click", () => navigate("quiz", { fresh: true, expId: progressExpId || activeExpId }));

  /* ---------------------- Lab Mode & Tabs ---------------------- */
  function setLabMode(mode, silent) {
    labStudyOnly = mode === "study";
    document.body.classList.toggle("study-only", labStudyOnly);
    $("mode3dBtn").classList.toggle("active", !labStudyOnly);
    $("mode3dBtn").setAttribute("aria-selected", String(!labStudyOnly));
    $("modeStudyBtn").classList.toggle("active", labStudyOnly);
    $("modeStudyBtn").setAttribute("aria-selected", String(labStudyOnly));
    if (!labStudyOnly) {
      setupLab();
      if (runtime) runtime.resize();
    } else {
      sound.stopSceneAudio();
    }
    if (!silent) feedback("select", "select");
  }
  $("mode3dBtn").addEventListener("click", () => setLabMode("3d"));
  $("modeStudyBtn").addEventListener("click", () => setLabMode("study"));

  document.querySelectorAll("[data-labtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.labtab;
      document.querySelectorAll("[data-labtab]").forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", String(b === btn));
      });
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + target));
      feedback("select", "select");
    });
  });

  $("labInfoBtn").addEventListener("click", () => {
    const meta = activeExpMeta();
    const def = activeExpDef();
    openSheet({
      eyebrow: "MODEL & SCIENTIFIC SCOPE",
      title: meta.title,
      body: (def && def.scientificDisclosure ? def.scientificDisclosure.summary : meta.desc)
    });
  });

  /* ==========================================================================
     VEXEDUS v1.5 UNIVERSAL 3D LAB, EXPERIMENT RUNNER & STEREOSCOPIC VR
     ========================================================================== */
  let heartBeatEnabled = !!prefs.defaultBeat;
  let bhGridVisible = true;
  let chemReactionActive = false;
  let isolatedEntityId = null;

  function showInspectedEntity(hit) {
    const banner = $("labInspectBanner");
    if (!banner || !hit || !hit.meta) return;
    $("inspectTitle").textContent = hit.meta.title || hit.entityId;
    $("inspectSummary").textContent = hit.meta.summary || "Selected interactive 3D component.";
    banner.dataset.entityId = hit.entityId;
    isolatedEntityId = null;
    if ($("inspectIsolateBtn")) $("inspectIsolateBtn").textContent = "Isolate";
    banner.classList.remove("hide");
    haptic("select");
  }

  function clearInspectedEntity() {
    const banner = $("labInspectBanner");
    if (banner) banner.classList.add("hide");
    if (isolatedEntityId && runtime) {
      runtime.isolateEntity(null);
      isolatedEntityId = null;
    }
    if ($("inspectIsolateBtn")) $("inspectIsolateBtn").textContent = "Isolate";
  }

  if ($("inspectFocusBtn")) {
    $("inspectFocusBtn").addEventListener("click", () => {
      const id = $("labInspectBanner").dataset.entityId;
      if (id && runtime) runtime.focusOnEntity(id);
      feedback("select", "select");
    });
  }
  if ($("inspectIsolateBtn")) {
    $("inspectIsolateBtn").addEventListener("click", () => {
      const id = $("labInspectBanner").dataset.entityId;
      if (!id || !runtime) return;
      if (isolatedEntityId === id) {
        isolatedEntityId = null;
        runtime.isolateEntity(null);
        $("inspectIsolateBtn").textContent = "Isolate";
      } else {
        isolatedEntityId = id;
        runtime.isolateEntity(id);
        $("inspectIsolateBtn").textContent = "Show All";
      }
      feedback("toggleOn", "toggle");
    });
  }
  if ($("inspectCloseBtn")) {
    $("inspectCloseBtn").addEventListener("click", () => {
      clearInspectedEntity();
      if (runtime) runtime.timeline.goToStage(getStageIndex(activeExpId));
      feedback("tap", "tap");
    });
  }

  function handleRuntimeStatus(st) {
    const ov = $("viewerOverlay");
    if (!ov) return;
    if (st && st.loading) {
      ov.classList.remove("hidden");
      $("viewerSpinner").classList.remove("hide");
      $("viewerOverlayTitle").textContent = st.title || "Loading 3D scene…";
      $("viewerOverlaySub").textContent = st.sub || "Preparing local assets.";
      $("viewerRetryBtn").classList.add("hide");
    } else if (st && st.error) {
      ov.classList.remove("hidden");
      $("viewerSpinner").classList.add("hide");
      $("viewerOverlayTitle").textContent = "Unable to initialize 3D view";
      $("viewerOverlaySub").textContent = st.error + " Use Reading Study mode anytime.";
      $("viewerRetryBtn").classList.remove("hide");
    } else {
      ov.classList.add("hidden");
    }
  }
  $("viewerRetryBtn").addEventListener("click", () => setupLab(true));

  function syncToolButtons() {
    const toggle = (id, on) => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle("active", !!on);
      el.setAttribute("aria-pressed", String(!!on));
    };
    const isHeart = activeExpId === "heart";
    const isBh = activeExpId === "blackhole";
    const ctx = runtime ? runtime.getActiveContext() : null;

    toggle("cutawayBtn", runtime ? runtime.isCutaway() : false);
    toggle("labelsBtn", runtime ? runtime.isShowLabels() : true);
    toggle("autoBtn", runtime ? runtime.isAutoRotate() : false);

    if (isHeart) {
      if ($("flowBtnText")) $("flowBtnText").textContent = "Flow";
      toggle("flowBtn", ctx && typeof ctx.isFlowVisible === "function" ? ctx.isFlowVisible() : false);
      if ($("beatBtnText")) $("beatBtnText").textContent = "Beat";
      toggle("beatBtn", heartBeatEnabled);
    } else if (isBh) {
      if ($("flowBtnText")) $("flowBtnText").textContent = "Grid";
      toggle("flowBtn", ctx && typeof ctx.isGridVisible === "function" ? ctx.isGridVisible() : bhGridVisible);
      if ($("beatBtnText")) $("beatBtnText").textContent = pausedTimeline ? "Paused" : "Animate";
      toggle("beatBtn", !pausedTimeline);
    } else {
      if ($("flowBtnText")) $("flowBtnText").textContent = "Chamber";
      toggle("flowBtn", chemReactionActive);
      if ($("beatBtnText")) $("beatBtnText").textContent = pausedTimeline ? "Paused" : "Animate";
      toggle("beatBtn", !pausedTimeline);
    }

    if ($("speedBtnText")) $("speedBtnText").textContent = TIMELINE_SPEEDS[timelineSpeedIdx].toFixed(1) + "×";

    const isLight = prefs.labBackdrop === "light";
    if ($("backdropBtn")) $("backdropBtn").disabled = isBh;
    toggle("backdropBtn", !isLight || isBh);
    if ($("backdropBtnText")) $("backdropBtnText").textContent = isBh ? "Space" : (isLight ? "Clinical" : "Slate");
  }

  function renderLegend() {
    const bar = $("labLegendBar");
    const def = activeExpDef();
    if (!bar || !def || !Array.isArray(def.legend)) return;
    bar.innerHTML = def.legend.map((it) => `<span><i class="dot" style="background:${it.color}"></i>${it.label}</span>`).join("");
  }

  function renderNeuroSyncLabCard() {
    const card = $("nsLabCard");
    const eng = activeNs(activeExpId);
    if (!card || !eng) { if (card) card.classList.add("hide"); return; }
    card.classList.remove("hide");
    const stageIdx = getStageIndex(activeExpId);
    const focusCid = primaryConceptForLesson(stageIdx, activeExpId);
    const dec = eng.decide({ focusConceptId: focusCid });
    const stratEl = $("nsLabStrategy");
    stratEl.textContent = formatStrategy(dec.strategy);
    stratEl.className = "badge " + (dec.action === "address-misconception" ? "badge-warn" : dec.action === "spaced-revision" ? "badge-brass" : "badge-live");
    $("nsLabTitle").textContent = dec.conceptTitle + " · " + dec.action.replace(/-/g, " ");
    $("nsLabReason").textContent = dec.reason;

    const variantEl = $("nsLabVariant");
    const authored = eng.knowledge.getInstruction(dec.conceptId, dec.strategy);
    if (authored && authored.text && dec.action !== "diagnostic-check") {
      variantEl.textContent = authored.text;
      variantEl.classList.remove("hide");
    } else {
      variantEl.classList.add("hide");
    }

    const actBtn = $("nsLabActionBtn");
    actBtn.textContent = dec.action === "identify-3d" ? "Start 3D Identification" : dec.action === "spaced-revision" ? "Start Revision Check" : dec.action === "address-misconception" ? "Fix Misconception" : dec.action === "verify-reasoning" ? "Verify Reasoning" : "Start Adaptive Check";
    actBtn.onclick = () => startAdaptiveAssessment(dec, activeExpId);

    const demoBtn = $("nsLabDemoBtn");
    const def = eng.knowledge.getConcept(dec.conceptId);
    if (def && def.meshes && def.meshes.length > 0) {
      demoBtn.classList.remove("hide");
      demoBtn.onclick = () => {
        if (labStudyOnly) setLabMode("3d", true);
        if (runtime) {
          const cut = dec.conceptId === "heart.chambers" || dec.conceptId === "heart.valves" || dec.conceptId === "heart.cardiac-cycle";
          runtime.setSelectedEntities(def.meshes, cut, def.meshes.slice(0, 5));
        }
        syncToolButtons();
        showToast("Focused: " + def.title);
        feedback("select", "select");
      };
    } else {
      demoBtn.classList.add("hide");
    }
  }

  function renderLesson() {
    const stages = getStagesFor(activeExpId);
    if (!stages.length) return;
    const stageIdx = getStageIndex(activeExpId);
    const l = stages[stageIdx];
    const seen = getSeenSet(activeExpId);
    const prevCount = seen.size;
    seen.add(stageIdx);
    saveSeenSet(activeExpId, seen);

    const eng = activeNs(activeExpId);
    if (eng) {
      const cid = primaryConceptForLesson(stageIdx, activeExpId);
      if (cid) {
        eng.observe({
          conceptId: cid,
          activityId: activeExpId + "-stage-" + stageIdx,
          type: "lesson.opened",
          outcome: { lessonIndex: stageIdx }
        });
      }
    }

    $("labLessonMeta").textContent = activeExpMeta().subject.toUpperCase() + " · STAGE " + (stageIdx + 1) + " OF " + stages.length;
    $("labLessonHeader").textContent = l.title;
    $("lessonCount").textContent = "STAGE " + (stageIdx + 1) + " OF " + stages.length;
    $("lessonTitle").textContent = l.title;
    $("lessonText").textContent = l.text;
    $("lessonKey").textContent = l.key;
    $("prevLessonBtn").disabled = stageIdx === 0;
    $("nextLessonBtn").innerHTML = stageIdx === stages.length - 1
      ? 'Knowledge Check <svg class="ic ic-sm"><use href="#i-arrow-r"/></svg>'
      : 'Next Stage <svg class="ic ic-sm"><use href="#i-next"/></svg>';

    if ($("labUpdateBtn")) $("labUpdateBtn").classList.toggle("hide", activeExpId !== "heart");

    if (prevCount < stages.length && seen.size === stages.length) {
      showToast("All " + stages.length + " stages explored", "ok");
      feedback("lessonDone", "complete");
    }

    const expDef = activeExpDef();
    if ($("labAttribution") && expDef && expDef.scientificDisclosure) {
      $("labAttribution").textContent = expDef.scientificDisclosure.summary;
    }
    renderLegend();

    if (narration) narration.load(l.voice, 0);

    if (runtime && runtime.getActiveExperience() && runtime.getActiveExperience().id === activeExpId) {
      runtime.timeline.goToStage(stageIdx);
      const ctx = runtime.getActiveContext();
      if (activeExpId === "chemistry" && ctx) chemReactionActive = (l.mode === "reaction");
      if (activeExpId === "blackhole" && ctx && typeof ctx.isGridVisible === "function") bhGridVisible = ctx.isGridVisible();
      syncToolButtons();
    }
    renderExperimentPanel();
    renderNeuroSyncLabCard();
  }

  function renderStructures() {
    const box = $("structureTabs");
    const def = activeExpDef();
    const list = (def && Array.isArray(def.structures)) ? def.structures : [];
    box.innerHTML = "";
    if (!list.length) return;

    list.forEach((s, i) => {
      const b = document.createElement("button");
      b.textContent = s.name;
      b.className = "chip" + ((activeStructureIdx === i || (activeStructureIdx === -1 && i === 0)) ? " active" : "");
      b.addEventListener("click", () => {
        activeStructureIdx = i;
        activeRouteIdx = -1;
        clearInspectedEntity();
        box.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        $("structureTitle").textContent = s.name;
        $("structureText").textContent = s.desc;
        $("structurePartsMeta").textContent = "Components: " + s.parts.join(", ");

        const stageIdx = getStageIndex(activeExpId);
        const curStage = getStagesFor(activeExpId)[stageIdx];
        if (runtime) {
          runtime.setAutoRotate(false);
          runtime.setSelectedEntities(
            i === 0 ? [] : s.parts,
            !!s.cut,
            i === 0 ? (curStage ? curStage.labels : s.parts) : s.parts,
            { pos: [0, 0.14, s.dist || 4.2], target: [0, 0, 0], rotY: s.rot ? s.rot[0] : 0, rotX: s.rot ? s.rot[1] : 0 }
          );
          if (activeExpId === "heart") {
            const ctx = runtime.getActiveContext();
            if (ctx && typeof ctx.setThoraxVisible === "function") ctx.setThoraxVisible(false);
          }
          if (activeExpId === "chemistry") {
            const ctx = runtime.getActiveContext();
            if (ctx && typeof ctx.setReactionMode === "function") {
              chemReactionActive = false;
              ctx.setReactionMode(false);
            }
          }
        }
        syncToolButtons();

        const eng = activeNs(activeExpId);
        if (eng && i > 0) {
          eng.observe({
            conceptId: defaultConceptForExp(activeExpId),
            activityId: activeExpId + "-structure-" + i,
            type: "structure.inspected",
            outcome: { selectedMesh: s.parts[0] }
          });
        }
        feedback("select", "select");
      });
      box.appendChild(b);
    });
    const cur = list[Math.max(0, activeStructureIdx)];
    $("structureTitle").textContent = cur.name;
    $("structureText").textContent = cur.desc;
    $("structurePartsMeta").textContent = "Components: " + cur.parts.join(", ");
  }

  function renderBloodRoute() {
    const list = $("bloodRouteList");
    const def = activeExpDef();
    const isHeartRoute = activeExpId === "heart" && def && Array.isArray(def.bloodRoute);
    if ($("labRouteTabBtn")) $("labRouteTabBtn").textContent = isHeartRoute ? "Blood Route" : "Guided Path";
    if ($("routeTabHint")) {
      $("routeTabHint").textContent = isHeartRoute
        ? "Tap any step to highlight that chamber or vessel along the blood-flow circuit."
        : "Tap any guided camera bookmark to jump the viewport and explanation there.";
    }
    list.innerHTML = "";

    if (isHeartRoute) {
      def.bloodRoute.forEach((st, i) => {
        const b = document.createElement("button");
        b.className = "route-step" + (activeRouteIdx === i ? " active" : "");
        b.innerHTML = `<span class="route-dot" style="background:${st.color}"></span><div><strong>${i + 1}. ${st.title}</strong><small>${st.desc}</small></div>`;
        b.addEventListener("click", () => {
          activeRouteIdx = i;
          activeStructureIdx = -1;
          list.querySelectorAll(".route-step").forEach((x, j) => x.classList.toggle("active", j === i));
          if (runtime) {
            runtime.setAutoRotate(false);
            const ctx = runtime.getActiveContext();
            if (ctx) {
              if (typeof ctx.setFlowVisible === "function") ctx.setFlowVisible(true);
              if (typeof ctx.setThoraxVisible === "function") ctx.setThoraxVisible(false);
            }
            runtime.setSelectedEntities(st.parts, !!st.cut, st.parts, {
              pos: [0, 0.06, st.dist], target: [0, 0, 0], rotY: st.rot[0], rotX: st.rot[1]
            });
          }
          syncToolButtons();
          const eng = activeNs("heart");
          if (eng) {
            eng.observe({
              conceptId: i <= 3 ? "heart.pulmonary-circuit" : "heart.systemic-circuit",
              activityId: "blood-route-" + i,
              type: "blood-route.step-explored",
              outcome: { selectedMesh: st.parts[0] }
            });
          }
          feedback("select", "select");
        });
        list.appendChild(b);
      });
    } else {
      const stages = getStagesFor(activeExpId);
      stages.forEach((st, i) => {
        const b = document.createElement("button");
        b.className = "route-step" + (getStageIndex(activeExpId) === i ? " active" : "");
        b.innerHTML = `<span class="route-dot" style="background:var(--accent)"></span><div><strong>${i + 1}. ${st.title}</strong><small>${st.key}</small></div>`;
        b.addEventListener("click", () => {
          setStageIndex(activeExpId, i);
          stopVoice();
          renderLesson();
          renderBloodRoute();
          feedback("select", "select");
        });
        list.appendChild(b);
      });
    }
  }

  /* ---------------------- Virtual Experiment & Telemetry ---------------------- */
  let selectedTrialPrediction = null;

  function updateTelemetryTiles() {
    const grid = $("expTelemetryGrid");
    if (!grid || !runtime) return;
    const ctx = runtime.getActiveContext();
    if (!ctx || typeof ctx.getTelemetryReadout !== "function") return;
    const items = ctx.getTelemetryReadout();
    if (!Array.isArray(items) || !items.length) return;
    grid.innerHTML = items.map((t) => `<div class="telemetry-tile"><span>${t.label}</span><strong>${t.value}</strong></div>`).join("");
  }

  function startTelemetryLoop() {
    if (telemetryTimer) clearInterval(telemetryTimer);
    telemetryTimer = setInterval(() => {
      if (currentView !== "lab") { clearInterval(telemetryTimer); telemetryTimer = 0; return; }
      updateTelemetryTiles();
    }, 260);
  }

  function renderExperimentPanel() {
    const def = activeExpDef();
    const sim = def ? def.simulation : null;
    const controlsBox = $("expControls");
    const trialBox = $("expTrialBox");
    const disc = $("expDisclosure");
    if (!sim || !controlsBox) return;

    if ($("expSimEyebrow")) $("expSimEyebrow").textContent = activeExpMeta().subject.toUpperCase() + " · VIRTUAL LAB";
    if ($("expSimTitle")) $("expSimTitle").textContent = sim.title || "Simulation Variables";
    if (disc && def.scientificDisclosure) disc.textContent = def.scientificDisclosure.summary;

    controlsBox.innerHTML = "";
    const curParams = runtime ? runtime.simManager.getParams(sim.id) : {};

    Object.keys(sim.params || {}).forEach((key) => {
      const cfg = sim.params[key];
      const val = typeof curParams[key] !== "undefined" ? curParams[key] : cfg.default;
      const row = document.createElement("div");
      row.className = "exp-control-row";

      if (cfg.type === "select") {
        row.innerHTML = `<div class="exp-control-head"><span>${cfg.label}</span></div>`;
        const sel = document.createElement("select");
        sel.className = "exp-select";
        sel.setAttribute("aria-label", cfg.label);
        (cfg.options || []).forEach((o) => {
          const opt = document.createElement("option");
          opt.value = o.value;
          opt.textContent = o.label;
          sel.appendChild(opt);
        });
        sel.value = String(val);
        sel.addEventListener("change", () => {
          if (!runtime) return;
          runtime.simManager.setParam(sim.id, key, sel.value);
          const ctx = runtime.getActiveContext();
          if (ctx && typeof ctx.onSimParamChange === "function") ctx.onSimParamChange(key, sel.value);
          if (activeExpId === "chemistry") chemReactionActive = false;
          syncToolButtons();
          updateTelemetryTiles();
          feedback("select", "select");
          const eng = activeNs(activeExpId);
          if (eng) eng.observe({ conceptId: defaultConceptForExp(activeExpId), activityId: "sim-" + key, type: "simulation.explored", outcome: { param: key, value: sel.value } });
        });
        row.appendChild(sel);
      } else if (cfg.type === "toggle") {
        const head = document.createElement("div");
        head.className = "exp-control-head";
        head.style.marginBottom = "0";
        const lbl = document.createElement("span");
        lbl.textContent = cfg.label;
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "switch";
        sw.setAttribute("role", "switch");
        sw.setAttribute("aria-checked", String(!!val));
        sw.addEventListener("click", () => {
          if (!runtime) return;
          const next = !runtime.simManager.getParams(sim.id)[key];
          sw.setAttribute("aria-checked", String(next));
          runtime.simManager.setParam(sim.id, key, next);
          const ctx = runtime.getActiveContext();
          if (ctx && typeof ctx.onSimParamChange === "function") ctx.onSimParamChange(key, next);
          if (activeExpId === "chemistry") chemReactionActive = true;
          syncToolButtons();
          updateTelemetryTiles();
          feedback(next ? "toggleOn" : "toggleOff", "toggle");
          const eng = activeNs(activeExpId);
          if (eng) eng.observe({ conceptId: "chem.catalysis", activityId: "sim-" + key, type: "simulation.explored", outcome: { param: key, value: next } });
        });
        head.append(lbl, sw);
        row.appendChild(head);
      } else {
        const head = document.createElement("div");
        head.className = "exp-control-head";
        const lbl = document.createElement("span");
        lbl.textContent = cfg.label;
        const readout = document.createElement("span");
        readout.className = "mono-num";
        readout.textContent = val + (cfg.unit ? " " + cfg.unit : "");
        head.append(lbl, readout);
        const wrap = document.createElement("div");
        wrap.className = "range-wrap";
        const rng = document.createElement("input");
        rng.type = "range";
        rng.min = String(cfg.min);
        rng.max = String(cfg.max);
        rng.step = String(cfg.step);
        rng.value = String(val);
        rng.setAttribute("aria-label", cfg.label);
        rng.addEventListener("input", () => {
          const num = Number(rng.value);
          readout.textContent = num + (cfg.unit ? " " + cfg.unit : "");
          if (!runtime) return;
          runtime.simManager.setParam(sim.id, key, num);
          const ctx = runtime.getActiveContext();
          if (ctx && typeof ctx.onSimParamChange === "function") ctx.onSimParamChange(key, num);
          if (activeExpId === "chemistry" && key === "temperatureK") chemReactionActive = true;
          if (activeExpId === "chemistry" && key === "exploded") chemReactionActive = false;
          syncToolButtons();
          updateTelemetryTiles();
        });
        rng.addEventListener("change", () => {
          const eng = activeNs(activeExpId);
          if (eng) eng.observe({ conceptId: defaultConceptForExp(activeExpId), activityId: "sim-" + key, type: "simulation.explored", outcome: { param: key, value: Number(rng.value) } });
          feedback("tap", "tap");
        });
        wrap.appendChild(rng);
        row.append(head, wrap);
      }
      controlsBox.appendChild(row);
    });

    if (sim.experiment && trialBox) {
      trialBox.classList.remove("hide");
      $("expTrialPrompt").textContent = sim.experiment.prompt;
      $("expTrialRunLabel").textContent = sim.experiment.actionLabel || "Run Experiment";
      $("expTrialResult").classList.add("hide");
      selectedTrialPrediction = null;
      const cBox = $("expTrialChoices");
      cBox.innerHTML = "";
      (sim.experiment.choices || []).forEach((ch) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = ch.label;
        b.addEventListener("click", () => {
          selectedTrialPrediction = ch.id;
          cBox.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
          feedback("select", "select");
        });
        cBox.appendChild(b);
      });

      $("expTrialRunBtn").onclick = () => {
        if (!runtime) return;
        const ctx = runtime.getActiveContext();
        if (!ctx || typeof ctx.runExperiment !== "function") return;
        if (!selectedTrialPrediction) {
          showToast("Pick a prediction hypothesis first");
          feedback("tap", "tap");
          return;
        }
        if (labStudyOnly) setLabMode("3d", true);
        if (activeExpId === "chemistry") chemReactionActive = true;
        syncToolButtons();
        const fb = $("expTrialResult");
        fb.textContent = "Experiment running in 3D view… observe trajectory and telemetry above.";
        fb.classList.remove("hide");
        feedback("open", "confirm");

        const eng = activeNs(activeExpId);
        const expPred = selectedTrialPrediction;
        if (eng && sim.experiment.conceptId) {
          eng.observe({ conceptId: sim.experiment.conceptId, activityId: "trial-predict", type: "prediction.submitted", outcome: { predicted: expPred, correct: true } });
        }
        ctx.runExperiment(expPred, (res) => {
          const ok = !!res.correct;
          fb.textContent = (ok ? "Prediction confirmed — " : "Compare observation — ") +
            "Observed outcome: " + res.actual + " (you predicted: " + res.predicted + ").";
          feedback(ok ? "success" : "error", ok ? "success" : "error");
          if (eng && sim.experiment.conceptId) {
            eng.observe({
              conceptId: sim.experiment.conceptId,
              activityId: "trial-result",
              type: "experiment.completed",
              outcome: { predicted: res.predicted, actual: res.actual, correct: ok }
            });
          }
          updateTelemetryTiles();
          renderNeuroSyncLabCard();
        });
      };
    } else if (trialBox) {
      trialBox.classList.add("hide");
    }

    updateTelemetryTiles();
  }

  /* ---------------------- Lab Controls & Timeline ---------------------- */
  $("speakBtn").addEventListener("click", () => {
    if (!narration) return;
    const st = narration.getState();
    const curStage = getStagesFor(activeExpId)[getStageIndex(activeExpId)];
    if (st.status === "playing") {
      narration.pause();
      feedback("toggleOff", "tap");
    } else if (st.status === "paused") {
      narration.resume();
      feedback("toggleOn", "tap");
    } else if (curStage) {
      feedback("tap", "tap");
      speakText(curStage.voice);
    }
  });
  if ($("prevSentBtn")) $("prevSentBtn").addEventListener("click", () => { if (narration) narration.prevSentence(); feedback("tap", "tap"); });
  if ($("replaySentBtn")) $("replaySentBtn").addEventListener("click", () => { if (narration) narration.replaySentence(); feedback("tap", "tap"); });
  if ($("nextSentBtn")) $("nextSentBtn").addEventListener("click", () => { if (narration) narration.nextSentence(); feedback("tap", "tap"); });
  $("stopBtn").addEventListener("click", () => { stopVoice(); feedback("tap", "tap"); });

  $("prevLessonBtn").addEventListener("click", () => {
    const idx = getStageIndex(activeExpId);
    if (idx > 0) {
      setStageIndex(activeExpId, idx - 1);
      stopVoice();
      clearInspectedEntity();
      renderLesson();
      feedback("nav", "tap");
    }
  });
  $("nextLessonBtn").addEventListener("click", () => {
    const stages = getStagesFor(activeExpId);
    const idx = getStageIndex(activeExpId);
    if (idx < stages.length - 1) {
      setStageIndex(activeExpId, idx + 1);
      stopVoice();
      clearInspectedEntity();
      renderLesson();
      feedback("nav", "tap");
    } else {
      stopVoice();
      navigate("quiz", { fresh: true });
    }
  });
  if ($("labReplayTimelineBtn")) {
    $("labReplayTimelineBtn").addEventListener("click", () => {
      if (runtime) runtime.timeline.replayStage();
      const curStage = getStagesFor(activeExpId)[getStageIndex(activeExpId)];
      if (curStage) speakText(curStage.voice);
      feedback("confirm", "tap");
    });
  }
  $("labUpdateBtn").addEventListener("click", () => { feedback("tap", "tap"); checkContentUpdates(); });

  $("cutawayBtn").addEventListener("click", () => {
    if (!runtime) return;
    const next = !runtime.isCutaway();
    runtime.setCutaway(next);
    syncToolButtons();
    feedback(next ? "toggleOn" : "toggleOff", "toggle");
  });
  $("labelsBtn").addEventListener("click", () => {
    if (!runtime) return;
    const next = !runtime.isShowLabels();
    const cur = getStagesFor(activeExpId)[getStageIndex(activeExpId)];
    runtime.setShowLabels(next, cur ? cur.labels : []);
    syncToolButtons();
    feedback(next ? "toggleOn" : "toggleOff", "toggle");
  });
  $("flowBtn").addEventListener("click", () => {
    const ctx = runtime ? runtime.getActiveContext() : null;
    if (!ctx) return;
    let on = false;
    if (activeExpId === "heart" && typeof ctx.setFlowVisible === "function") {
      on = !ctx.isFlowVisible();
      ctx.setFlowVisible(on);
    } else if (activeExpId === "blackhole" && typeof ctx.setGridVisible === "function") {
      bhGridVisible = !ctx.isGridVisible();
      ctx.setGridVisible(bhGridVisible);
      on = bhGridVisible;
    } else if (activeExpId === "chemistry" && typeof ctx.setReactionMode === "function") {
      chemReactionActive = !chemReactionActive;
      ctx.setReactionMode(chemReactionActive);
      on = chemReactionActive;
    }
    syncToolButtons();
    updateTelemetryTiles();
    feedback(on ? "toggleOn" : "toggleOff", "toggle");
  });
  $("beatBtn").addEventListener("click", () => {
    const ctx = runtime ? runtime.getActiveContext() : null;
    let on = true;
    if (activeExpId === "heart" && ctx && typeof ctx.setBeatEnabled === "function") {
      heartBeatEnabled = !heartBeatEnabled;
      ctx.setBeatEnabled(heartBeatEnabled);
      on = heartBeatEnabled;
    } else if (runtime) {
      pausedTimeline = runtime.timeline.togglePause();
      on = !pausedTimeline;
    }
    syncToolButtons();
    feedback(on ? "toggleOn" : "toggleOff", "toggle");
  });
  $("autoBtn").addEventListener("click", () => {
    if (!runtime) return;
    const next = !runtime.isAutoRotate();
    runtime.setAutoRotate(next);
    syncToolButtons();
    feedback(next ? "toggleOn" : "toggleOff", "toggle");
  });
  if ($("speedBtn")) {
    $("speedBtn").addEventListener("click", () => {
      timelineSpeedIdx = (timelineSpeedIdx + 1) % TIMELINE_SPEEDS.length;
      const spd = TIMELINE_SPEEDS[timelineSpeedIdx];
      if (runtime) runtime.timeline.setSpeed(spd);
      syncToolButtons();
      showToast("Playback speed: " + spd.toFixed(1) + "×");
      feedback("select", "tap");
    });
  }
  $("backdropBtn").addEventListener("click", () => {
    if (activeExpId === "blackhole") {
      showToast("Space observatory uses obsidian background for contrast");
      return;
    }
    prefs.labBackdrop = prefs.labBackdrop === "light" ? "slate" : "light";
    savePrefs();
    feedback("toggleOn", "toggle");
  });
  $("resetBtn").addEventListener("click", () => {
    clearInspectedEntity();
    if (runtime) runtime.timeline.goToStage(getStageIndex(activeExpId));
    syncToolButtons();
    feedback("confirm", "tap");
    showToast("View reset to stage framing");
  });

  /* ---------------------- Universal Lab Scene Setup ---------------------- */
  function setupLab(forceRemount) {
    if (!runtime) return Promise.resolve(null);
    const active = runtime.getActiveExperience();
    const def = activeExpDef();
    if (!def) return Promise.resolve(null);

    if (active && active.id === activeExpId && !forceRemount) {
      runtime.resize();
      sound.setAmbience(prefs.ambienceEnabled ? (def.ambience || "none") : "none");
      sound.setMusicActive(!!prefs.musicEnabled && !labStudyOnly);
      return Promise.resolve(runtime.getActiveContext());
    }

    clearInspectedEntity();
    pausedTimeline = false;
    timelineSpeedIdx = 1;
    runtime.timeline.setSpeed(1.0);
    runtime.timeline.play();

    const host = $("viewer");
    if (host) {
      host.classList.toggle("backdrop-slate", activeExpId === "blackhole" || prefs.labBackdrop !== "light");
    }

    return runtime.mountExperience(activeExpId, host, getStageIndex(activeExpId)).then((ctx) => {
      if (!ctx) return null;
      if (activeExpId === "heart" && typeof ctx.setBeatEnabled === "function") {
        heartBeatEnabled = !!prefs.defaultBeat;
        ctx.setBeatEnabled(heartBeatEnabled);
      }
      if (typeof ctx.setBackdrop === "function") {
        ctx.setBackdrop(prefs.labBackdrop);
      }
      if (typeof ctx.isGridVisible === "function") bhGridVisible = ctx.isGridVisible();
      if (activeExpId === "chemistry") {
        const curStage = getStagesFor("chemistry")[getStageIndex("chemistry")];
        chemReactionActive = !!(curStage && curStage.mode === "reaction");
      }
      sound.setAmbience(prefs.ambienceEnabled && !labStudyOnly ? (def.ambience || "none") : "none");
      sound.setMusicActive(!!prefs.musicEnabled && !labStudyOnly);
      syncToolButtons();
      renderExperimentPanel();
      return ctx;
    }).catch((err) => {
      console.error(err);
      return null;
    });
  }

  /* ---------------------- Stereoscopic VR Mode ---------------------- */
  function setVr(on) {
    vrMode = !!on;
    document.body.classList.toggle("vr-active", vrMode);
    $("viewer").classList.toggle("vr", vrMode);
    $("vrHud").classList.toggle("active", vrMode);
    const b = bridge();
    if (b && typeof b.setVrImmersive === "function") b.setVrImmersive(vrMode);

    if (runtime) runtime.setVrMode(vrMode);

    const idx = getStageIndex(activeExpId);
    const stages = getStagesFor(activeExpId);
    const cur = stages[idx];
    const eng = activeNs(activeExpId);

    if (vrMode) {
      if (labStudyOnly) setLabMode("3d", true);
      setupLab();
      if (runtime) runtime.setAutoRotate(false);
      if (b && typeof b.startHeadTracking === "function") b.startHeadTracking();
      if (eng) {
        eng.observe({
          conceptId: primaryConceptForLesson(idx, activeExpId) || defaultConceptForExp(activeExpId),
          activityId: activeExpId + "-vr-" + idx,
          type: "vr.session-entered",
          context: { mode: "vr" }
        });
      }
      if (cur) {
        $("vrCaption").textContent = cur.title;
        $("vrCaption").classList.add("show");
        if (prefs.vrAutoNarrate) speakText("Welcome to " + activeExpMeta().title + ". Look around naturally. " + cur.voice);
      }
      feedback("open", "confirm");
    } else {
      if (b && typeof b.stopHeadTracking === "function") b.stopHeadTracking();
      if (eng) {
        eng.observe({
          conceptId: primaryConceptForLesson(idx, activeExpId) || defaultConceptForExp(activeExpId),
          activityId: activeExpId + "-vr-" + idx,
          type: "vr.session-completed",
          context: { mode: "vr" }
        });
      }
      stopVoice();
      if (runtime) runtime.timeline.goToStage(idx);
    }
    syncToolButtons();
    if (runtime) runtime.resize();
  }

  function changeVrLesson(delta) {
    const stages = getStagesFor(activeExpId);
    const nextIdx = setStageIndex(activeExpId, getStageIndex(activeExpId) + delta);
    stopVoice();
    renderLesson();
    feedback("nav", "select");
    if (vrMode && prefs.vrAutoNarrate && stages[nextIdx]) {
      speakText(stages[nextIdx].voice);
    }
  }

  $("enterVr").addEventListener("click", () => setupLab().then(() => setVr(true)));
  $("exitVr").addEventListener("click", () => { setVr(false); feedback("toggleOff", "tap"); });
  $("vrPrevious").addEventListener("click", () => changeVrLesson(-1));
  $("vrNext").addEventListener("click", () => changeVrLesson(1));
  $("vrRecenter").addEventListener("click", () => {
    if (runtime) runtime.recenterVr();
    feedback("confirm", "confirm");
  });

  window.onHeadPose = (w, x, y, z) => {
    if (!vrMode || !runtime) return;
    runtime.applyHeadPose(w, x, y, z);
  };

  /* ---------------------- Lifecycle & Scroll Polish ---------------------- */
  window.addEventListener("resize", () => {
    if (runtime && currentView === "lab") runtime.resize();
  });

  window.addEventListener("scroll", () => {
    const tb = $("topbar");
    if (tb) tb.classList.toggle("scrolled", window.scrollY > 12);
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopVoice();
      sound.suspend();
      if (runtime) runtime.setPausedWhenHidden(true);
    } else {
      refreshDeviceState();
      if (runtime && currentView === "lab") {
        runtime.setPausedWhenHidden(false);
        const def = activeExpDef();
        sound.setAmbience(prefs.ambienceEnabled && !labStudyOnly && def ? (def.ambience || "none") : "none");
        sound.setMusicActive(!!prefs.musicEnabled && !labStudyOnly);
      }
    }
  });

  /* ---------------------- Boot ---------------------- */
  document.addEventListener("pointerdown", () => sound.unlock(), { once: true, passive: true });
  refreshDeviceState();
  applyPrefs();
  renderHome();
  renderProgress();
  if (!prefs.onboardingDone) {
    openOnboarding();
  }
})();

