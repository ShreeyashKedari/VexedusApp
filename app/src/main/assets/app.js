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
    uiLanguage: "en",          // "en" | "hi" (interface chrome, labels & on-screen lesson text)
    narrationLanguage: "en",   // "en" | "hi" (spoken TTS & synced captions; independent of UI)
    textScale: "standard",     // "standard" | "large" | "xl"
    highContrast: false,
    muted: false,
    masterVolume: 0.90,
    sfxEnabled: true,
    sfxVolume: 0.55,
    ambienceEnabled: true,
    ambienceVolume: 0.35,
    musicEnabled: false,
    musicVolume: 0.25,
    voiceName: "",
    voiceRate: 1.0,
    voiceVolume: 1.0,
    hapticsEnabled: true,
    reducedMotion: false,
    qualityTier: "medium",     // "low" | "medium" | "high" | "ultra"
    labBackdrop: "light",      // "light" | "slate"
    vrCaptionSize: "standard", // "standard" | "large"
    vrAutoNarrate: true,
    vrCountdownSec: 12,        // 5..15s headset-insertion countdown before autonomous VR
    defaultBeat: true,
    onboardingDone: false
  };

  const savedPrefsRaw = readJson("vxPrefs", {});
  let prefs = Object.assign({}, DEFAULT_PREFS, savedPrefsRaw);
  // One-time migration for legacy saved prefs that stored a single `language` key.
  if (savedPrefsRaw && savedPrefsRaw.language) {
    if (!savedPrefsRaw.uiLanguage) prefs.uiLanguage = savedPrefsRaw.language === "hi" ? "hi" : "en";
    if (!savedPrefsRaw.narrationLanguage) prefs.narrationLanguage = savedPrefsRaw.language === "hi" ? "hi" : "en";
  }
  delete prefs.language;
  let deviceState = {
    reducedMotion: false,
    systemHaptics: true,
    hasVibrator: false,
    ringerNormal: true,
    hasRotationSensor: false,
    lowRamDevice: false,
    ttsReady: false,
    hasHindiTts: false,
    sdkInt: 0,
    versionName: "2.1",
    versionCode: 7
  };

  function resolveQualityTier() {
    const q = prefs.qualityTier || "medium";
    if (q === "mobile" || q === "low") return "low";
    if (q === "balanced" || q === "medium") return "medium";
    if (q === "high" || q === "ultra") return q;
    if (deviceState.lowRamDevice) return "low";
    if (typeof navigator !== "undefined" && navigator.deviceMemory && navigator.deviceMemory <= 3) return "low";
    return "medium";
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
    if (snd && prefs.sfxEnabled && !prefs.muted) sound.play(snd);
    if (hap) haptic(hap);
  }

  function savePrefs() {
    writeJson("vxPrefs", prefs);
    applyPrefs();
  }

  function applyPrefs() {
    const root = document.documentElement;
    syncNarrationLanguageControls();
    const uiLang = prefs.uiLanguage === "hi" ? "hi" : "en";
    const narrLang = prefs.narrationLanguage === "hi" ? "hi" : "en";
    prefs.uiLanguage = uiLang;
    prefs.narrationLanguage = narrLang;
    prefs.vrCountdownSec = Math.max(5, Math.min(15, Math.round(Number(prefs.vrCountdownSec) || 12)));
    root.lang = uiLang;
    root.dataset.theme = prefs.theme;
    root.dataset.textScale = prefs.textScale;
    root.dataset.contrast = prefs.highContrast ? "high" : "normal";
    const effectiveReduced = prefs.reducedMotion || deviceState.reducedMotion;
    root.dataset.motion = effectiveReduced ? "reduced" : "full";

    const meta = $("metaThemeColor");
    if (meta) meta.setAttribute("content", prefs.theme === "light" ? "#F4F6F8" : "#0A0F14");
    const themeUse = $("quickThemeIcon") ? $("quickThemeIcon").querySelector("use") : null;
    if (themeUse) themeUse.setAttribute("href", prefs.theme === "light" ? "#i-moon" : "#i-sun");

    const qLang = $("quickLangBtn");
    if (qLang) {
      qLang.dataset.lang = uiLang;
      qLang.textContent = uiLang === "hi" ? "हिं" : "EN";
      qLang.title = "UI Language: " + (uiLang === "hi" ? "हिन्दी" : "English");
    }
    document.querySelectorAll("#labLangCtrl button").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === narrLang);
    });
    document.querySelectorAll("#labVoiceSpeedCtrl button").forEach((b) => {
      b.classList.toggle("active", Math.abs(Number(b.dataset.rate) - prefs.voiceRate) < 0.08);
    });

    sound.setMuted(!!prefs.muted);
    sound.setEnabled(!!(prefs.sfxEnabled || prefs.ambienceEnabled || prefs.musicEnabled));
    sound.setMasterVolume(prefs.masterVolume);
    sound.setBusVolume("sfx", prefs.sfxEnabled ? prefs.sfxVolume : 0);
    sound.setBusVolume("ambience", prefs.ambienceEnabled ? prefs.ambienceVolume : 0);
    sound.setBusVolume("music", prefs.musicEnabled ? prefs.musicVolume : 0);
    sound.setBusVolume("narration", prefs.voiceVolume);
    if (currentView === "lab" && !labStudyOnly && !prefs.muted) {
      const def = activeExpDef();
      sound.setAmbience(prefs.ambienceEnabled && def ? (def.ambience || "none") : "none");
      sound.setMusicActive(!!prefs.musicEnabled);
    }

    if (narration) {
      if (activeExpId !== "hydaspes" && narration.getLanguage && narration.getLanguage() !== narrLang) {
        narration.setLanguage(narrLang);
      }
      narration.setSpeed(prefs.voiceRate);
      narration.setVolume(prefs.muted ? 0 : prefs.voiceVolume);
      if (prefs.voiceName) narration.setVoice(prefs.voiceName);
    }

    const b = bridge();
    if (b) {
      if (typeof b.setHapticsEnabled === "function") b.setHapticsEnabled(prefs.hapticsEnabled);
      if (typeof b.setSpeechLanguage === "function") b.setSpeechLanguage(narrLang === "hi" ? "hi-IN" : "en-GB");
      if (typeof b.setSpeechRate === "function") b.setSpeechRate(prefs.voiceRate);
      if (typeof b.setNarrationVolume === "function") b.setNarrationVolume(prefs.muted ? 0 : prefs.voiceVolume);
      if (typeof b.setVoice === "function" && prefs.voiceName) b.setVoice(prefs.voiceName);
      if (typeof b.setSystemChrome === "function") b.setSystemChrome(prefs.theme === "light");
    }

    if (runtime) {
      runtime.setQualityTier(resolveQualityTier());
      runtime.setBackdrop(prefs.labBackdrop);
      if (typeof runtime.setLanguage === "function") runtime.setLanguage(uiLang);
      if (typeof runtime.setNarrationLanguage === "function") runtime.setNarrationLanguage(narrLang);
    }

    const cap = $("vrCaption");
    if (cap) cap.classList.toggle("large", prefs.vrCaptionSize === "large");

    const host = $("viewer");
    if (host) {
      const def = activeExpDef();
      const useDarkSlate = (def && (def.id === "blackhole" || def.id === "hydaspes")) || prefs.labBackdrop !== "light";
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
  let vrAutonomousActive = false;
  let vrFlow = null;
  let pausedTimeline = false;
  let timelineSpeedIdx = 1; // index into [0.5, 1.0, 1.5]
  const TIMELINE_SPEEDS = [0.5, 1.0, 1.5];

  const uiLoc = (obj, field) => {
    if (!obj) return "";
    if (prefs.uiLanguage === "hi" && obj[field + "Hi"]) return obj[field + "Hi"];
    return obj[field] || "";
  };
  const narrationLoc = (obj, field) => {
    if (!obj) return "";
    if (activeExpId === "hydaspes" && field === "voice") return obj.voice || "";
    if (prefs.narrationLanguage === "hi" && obj[field + "Hi"]) return obj[field + "Hi"];
    return obj[field] || "";
  };
  const loc = uiLoc;

  const experiences = [
    { id: "heart", chipLabel: "Biology · Heart", eyebrow: "BIOLOGY · ANATOMY", title: "The Human Heart", titleHi: "मानव हृदय (Human Heart)", category: "anatomy", subject: "Biology", badge: "Active · Class XII HSC", icon: "i-heart", tone: "live", status: "live", desc: "Multi-part 3D heart anatomy, wet-tissue PBR muscle, cutaway chambers, instanced blood flow, 40–180 BPM & VR.", descHi: "मानव हृदय की संपूर्ण 3D संरचना, कक्ष, एक-तरफ़ा कपाट, रक्त प्रवाह और 40–180 BPM धड़कन प्रयोग।", meta: "6 stages · 3D & VR", estTime: "12 min", compLabel: "Components", compVal: "11 parts" },
    { id: "blackhole", chipLabel: "Physics · Black Holes", eyebrow: "PHYSICS · ASTROPHYSICS", title: "Black Holes & Spacetime", titleHi: "ब्लैक होल व अंतरिक्ष-समय", category: "physics", subject: "Physics", badge: "Live · Relativity & Orbits", icon: "i-orbit", tone: "phys", status: "live", desc: "Schwarzschild radius, GLSL photon ring & Doppler accretion disk, Flamm curvature, collapse demo, dual clocks & probe experiment.", descHi: "इवेंट होराइजन, फोटॉन रिंग, अभिवृद्धि डिस्क, अंतरिक्ष वक्रता, समय विस्तार घड़ियाँ और परीक्षण यान प्रयोग।", meta: "6 stages · Simulation & VR", estTime: "12 min", compLabel: "Simulation", compVal: "SI & GLSL" },
    { id: "chemistry", chipLabel: "Chemistry · Reactions", eyebrow: "CHEMISTRY · MOLECULAR LAB", title: "Molecules & Reactions", titleHi: "अणु व रासायनिक अभिक्रियाएँ", category: "chemistry", subject: "Chemistry", badge: "Live · VSEPR & Kinetics", icon: "i-atom", tone: "chem", status: "live", desc: "3D VSEPR molecular geometry (CH₄, H₂O, CO₂, NH₃), lone-pair repulsion, exploded view & reaction kinetics.", descHi: "अणुओं का 3D VSEPR आकार, एकाकी इलेक्ट्रॉन युग्म, और तापमान-उत्प्रेरक अभिक्रिया कक्ष।", meta: "5 stages · Virtual Lab", estTime: "10 min", compLabel: "Models", compVal: "4 VSEPR + Lab" },
    { id: "hydaspes", chipLabel: "History · Hydaspes", eyebrow: "HISTORY · 326 BCE", title: "Battle of the Hydaspes", titleHi: "झेलम का युद्ध (326 ईसा पूर्व)", category: "history", subject: "History", badge: "Live · Alexander vs. Porus", icon: "i-shield", tone: "brass", status: "live", desc: "326 BCE Jhelum valley reconstruction: monsoon crossing, Macedonian phalanx, Companion cavalry, war elephants & strategic map.", descHi: "झेलम नदी के तट पर सिकंदर और राजा पोरस का संग्राम: मानसून में पारगमन, गज-सेना और रणनीतिक मानचित्र।", meta: "10 stages · 3D & Tactical Map", estTime: "15 min", compLabel: "Formations", compVal: "Phalanx & Elephants" },
    { id: "brain", title: "Inside the Brain", category: "anatomy", subject: "Biology", icon: "i-brain", tone: "", status: "planned", desc: "Explore cortical lobes, neural pathways, and sensory processing in guided 3D.", meta: "Planned module" },
    { id: "electricity", title: "Electricity & Fields Lab", category: "physics", subject: "Physics", icon: "i-bolt", tone: "phys", status: "planned", desc: "Interactive circuit topology, potential differences, and electromagnetic induction.", meta: "Planned module" },
    { id: "vectors", title: "3D Vectors & Surfaces", category: "mathematics", subject: "Mathematics", icon: "i-cube", tone: "phys", status: "planned", desc: "Vector fields, multivariable calculus surfaces, and geometric transformations.", meta: "Planned module" }
  ];

  const plannedDisciplines = [
    { name: "Mathematics", icon: "i-cube", desc: "3D vectors, calculus surfaces & complex transformations" },
    { name: "Engineering", icon: "i-bolt", desc: "Circuit networks, gear trains & control feedback systems" },
    { name: "Human Systems", icon: "i-brain", desc: "Brain, lungs, skeletal & nervous system labs" },
    { name: "Astronomy & Earth", icon: "i-orbit", desc: "Solar systems, plate tectonics & planetary geology" }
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
    chemistry: ["chem-central-atom", "chem-outer-atom", "chem-covalent-bond", "chem-lone-pair", "chem-reaction-chamber"],
    hydaspes: ["hyd-river", "hyd-macedonian-phalanx", "hyd-companion-cavalry", "hyd-indian-elephants", "hyd-indian-chariots", "hyd-alexander", "hyd-porus"]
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
      onTourStateChange() { syncToolButtons(); },
      onCinematicState(snap) { handleCinematicStateUI(snap); },
      onCinematicCue(cue, idx, total) { handleCinematicCueUI(cue, idx, total); },
      onCinematicProgress(snap) { handleCinematicProgressUI(snap); },
      onCinematicComplete(snap) { handleCinematicCompleteUI(snap); },
      onCinematicError(err) { handleCinematicErrorUI(err); },
      onAudioCue(cue, panX) {
        if (!cue || prefs.muted) return;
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
    [window.VexedusHeartExperience, window.VexedusBlackHoleExperience, window.VexedusChemistryExperience, window.VexedusHydaspesExperience].forEach((def) => {
      if (def) {
        const res = runtime.registerExperience(def);
        if (res.valid) experienceDefs[def.id] = def;
      }
    });
  } else {
    if (window.VexedusHeartExperience) experienceDefs.heart = window.VexedusHeartExperience;
    if (window.VexedusBlackHoleExperience) experienceDefs.blackhole = window.VexedusBlackHoleExperience;
    if (window.VexedusChemistryExperience) experienceDefs.chemistry = window.VexedusChemistryExperience;
    if (window.VexedusHydaspesExperience) experienceDefs.hydaspes = window.VexedusHydaspesExperience;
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
    if (window.NeuroSyncHistoryKnowledge) {
      nsEngines.hydaspes = window.NeuroSyncEngineFactory.createEngine({
        knowledge: window.NeuroSyncHistoryKnowledge,
        storage: adapter,
        storageKey: "vxNeuroSyncState_history_v1",
        learnerId: "local-learner"
      });
    }
  }

  /* ---------------------- Per-Experience Progress & Migration ---------------------- */
  let activeExpId = localStorage.getItem("vxActiveExp") || "heart";
  if (!experienceDefs[activeExpId]) activeExpId = "heart";

  let seenMap = readJson("vxSeenMap", null);
  if (!seenMap || typeof seenMap !== "object") {
    seenMap = { heart: readJson("vxSeen", []), blackhole: [], chemistry: [], hydaspes: [] };
  }
  let lastStageMap = readJson("vxLastStageMap", null);
  if (!lastStageMap || typeof lastStageMap !== "object") {
    lastStageMap = { heart: Number(localStorage.getItem("vxLastLesson") || 0), blackhole: 0, chemistry: 0, hydaspes: 0 };
  }
  let bestScoreMap = readJson("vxBestScoreMap", null);
  if (!bestScoreMap || typeof bestScoreMap !== "object") {
    const legacyBest = localStorage.getItem("vxBestScore");
    bestScoreMap = legacyBest !== null ? { heart: Number(legacyBest) } : {};
  }

  function activeExpMeta() { return experiences.find((e) => e.id === activeExpId) || experiences[0]; }
  function activeExpDef() { return experienceDefs[activeExpId] || experienceDefs.heart; }

  function syncNarrationLanguageControls() {
    const fixedHinglish = activeExpId === "hydaspes";
    const detail = $("detailNarrLangCtrl");
    if (detail) {
      const section = detail.closest(".section");
      if (section) section.style.display = fixedHinglish ? "none" : "";
    }
    const prep = $("prepNarrLangCtrl");
    if (prep) {
      const group = prep.closest(".prep-group");
      if (group) group.style.display = fixedHinglish ? "none" : "";
    }
    const lab = $("labLangCtrl");
    if (lab) lab.style.display = fixedHinglish ? "none" : "";
    const settings = $("setNarrLangCtrl");
    if (settings) {
      const row = settings.closest(".setting-row");
      if (row) row.style.display = fixedHinglish ? "none" : "";
    }
  }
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
    if (id === "hydaspes") return "hist.geography-monsoon";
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

  let exploreFilter = "all";
  let prepViewMode = "phone";
  let labSessionStartMs = 0;
  let bookmarkedIds = new Set(readJson("vxBookmarks", []));

  const ROOT_TABS = new Set(["home", "hub", "library", "progress", "settings"]);
  const FOCUSED_VIEWS = new Set(["lab", "detail", "quiz", "prep"]);
  let currentView = "home";
  let navStack = ["home"];
  let labStudyOnly = false;
  let activeStructureIdx = -1, activeRouteIdx = -1;
  let telemetryTimer = 0;

  function recordStudyMinutes(ms) {
    const mins = Math.max(0, Math.round(ms / 60000));
    if (mins <= 0) return;
    const weekly = readJson("vxWeeklyMinutes", [0, 0, 0, 0, 0, 0, 0]);
    const dayIdx = (new Date().getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
    weekly[dayIdx] = (Number(weekly[dayIdx]) || 0) + mins;
    localStorage.setItem("vxWeeklyMinutes", JSON.stringify(weekly));
  }

  function renderView(id, pushHistory, opts) {
    if (!$("page-" + id)) return;
    const prev = currentView;
    if (prev === "lab" && id !== "lab") {
      if (labSessionStartMs > 0) {
        recordStudyMinutes(Date.now() - labSessionStartMs);
        labSessionStartMs = 0;
      }
      if (vrMode) setVr(false);
      if (runtime && typeof runtime.stopCinematic === "function") runtime.stopCinematic("navigation");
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
    if (id === "prep") renderPrep(opts);
    if (id === "progress") renderProgress();
    if (id === "settings") { refreshDeviceState(); syncSettingsUI(); }
    if (id === "quiz") {
      if (opts && opts.fresh) resetQuizState();
      renderQuiz();
    }
    if (id === "lab") {
      labSessionStartMs = Date.now();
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
        requestEnterVr();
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
    if (vrFlow && vrFlow.isPending()) {
      vrFlow.cancel("back");
      feedback("toggleOff", "tap");
      return true;
    }
    if (vrMode) {
      setVr(false);
      feedback("toggleOff", "tap");
      return true;
    }
    if (runtime && typeof runtime.getCinematicState === "function" && runtime.getCinematicState().state !== "STOPPED" && runtime.getCinematicState().state !== "READY" && runtime.getCinematicState().state !== "COMPLETED") {
      runtime.stopCinematic("back");
      const b = bridge();
      if (b && typeof b.setPreferredOrientation === "function") b.setPreferredOrientation("unspecified");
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
    $("homeGreeting").textContent = prefs.uiLanguage === "hi"
      ? (hr < 12 ? "सुप्रभात।" : hr < 18 ? "सीखने के लिए तैयार?" : "शाम का अध्ययन सत्र।")
      : (hr < 12 ? "Good morning." : hr < 18 ? "Ready to explore." : "Evening study session.");
    if ($("homeSubjectBadge")) $("homeSubjectBadge").textContent = expMeta.subject.toUpperCase() + " · ACTIVE";
    const expIdx = Math.max(0, experiences.findIndex((e) => e.id === activeExpId));
    if ($("homeFeaturedPill")) $("homeFeaturedPill").textContent = "FEATURED / " + String(expIdx + 1).padStart(2, "0");
    $("homeHeroMeta").textContent = expMeta.subject.toUpperCase() + " / " + (expMeta.estTime || "12 min").toUpperCase();
    $("homeHeroTitle").textContent = loc(expMeta, "title");
    $("homeHeroDesc").textContent = loc(expMeta, "badge") || loc(expMeta, "desc");
    $("homeResumeLabel").textContent = seen.size > 0 ? (prefs.uiLanguage === "hi" ? "लैब जारी रखें" : "Resume experience") : (prefs.uiLanguage === "hi" ? "अनुभव शुरू करें" : "Enter experience");
    $("homeProgressPct").textContent = pct + "%";
    setRing($("homeProgressRing"), pct);
    if ($("homeStepperHeading")) $("homeStepperHeading").textContent = loc(expMeta, "title") + (prefs.uiLanguage === "hi" ? " · चरण" : " Path");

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

    // Update featured card mood & CTA
    const featCard = $("homeFeaturedCard");
    if (featCard) {
      const moodCls = expMeta.category === "physics" ? "mood-physics" : expMeta.category === "history" ? "mood-history" : expMeta.category === "chemistry" ? "mood-chemistry" : "mood-anatomy";
      featCard.className = "vx-featured-card " + moodCls;
    }
    const resumeLbl = $("homeResumeLabel");
    if (resumeLbl) resumeLbl.textContent = prefs.uiLanguage === "hi" ? "अनुभव शुरू करें" : "Enter experience";

    // 01 · Continue learning compact card (shows next live experience)
    const contSlot = $("homeContinueSlot");
    if (contSlot) {
      const liveExps = experiences.filter((e) => e.status === "live");
      const contExp = liveExps.find((e) => e.id !== activeExpId) || liveExps[0];
      if (contExp) {
        const cStages = getStagesFor(contExp.id);
        const cSeen = getSeenSet(contExp.id);
        const cPct = cStages.length ? Math.round((cSeen.size / cStages.length) * 100) : 0;
        const cMood = contExp.category === "physics" ? "mood-physics" : contExp.category === "history" ? "mood-history" : contExp.category === "chemistry" ? "mood-chemistry" : "mood-anatomy";
        contSlot.innerHTML = "";
        const row = document.createElement("button");
        row.className = "vx-continue-row";
        row.innerHTML = `
          <div class="vx-continue-thumb ${cMood}"><svg class="ic"><use href="#${contExp.icon}"/></svg></div>
          <div class="vx-continue-main">
            <strong>${loc(contExp, "title")}</strong>
            <small>${String(Math.min(cSeen.size + 1, cStages.length)).padStart(2, "0")} / ${loc(cStages[Math.min(cSeen.size, cStages.length - 1)] || { title: contExp.subject }, "title")}</small>
            <div class="bar ${contExp.category}" style="margin-top:6px;height:4px"><i style="width:${cPct}%"></i></div>
          </div>
          <span class="circle-action" aria-hidden="true"><svg class="ic ic-sm"><use href="#i-play"/></svg></span>
        `;
        row.addEventListener("click", () => navigate("lab", { expId: contExp.id }));
        contSlot.appendChild(row);
      }
    }

    // 01 · Curated discoveries card
    const curSlot = $("homeCuratedSlot");
    if (curSlot) {
      const liveExps = experiences.filter((e) => e.status === "live");
      const curExp = liveExps.find((e) => e.id === "hydaspes") || liveExps[liveExps.length - 1];
      if (curExp) {
        const mood = curExp.category === "physics" ? "mood-physics" : curExp.category === "history" ? "mood-history" : curExp.category === "chemistry" ? "mood-chemistry" : "mood-anatomy";
        curSlot.innerHTML = "";
        const card = document.createElement("button");
        card.className = "vx-media-card vx-media-card-compact " + mood;
        card.innerHTML = `
          <span class="vx-media-eyebrow">${curExp.eyebrow || curExp.subject.toUpperCase()}</span>
          <div class="vx-media-foot">
            <div class="vx-media-copy">
              <h3>${loc(curExp, "title")}</h3>
            </div>
            <span class="circle-action" aria-hidden="true"><svg class="ic ic-sm"><use href="#i-arrow-ur"/></svg></span>
          </div>
        `;
        card.addEventListener("click", () => navigate("detail", { expId: curExp.id }));
        curSlot.appendChild(card);
      }
    }

    // Horizontal stage stepper
    const stepper = $("homeLessonStepper");
    stepper.innerHTML = "";
    stages.forEach((l, i) => {
      const btn = document.createElement("button");
      btn.className = "step-chip" + (i === stageIdx ? " current" : seen.has(i) ? " done" : "");
      btn.innerHTML = `<span class="step-num">${seen.has(i) && i !== stageIdx ? "✓" : i + 1}</span><span class="step-text">${loc(l, "title")}</span>`;
      btn.addEventListener("click", () => {
        setStageIndex(activeExpId, i);
        navigate("lab");
      });
      stepper.appendChild(btn);
    });

    // Featured shelf: All Live Worlds + 1 Planned teaser
    const shelf = $("homeDiscoverShelf");
    shelf.innerHTML = "";
    experiences.slice(0, 5).forEach((exp) => shelf.appendChild(createExpCard(exp)));
  }

  function moodForCategory(cat, status) {
    if (status === "planned") return "mood-planned";
    if (cat === "physics") return "mood-physics";
    if (cat === "history") return "mood-history";
    if (cat === "chemistry") return "mood-chemistry";
    return "mood-anatomy";
  }

  function createExpCard(exp, idx) {
    const card = document.createElement("button");
    const mood = moodForCategory(exp.category, exp.status);
    card.className = "exp-card vx-media-card " + mood;
    const t = loc(exp, "title");
    const d = loc(exp, "desc");
    const num = typeof idx === "number" ? String(idx + 1).padStart(2, "0") + " / " : "";
    card.setAttribute("aria-label", t + " — " + exp.subject + ", " + (exp.status === "live" ? "Live experience" : "Planned module"));
    card.innerHTML = `
      <div class="exp-card-top">
        <span class="vx-media-eyebrow">${num}${exp.subject.toUpperCase()}</span>
        <span class="badge ${exp.status === "live" ? "badge-live" : "badge-planned"}">${exp.status === "live" ? "Live" : "Planned"}</span>
      </div>
      <div class="vx-media-foot">
        <div class="vx-media-copy">
          <h3>${t}</h3>
          <p>${d}</p>
          <span class="vx-media-meta"><svg class="ic ic-sm" style="width:13px;height:13px"><use href="#i-clock"/></svg>${exp.estTime || exp.meta}</span>
        </div>
        <span class="circle-action" aria-hidden="true"><svg class="ic ic-sm"><use href="#i-arrow-r"/></svg></span>
      </div>
    `;
    card.addEventListener("click", () => {
      if (exp.status === "live") navigate("detail", { expId: exp.id });
      else showPlannedPreview(exp);
    });
    return card;
  }

  function renderHub() {
    const filterBar = $("exploreFilters");
    const filters = [
      { id: "all", label: "All subjects" },
      { id: "science", label: "Science" },
      { id: "history", label: "History" }
    ];
    if (filterBar) {
      filterBar.innerHTML = "";
      filters.forEach((f) => {
        const b = document.createElement("button");
        b.className = "chip" + (exploreFilter === f.id ? " active" : "");
        b.textContent = f.label;
        b.addEventListener("click", () => {
          exploreFilter = f.id;
          feedback("select", "select");
          renderHub();
        });
        filterBar.appendChild(b);
      });
    }

    const liveContainer = $("hubLiveModules");
    if (liveContainer) {
      liveContainer.innerHTML = "";
      const liveList = experiences.filter((e) => {
        if (e.status !== "live") return false;
        if (exploreFilter === "science") return e.category !== "history";
        if (exploreFilter === "history") return e.category === "history";
        return true;
      });
      liveList.forEach((exp, i) => {
        const mood = moodForCategory(exp.category, exp.status);
        const card = document.createElement("button");
        card.className = "vx-media-card " + mood;
        card.innerHTML = `
          <span class="vx-media-eyebrow">${String(i + 1).padStart(2, "0")} / SUBJECT</span>
          <div class="vx-media-foot">
            <div class="vx-media-copy">
              <h3>${exp.subject}</h3>
              <p>${loc(exp, "title")} · ${loc(exp, "desc")}</p>
            </div>
            <span class="circle-action" aria-hidden="true"><svg class="ic ic-sm"><use href="#i-arrow-ur"/></svg></span>
          </div>
        `;
        card.addEventListener("click", () => navigate("detail", { expId: exp.id }));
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
      { id: "history", label: "History" },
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
      const matchText = !q || (e.title + " " + (e.titleHi || "") + " " + e.desc + " " + (e.descHi || "") + " " + e.subject).toLowerCase().includes(q);
      return matchCat && matchText;
    });

    if ($("libraryTotalCount")) {
      $("libraryTotalCount").textContent = String(list.length).padStart(2, "0") + " TOTAL";
    }
    const grid = $("libraryGrid");
    grid.innerHTML = "";
    list.forEach((exp, idx) => grid.appendChild(createExpCard(exp, idx)));
    $("libraryEmpty").classList.toggle("hide", list.length > 0);
  }

  $("librarySearch").addEventListener("input", (e) => {
    libraryQuery = e.target.value;
    renderLibrary();
  });

  function renderDetail() {
    syncNarrationLanguageControls();
    const meta = activeExpMeta();
    const def = activeExpDef();
    const stages = getStagesFor(activeExpId);
    const seen = getSeenSet(activeExpId);
    const expIdx = Math.max(0, experiences.findIndex((e) => e.id === activeExpId));

    const band = $("detailHeroBand");
    if (band) band.className = "detail-hero-band " + moodForCategory(meta.category, meta.status);
    if ($("detailBadge")) $("detailBadge").textContent = "EXPEDITION " + String(expIdx + 1).padStart(2, "0");
    if ($("detailEyebrow")) $("detailEyebrow").textContent = (meta.eyebrow || (meta.subject + " / " + meta.category)).toUpperCase();
    if ($("detailTitle")) $("detailTitle").textContent = loc(meta, "title");
    if ($("detailHeroSub")) $("detailHeroSub").textContent = meta.badge || meta.subject;
    if ($("detailDesc")) $("detailDesc").textContent = loc(meta, "desc");
    if ($("detailSpec1Label")) $("detailSpec1Label").textContent = meta.compLabel || "Components";
    if ($("detailSpec1Val")) $("detailSpec1Val").textContent = meta.compVal || (def && def.structures ? def.structures.length + " groups" : "3D");
    $("detailLessonCount").textContent = stages.length >= 8 ? "Intermediate" : "Introductory";
    if ($("detailSpec3Val")) $("detailSpec3Val").textContent = meta.estTime || "10 min";
    $("detailProgressMeta").textContent = seen.size + " of " + stages.length + " explored";

    const bmBtn = $("detailBookmarkBtn");
    if (bmBtn) {
      const saved = bookmarkedIds.has(activeExpId);
      bmBtn.style.color = saved ? "var(--accent)" : "";
      bmBtn.style.borderColor = saved ? "var(--accent-line)" : "";
    }

    const dLang = $("detailNarrLangCtrl");
    if (dLang) {
      dLang.querySelectorAll(".opt-tile").forEach((b) => {
        const active = b.dataset.val === prefs.narrationLanguage;
        b.classList.toggle("active", active);
        const base = b.dataset.val === "hi" ? "हिन्दी · Hindi" : "English";
        b.textContent = active ? "✓ " + base : base;
      });
    }

    const list = $("detailSyllabusList");
    list.innerHTML = "";
    stages.forEach((l, i) => {
      const done = seen.has(i);
      const b = document.createElement("button");
      b.className = "list-row";
      b.innerHTML = `
        <span class="step-num" style="${done ? "background:var(--ok-soft);color:var(--ok)" : ""}">${done ? "✓" : String(i + 1).padStart(2, "0")}</span>
        <div class="list-row-main"><strong>${loc(l, "title")}</strong><small>${loc(l, "key")}</small></div>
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

  function renderPrep(opts) {
    syncNarrationLanguageControls();
    if (opts && opts.viewMode) prepViewMode = opts.viewMode === "vr" ? "vr" : "phone";
    const meta = activeExpMeta();
    const expIdx = Math.max(0, experiences.findIndex((e) => e.id === activeExpId));
    if ($("prepEyebrow")) $("prepEyebrow").textContent = "PRE-FLIGHT / " + loc(meta, "title").toUpperCase();
    if ($("prepCardMeta")) $("prepCardMeta").textContent = "EXPEDITION " + String(expIdx + 1).padStart(2, "0");
    if ($("prepCardTitle")) $("prepCardTitle").textContent = loc(meta, "title");
    if ($("prepCardDur")) $("prepCardDur").textContent = (meta.estTime || "12 min") + " · Interactive 3D";
    const th = $("prepThumb");
    if (th) th.className = "vx-continue-thumb " + moodForCategory(meta.category, meta.status);
    const thIc = $("prepThumbIcon");
    if (thIc) thIc.setAttribute("href", "#" + (meta.icon || "i-orbit"));

    const qCtrl = $("prepQualityCtrl");
    if (qCtrl) {
      const curQ = prefs.qualityTier === "ultra" ? "high" : prefs.qualityTier;
      qCtrl.querySelectorAll(".opt-tile").forEach((b) => {
        const active = b.dataset.val === curQ;
        b.classList.toggle("active", active);
        const lbl = b.dataset.val === "low" ? "Battery saver" : b.dataset.val === "high" ? "High" : "Balanced";
        b.textContent = active ? "✓ " + lbl : lbl;
      });
    }
    const nCtrl = $("prepNarrLangCtrl");
    if (nCtrl) {
      nCtrl.querySelectorAll(".opt-tile").forEach((b) => {
        const active = b.dataset.val === prefs.narrationLanguage;
        b.classList.toggle("active", active);
        const lbl = b.dataset.val === "hi" ? "हिन्दी · Hindi" : "English";
        b.textContent = active ? "✓ " + lbl : lbl;
      });
    }
    const vCtrl = $("prepViewModeCtrl");
    if (vCtrl) {
      vCtrl.querySelectorAll(".opt-tile").forEach((b) => {
        b.classList.toggle("active", b.dataset.val === prepViewMode);
      });
    }
    const swCd = $("prepSwCountdown");
    if (swCd) swCd.setAttribute("aria-checked", String((prefs.vrCountdownSec || 6) > 0));
    if ($("prepCountdownNote")) {
      $("prepCountdownNote").textContent = (prefs.vrCountdownSec || 6) + " seconds to insert phone into headset";
    }
  }

  let progressExpId = null;
  function renderProgress() {
    if (!progressExpId || !experienceDefs[progressExpId]) progressExpId = activeExpId;

    // 06 · Weekly Time Bar Chart (persisted real usage; honest 0 min default)
    const weekly = readJson("vxWeeklyMinutes", [0, 0, 0, 0, 0, 0, 0]);
    const totalMin = weekly.reduce((acc, n) => acc + (Number(n) || 0), 0);
    const maxMin = Math.max(10, ...weekly.map((n) => Number(n) || 0));
    if ($("progressWeeklyTotal")) $("progressWeeklyTotal").textContent = totalMin + " min";
    if ($("progressWeeklyDelta")) $("progressWeeklyDelta").textContent = totalMin > 0 ? "Tracked locally" : "Start a lab to log time";
    const barsEl = $("progressWeeklyBars");
    if (barsEl) {
      barsEl.innerHTML = "";
      const labels = ["M", "T", "W", "T", "F", "S", "S"];
      const peakVal = Math.max(...weekly.map((n) => Number(n) || 0));
      labels.forEach((lbl, i) => {
        const val = Number(weekly[i]) || 0;
        const pct = val > 0 ? Math.max(12, Math.round((val / maxMin) * 100)) : 6;
        const col = document.createElement("div");
        col.className = "weekly-col";
        col.innerHTML = `<div class="weekly-track"><div class="weekly-fill ${val > 0 && val === peakVal ? "peak" : ""}" style="height:${pct}%"></div></div><span>${lbl}</span>`;
        barsEl.appendChild(col);
      });
    }

    // 06 · By subject progress bars
    const subjWrap = $("progressSubjectBars");
    if (subjWrap) {
      subjWrap.innerHTML = "";
      experiences.filter((e) => e.status === "live").forEach((exp) => {
        const st = getStagesFor(exp.id);
        const sn = getSeenSet(exp.id);
        const pct = st.length ? Math.round((sn.size / st.length) * 100) : 0;
        const row = document.createElement("div");
        row.className = "subj-bar-row";
        row.innerHTML = `
          <div class="subj-bar-meta"><strong>${exp.subject}</strong><span>${sn.size} / ${st.length} stages</span></div>
          <div class="bar ${exp.category}"><i style="width:${pct}%"></i></div>
        `;
        subjWrap.appendChild(row);
      });
    }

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
        seenMap = { heart: [], blackhole: [], chemistry: [], hydaspes: [] };
        lastStageMap = { heart: 0, blackhole: 0, chemistry: 0, hydaspes: 0 };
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
    language: prefs.narrationLanguage,
    getBridge: bridge,
    getAudio: () => sound,
    resolveStageClip: (scriptText, playOpts) => {
      if (activeExpId !== "hydaspes") return null;
      const stages = getStagesFor("hydaspes");
      const requestedIndex = playOpts && Number.isInteger(playOpts.stageIndex) ? playOpts.stageIndex : -1;
      const script = String(scriptText || "").trim();
      const matchedIndex = requestedIndex >= 0 && requestedIndex < stages.length
        ? requestedIndex
        : stages.findIndex((stage) => String(stage.voice || "").trim() === script || String(stage.voiceHi || "").trim() === script);
      if (matchedIndex < 0 || matchedIndex >= stages.length) return null;
      return "audio/hydaspes/hyd-" + String(matchedIndex + 1).padStart(2, "0") + ".ogg";
    },
    onState(st) {
      const playing = st.status === "playing";
      const paused = st.status === "paused";
      const lbl = $("speakLabel");
      const btn = $("speakBtn");
      const use = btn ? btn.querySelector("use") : null;
      const isUiHi = prefs.uiLanguage === "hi";
      const isNarrHi = prefs.narrationLanguage === "hi";
      if (lbl) lbl.textContent = playing ? (isUiHi ? "रोकें" : "Pause") : paused ? (isUiHi ? "जारी" : "Resume") : (isUiHi ? "सुनें" : "Narrate");
      if (use) use.setAttribute("href", playing ? "#i-pause" : "#i-play");
      if ($("narrationStatus")) $("narrationStatus").textContent = st.message || (playing ? (isNarrHi ? "बोल रहा है…" : "Narrating…") : (isUiHi ? "ऑडियो गाइड तैयार" : "Audio guide ready"));
      updateNarrationPreview(activeExpId !== "hydaspes" && (playing || paused) && st.currentSentence
        ? ((isNarrHi ? "वाक्य " : "Sentence ") + (st.sentenceIndex + 1) + "/" + st.totalSentences + ": " + st.currentSentence)
        : "");
    },
    onCaption(cap) {
      const vrEl = $("vrCaption");
      const liveEl = $("labLiveCaption");
      const def = activeExpDef();
      if (activeExpId === "hydaspes" || (def && def.captionFree === true)) {
        if (vrEl) { vrEl.classList.remove("show"); vrEl.style.display = "none"; }
        if (liveEl) { liveEl.classList.add("hide"); liveEl.style.display = "none"; }
        return;
      }
      if (vrEl) vrEl.style.display = "";
      if (liveEl) liveEl.style.display = "";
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

  if (runtime && typeof runtime.setNarrationAdapter === "function") runtime.setNarrationAdapter(narration);
  if (runtime && typeof runtime.setAudioAdapter === "function") runtime.setAudioAdapter(sound);

  function speakText(text) {
    if (!narration) return;
    narration.setSpeed(prefs.voiceRate);
    narration.setVolume(prefs.muted ? 0 : prefs.voiceVolume);
    if (activeExpId === "hydaspes") {
      const stage = getStagesFor("hydaspes")[getStageIndex("hydaspes")];
      const caption = stage && stage.voice ? stage.voice : String(text || "");
      const clip = "audio/hydaspes/hyd-" + String(getStageIndex("hydaspes") + 1).padStart(2, "0") + ".ogg";
      narration.playClip(clip, caption);
      return;
    }
    narration.setLanguage(prefs.narrationLanguage);
    if (prefs.voiceName) narration.setVoice(prefs.voiceName);
    narration.play(text);
  }

  function stopVoice() {
    if (narration) narration.stop();
  }

  function setUiLanguage(nextLang) {
    const lang = nextLang === "hi" ? "hi" : "en";
    if (prefs.uiLanguage === lang) return;
    prefs.uiLanguage = lang;
    savePrefs();
    if (currentView === "home") renderHome();
    if (currentView === "hub") renderHub();
    if (currentView === "library") renderLibrary();
    if (currentView === "detail") renderDetail();
    if (currentView === "lab") {
      if (runtime && typeof runtime.setLanguage === "function") runtime.setLanguage(lang);
      renderLesson({ preserveTimeline: true, preserveNarration: true });
      renderStructures();
      renderBloodRoute();
      updateTelemetryTiles();
    }
    showToast(lang === "hi" ? "इंटरफ़ेस भाषा: हिन्दी (वर्णन अपरिवर्तित)" : "Interface language: English (narration unchanged)");
    feedback("select", "select");
  }

  function setNarrationLanguage(nextLang) {
    if (activeExpId === "hydaspes") {
      syncNarrationLanguageControls();
      return;
    }
    const lang = nextLang === "hi" ? "hi" : "en";
    if (prefs.narrationLanguage === lang) return;
    stopVoice();
    prefs.narrationLanguage = lang;
    savePrefs();
    populateVoiceSelect();
    if (runtime && typeof runtime.setNarrationLanguage === "function") runtime.setNarrationLanguage(lang);
    if (currentView === "lab" && narration) {
      const stages = getStagesFor(activeExpId);
      const cur = stages[getStageIndex(activeExpId)];
      if (cur) narration.load(narrationLoc(cur, "voice"), 0);
    }
    showToast(lang === "hi" ? "वर्णन भाषा: हिन्दी (इंटरफ़ेस अपरिवर्तित)" : "Narration language: English (UI unchanged)");
    feedback("select", "select");
  }

  window.onSpeechStart = () => {
    if ($("narrationStatus")) $("narrationStatus").textContent = prefs.narrationLanguage === "hi" ? "आवाज़ सक्रिय" : "Native voice speaking";
  };
  window.onSpeechError = (msg) => {
    if ($("narrationStatus")) $("narrationStatus").textContent = msg || "Caption sync mode active";
    if (narration && typeof narration.handleNativeError === "function") narration.handleNativeError(msg);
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
    sel.innerHTML = '<option value="">System default (' + (prefs.narrationLanguage === "hi" ? "हिन्दी" : "English") + ")</option>";
    voices.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.name;
      const tag = (v.language === "hi" || String(v.locale || "").startsWith("hi")) ? "[HI] " : "[EN] ";
      opt.textContent = tag + v.name + (v.locale ? " (" + v.locale + ")" : "");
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
    syncNarrationLanguageControls();
    const syncSeg = (sel, activeVal) => {
      document.querySelectorAll(sel).forEach((b) => {
        const on = b.dataset.val === String(activeVal);
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    };
    syncSeg("#setThemeCtrl button", prefs.theme);
    syncSeg("#setLangCtrl button", prefs.uiLanguage || "en");
    syncSeg("#setNarrLangCtrl button", prefs.narrationLanguage || "en");
    syncSeg("#setScaleCtrl button", prefs.textScale);
    syncSeg("#setBackdropCtrl button", prefs.labBackdrop);
    syncSeg("#setVrCapCtrl button", prefs.vrCaptionSize);
    syncSeg("#setVrCountdownCtrl button", prefs.vrCountdownSec || 6);
    syncSeg("#setQualityCtrl button", resolveQualityTier());

    $("swContrast").setAttribute("aria-checked", String(prefs.highContrast));
    if ($("swMuteAudio")) $("swMuteAudio").setAttribute("aria-checked", String(!!prefs.muted));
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
    const hiAvail = deviceState.hasHindiTts || (narration && narration.hasHindiVoice && narration.hasHindiVoice());
    const ttsTxt = deviceState.ttsReady
      ? (hiAvail ? "EN + HI voices ready" : "EN voice ready · HI synced captions fallback")
      : "Synced caption fallback active";
    const vibTxt = deviceState.hasVibrator ? (deviceState.systemHaptics ? "Haptics supported" : "Disabled in Android settings") : "No vibrator reported";
    $("aboutCapabilities").textContent = sensorTxt + " · " + ttsTxt + " · " + vibTxt + (deviceState.sdkInt ? " · API " + deviceState.sdkInt : "");
    if ($("uiLangNote")) {
      $("uiLangNote").textContent = prefs.uiLanguage === "hi"
        ? "हिन्दी इंटरफ़ेस, बटन व पाठ (वर्णन भाषा अलग)"
        : "Buttons, navigation, labels & on-screen lesson text";
    }
    if ($("langDeviceNote")) {
      $("langDeviceNote").textContent = prefs.narrationLanguage === "hi"
        ? (hiAvail ? "हिन्दी आवाज़ व सिंक्ड कैप्शन सक्रिय (UI से स्वतंत्र)" : "हिन्दी कैप्शन फ़ॉलबैक सक्रिय (TTS उपलब्ध न होने पर)")
        : "English speech & synced captions (independent of UI)";
    }
    $("hapticDeviceNote").textContent = !deviceState.systemHaptics ? "Turned off in Android system settings" : deviceState.hasVibrator ? "Tactile confirmation on key actions" : "Not supported on this device/browser";
    $("motionDeviceNote").textContent = deviceState.reducedMotion ? "OS reduced-motion preference active" : "Simplifies transitions across the app";
    $("sfxStatusNote").textContent = prefs.muted ? "All audio muted" : deviceState.ringerNormal === false ? "Device ringer muted/vibrate — audio silenced" : "Subtle harmonic cues; ducks during voice";
    if ($("qualityDeviceNote")) {
      const resolved = resolveQualityTier();
      $("qualityDeviceNote").textContent = "Active preset: " + resolved + (deviceState.lowRamDevice ? " (low-RAM device detected)" : "");
    }
    if ($("narrationMeta")) {
      const uiTag = prefs.uiLanguage === "hi" ? "UI:हिं" : "UI:EN";
      const narrTag = prefs.narrationLanguage === "hi" ? "Voice:हिन्दी" : "Voice:EN";
      $("narrationMeta").textContent = narrTag + " · " + uiTag + " · " + (deviceState.ttsReady ? "TTS " : "Captions ") + prefs.voiceRate.toFixed(2) + "×";
    }
  }

  bindSegMini("setThemeCtrl", () => prefs.theme, (v) => { prefs.theme = v; showToast(v === "light" ? "Atlas Light theme" : "Obsidian Dark theme"); });
  bindSegMini("setVrCountdownCtrl", () => prefs.vrCountdownSec, (v) => {
    prefs.vrCountdownSec = Math.max(5, Math.min(15, Number(v) || 12));
    if (vrFlow) vrFlow.setCountdownSec(prefs.vrCountdownSec);
    showToast("VR countdown: " + prefs.vrCountdownSec + "s");
  });
  if ($("setLangCtrl")) {
    $("setLangCtrl").querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => setUiLanguage(b.dataset.val));
    });
  }
  if ($("setNarrLangCtrl")) {
    $("setNarrLangCtrl").querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => setNarrationLanguage(b.dataset.val));
    });
  }
  if ($("quickLangBtn")) {
    $("quickLangBtn").addEventListener("click", () => setUiLanguage(prefs.uiLanguage === "hi" ? "en" : "hi"));
  }
  document.querySelectorAll("#labLangCtrl button").forEach((b) => {
    b.addEventListener("click", () => setNarrationLanguage(b.dataset.lang));
  });
  document.querySelectorAll("#labVoiceSpeedCtrl button").forEach((b) => {
    b.addEventListener("click", () => {
      prefs.voiceRate = Number(b.dataset.rate) || 1.0;
      savePrefs();
      feedback("select", "tap");
    });
  });
  if ($("labMuteBtn")) {
    $("labMuteBtn").addEventListener("click", () => {
      prefs.muted = !prefs.muted;
      if (prefs.muted) stopVoice();
      savePrefs();
      showToast(prefs.muted ? "Audio muted" : "Audio unmuted");
      feedback("tap", "tap");
    });
  }

  bindSegMini("setScaleCtrl", () => prefs.textScale, (v) => { prefs.textScale = v; });
  bindSegMini("setBackdropCtrl", () => prefs.labBackdrop, (v) => { prefs.labBackdrop = v; });
  bindSegMini("setVrCapCtrl", () => prefs.vrCaptionSize, (v) => { prefs.vrCaptionSize = v; });
  bindSegMini("setQualityCtrl", () => prefs.qualityTier, (v) => { prefs.qualityTier = v; showToast("Quality preset: " + resolveQualityTier()); });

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
  bindSwitch("swMuteAudio", "muted", (m) => { if (m) stopVoice(); });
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
    if (!prefs.sfxEnabled || prefs.muted) showToast("Unmute & enable Sound Effects first");
    else sound.play("lessonDone");
  });
  $("testVoiceBtn").addEventListener("click", () => {
    speakText(prefs.narrationLanguage === "hi"
      ? "वेक्सेडस में आपका स्वागत है। यह आवाज़ आपकी चुनी हुई गति से चल रही है।"
      : "Welcome to Vexedus. Narration is tuned to your preferred speed.");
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
  $("detailStartLab").addEventListener("click", () => navigate("prep", { viewMode: "phone" }));
  $("detailStartStudy").addEventListener("click", () => navigate("lab", { studyOnly: true }));
  $("detailStartVr").addEventListener("click", () => navigate("prep", { viewMode: "vr" }));
  if ($("detailStartQuiz")) $("detailStartQuiz").addEventListener("click", () => navigate("quiz", { fresh: true }));
  if ($("progressTakeQuizBtn")) $("progressTakeQuizBtn").addEventListener("click", () => navigate("quiz", { fresh: true, expId: progressExpId || activeExpId }));

  if ($("detailBookmarkBtn")) {
    $("detailBookmarkBtn").addEventListener("click", () => {
      if (bookmarkedIds.has(activeExpId)) {
        bookmarkedIds.delete(activeExpId);
        showToast("Removed from saved");
      } else {
        bookmarkedIds.add(activeExpId);
        showToast("Saved to your list", "ok");
      }
      localStorage.setItem("vxBookmarks", JSON.stringify(Array.from(bookmarkedIds)));
      feedback("select", "select");
      renderDetail();
    });
  }
  if ($("detailNarrLangCtrl")) {
    $("detailNarrLangCtrl").querySelectorAll(".opt-tile").forEach((b) => {
      b.addEventListener("click", () => {
        prefs.narrationLanguage = b.dataset.val === "hi" ? "hi" : "en";
        savePrefs();
        applyPrefs();
        feedback("select", "select");
        renderDetail();
      });
    });
  }
  if ($("prepQualityCtrl")) {
    $("prepQualityCtrl").querySelectorAll(".opt-tile").forEach((b) => {
      b.addEventListener("click", () => {
        prefs.qualityTier = b.dataset.val || "medium";
        savePrefs();
        applyPrefs();
        feedback("select", "select");
        renderPrep();
      });
    });
  }
  if ($("prepNarrLangCtrl")) {
    $("prepNarrLangCtrl").querySelectorAll(".opt-tile").forEach((b) => {
      b.addEventListener("click", () => {
        prefs.narrationLanguage = b.dataset.val === "hi" ? "hi" : "en";
        savePrefs();
        applyPrefs();
        feedback("select", "select");
        renderPrep();
      });
    });
  }
  if ($("prepViewModeCtrl")) {
    $("prepViewModeCtrl").querySelectorAll(".opt-tile").forEach((b) => {
      b.addEventListener("click", () => {
        prepViewMode = b.dataset.val === "vr" ? "vr" : "phone";
        feedback("select", "select");
        renderPrep();
      });
    });
  }
  if ($("prepSwCountdown")) {
    $("prepSwCountdown").addEventListener("click", () => {
      prefs.vrCountdownSec = (prefs.vrCountdownSec || 6) >= 8 ? 5 : 8;
      savePrefs();
      feedback("toggleOn", "tap");
      renderPrep();
    });
  }
  if ($("prepLaunchBtn")) {
    $("prepLaunchBtn").addEventListener("click", () => {
      navigate("lab", prepViewMode === "vr" ? { enterVr: true } : undefined);
    });
  }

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
    $("inspectTitle").textContent = loc(hit.meta, "title") || hit.entityId;
    $("inspectSummary").textContent = loc(hit.meta, "summary") || (prefs.uiLanguage === "hi" ? "चयनित 3D घटक।" : "Selected interactive 3D component.");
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
    const isHyd = activeExpId === "hydaspes";
    const isHi = prefs.uiLanguage === "hi";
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
    } else if (isHyd) {
      if ($("flowBtnText")) $("flowBtnText").textContent = "Map";
      const hydP = runtime && runtime.simManager ? runtime.simManager.getParams("hydaspes") : null;
      toggle("flowBtn", !!(hydP && hydP.strategicMap));
      if ($("beatBtnText")) $("beatBtnText").textContent = pausedTimeline ? "Paused" : "Animate";
      toggle("beatBtn", !pausedTimeline);
    } else {
      if ($("flowBtnText")) $("flowBtnText").textContent = "Chamber";
      toggle("flowBtn", chemReactionActive);
      if ($("beatBtnText")) $("beatBtnText").textContent = pausedTimeline ? "Paused" : "Animate";
      toggle("beatBtn", !pausedTimeline);
    }

    if ($("speedBtnText")) $("speedBtnText").textContent = TIMELINE_SPEEDS[timelineSpeedIdx].toFixed(1) + "×";

    const darkEnv = isBh || isHyd;
    const isLight = prefs.labBackdrop === "light";
    if ($("backdropBtn")) $("backdropBtn").disabled = darkEnv;
    toggle("backdropBtn", !isLight || darkEnv);
    if ($("backdropBtnText")) {
      $("backdropBtnText").textContent = isBh ? "Space" : (isHyd ? "Valley" : (isLight ? "Clinical" : "Slate"));
    }

    const touring = !!(runtime && typeof runtime.isTourPlaying === "function" && runtime.isTourPlaying());
    toggle("tourBtn", touring);
    if ($("tourBtnText")) $("tourBtnText").textContent = touring ? (isHi ? "रोकें" : "Stop") : (isHi ? "टूर" : "Tour");

    const allowFly = isBh || isHyd;
    const flyEl = $("freeFlyBtn");
    if (flyEl) {
      flyEl.classList.toggle("hide", !allowFly);
      toggle("freeFlyBtn", !!(allowFly && runtime && typeof runtime.isFreeFly === "function" && runtime.isFreeFly()));
    }
    toggle("labMuteBtn", !!prefs.muted);
    if ($("labMuteBtn")) $("labMuteBtn").setAttribute("aria-label", prefs.muted ? "Unmute audio" : "Mute audio");
  }

  function renderLegend() {
    const bar = $("labLegendBar");
    const def = activeExpDef();
    if (!bar || !def || !Array.isArray(def.legend)) return;
    bar.innerHTML = def.legend.map((it) => `<span><i class="dot" style="background:${it.color}"></i>${loc(it, "label")}</span>`).join("");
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

  function renderLesson(opts) {
    syncNarrationLanguageControls();
    const stages = getStagesFor(activeExpId);
    if (!stages.length) return;
    const isHi = prefs.uiLanguage === "hi";
    const stageIdx = getStageIndex(activeExpId);
    const l = stages[stageIdx];
    const vrCaptionEl = $("vrCaption");
    const liveCaptionEl = $("labLiveCaption");
    const hideHydaspesCaptions = activeExpId === "hydaspes";
    if (vrCaptionEl) { vrCaptionEl.classList.remove("show"); vrCaptionEl.style.display = hideHydaspesCaptions ? "none" : ""; }
    if (liveCaptionEl) { liveCaptionEl.classList.add("hide"); liveCaptionEl.style.display = hideHydaspesCaptions ? "none" : ""; }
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

    $("labLessonMeta").textContent = activeExpMeta().subject.toUpperCase() + (isHi ? ` · चरण ${stageIdx + 1} / ${stages.length}` : ` · STAGE ${stageIdx + 1} OF ${stages.length}`);
    $("labLessonHeader").textContent = loc(l, "title");
    $("lessonCount").textContent = isHi ? `चरण ${stageIdx + 1} / ${stages.length}` : `STAGE ${stageIdx + 1} OF ${stages.length}`;
    $("lessonTitle").textContent = loc(l, "title");
    $("lessonText").textContent = loc(l, "text");
    $("lessonKey").textContent = loc(l, "key");
    $("prevLessonBtn").disabled = stageIdx === 0;
    $("prevLessonBtn").innerHTML = '<svg class="ic ic-sm"><use href="#i-back"/></svg> ' + (isHi ? "पिछला" : "Previous");
    $("nextLessonBtn").innerHTML = stageIdx === stages.length - 1
      ? (isHi ? 'ज्ञान परीक्षा <svg class="ic ic-sm"><use href="#i-arrow-r"/></svg>' : 'Knowledge Check <svg class="ic ic-sm"><use href="#i-arrow-r"/></svg>')
      : (isHi ? 'अगला चरण <svg class="ic ic-sm"><use href="#i-next"/></svg>' : 'Next Stage <svg class="ic ic-sm"><use href="#i-next"/></svg>');

    if ($("labUpdateBtn")) $("labUpdateBtn").classList.toggle("hide", activeExpId !== "heart");

    if (prevCount < stages.length && seen.size === stages.length) {
      showToast(isHi ? `सभी ${stages.length} चरण पूरे हुए` : `All ${stages.length} stages explored`, "ok");
      feedback("lessonDone", "complete");
    }

    const expDef = activeExpDef();
    if ($("labAttribution") && expDef && expDef.scientificDisclosure) {
      $("labAttribution").textContent = loc(expDef.scientificDisclosure, "summary") || expDef.scientificDisclosure.summary;
    }
    renderLegend();

    if (narration && !(opts && opts.preserveNarration)) {
      narration.load(narrationLoc(l, "voice"), 0);
      if ($("narrationMeta")) $("narrationMeta").textContent = activeExpId === "hydaspes" ? "ElevenLabs · Roman Hinglish" : "Sentence narration engine";
    }

    if (runtime && runtime.getActiveExperience() && runtime.getActiveExperience().id === activeExpId) {
      if (!(opts && opts.preserveTimeline)) {
        runtime.timeline.goToStage(stageIdx);
      }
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
    const isHi = prefs.uiLanguage === "hi";
    const list = (def && Array.isArray(def.structures)) ? def.structures : [];
    box.innerHTML = "";
    if (!list.length) return;
    const compPrefix = isHi ? "घटक: " : "Components: ";

    list.forEach((s, i) => {
      const b = document.createElement("button");
      b.textContent = loc(s, "name");
      b.className = "chip" + ((activeStructureIdx === i || (activeStructureIdx === -1 && i === 0)) ? " active" : "");
      b.addEventListener("click", () => {
        activeStructureIdx = i;
        activeRouteIdx = -1;
        clearInspectedEntity();
        box.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        $("structureTitle").textContent = loc(s, "name");
        $("structureText").textContent = loc(s, "desc");
        $("structurePartsMeta").textContent = compPrefix + s.parts.join(", ");

        const stageIdx = getStageIndex(activeExpId);
        const curStage = getStagesFor(activeExpId)[stageIdx];
        if (runtime) {
          runtime.setAutoRotate(false);
          const ctx = runtime.getActiveContext();
          const useCustomFocus = !!(ctx && typeof ctx.focusStructureSpec === "function" && s.camPos);
          const pose = useCustomFocus
            ? null
            : { pos: [0, 0.14, s.dist || 4.2], target: [0, 0, 0], rotY: s.rot ? s.rot[0] : 0, rotX: s.rot ? s.rot[1] : 0 };
          runtime.setSelectedEntities(
            i === 0 ? [] : s.parts,
            !!s.cut,
            i === 0 ? (curStage ? curStage.labels : s.parts) : s.parts,
            pose
          );
          if (useCustomFocus) ctx.focusStructureSpec(s);
          if (activeExpId === "heart") {
            if (ctx && typeof ctx.setThoraxVisible === "function") ctx.setThoraxVisible(false);
          }
          if (activeExpId === "chemistry") {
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
    $("structureTitle").textContent = loc(cur, "name");
    $("structureText").textContent = loc(cur, "desc");
    $("structurePartsMeta").textContent = compPrefix + cur.parts.join(", ");
  }

  function renderBloodRoute() {
    const list = $("bloodRouteList");
    const def = activeExpDef();
    const isHi = prefs.uiLanguage === "hi";
    const isHeartRoute = activeExpId === "heart" && def && Array.isArray(def.bloodRoute);
    if ($("labRouteTabBtn")) $("labRouteTabBtn").textContent = isHeartRoute ? (isHi ? "रक्त प्रवाह" : "Blood Route") : (isHi ? "निर्देशित पथ" : "Guided Path");
    if ($("routeTabHint")) {
      $("routeTabHint").textContent = isHeartRoute
        ? (isHi ? "रक्त परिसंचरण पथ पर किसी भी चरण पर टैप कर उस हिस्से को 3D में देखें।" : "Tap any step to highlight that chamber or vessel along the blood-flow circuit.")
        : (isHi ? "सीधे उस चरण पर 3D दृश्य और व्याख्या ले जाने के लिए टैप करें।" : "Tap any guided camera bookmark to jump the viewport and explanation there.");
    }
    list.innerHTML = "";

    if (isHeartRoute) {
      def.bloodRoute.forEach((st, i) => {
        const b = document.createElement("button");
        b.className = "route-step" + (activeRouteIdx === i ? " active" : "");
        b.innerHTML = `<span class="route-dot" style="background:${st.color}"></span><div><strong>${i + 1}. ${loc(st, "title")}</strong><small>${loc(st, "desc")}</small></div>`;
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
        b.innerHTML = `<span class="route-dot" style="background:var(--accent)"></span><div><strong>${i + 1}. ${loc(st, "title")}</strong><small>${loc(st, "key")}</small></div>`;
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

  let lastTelemetryHtml = "";
  function updateTelemetryTiles() {
    const grid = $("expTelemetryGrid");
    if (!grid || !runtime) return;
    const ctx = runtime.getActiveContext();
    if (!ctx || typeof ctx.getTelemetryReadout !== "function") return;
    const items = ctx.getTelemetryReadout();
    if (!Array.isArray(items) || !items.length) return;
    const nextHtml = items.map((t) => `<div class="telemetry-tile"><span>${t.label}</span><strong>${t.value}</strong></div>`).join("");
    if (nextHtml !== lastTelemetryHtml) {
      lastTelemetryHtml = nextHtml;
      grid.innerHTML = nextHtml;
    }
  }

  function startTelemetryLoop() {
    if (telemetryTimer) clearInterval(telemetryTimer);
    telemetryTimer = setInterval(() => {
      if (currentView !== "lab") { clearInterval(telemetryTimer); telemetryTimer = 0; return; }
      updateTelemetryTiles();
    }, 260);
  }

  function updateHydaspesStrategicMap(progress, strategicOn) {
    const box = $("hydStrategicMapBox");
    if (!box) return;
    if (activeExpId !== "hydaspes") {
      box.classList.add("hide");
      box.innerHTML = "";
      return;
    }
    box.classList.remove("hide");
    const isHi = prefs.uiLanguage === "hi";
    const t = Math.max(0, Math.min(1, Number(progress || 0)));
    const pct = Math.round(t * 100);

    // Parametric marker tracks mapped to the 3D coordinate system
    const cavT = Math.max(0, Math.min(1, (t - 0.25) / 0.65));
    const cavX = 72 + cavT * 118 + (t > 0.72 ? (t - 0.72) * 140 : 0);
    const cavY = t < 0.35 ? 92 - (t / 0.35) * 60 : 32 + ((t - 0.35) / 0.65) * 64;
    const phxT = Math.max(0, Math.min(1, (t - 0.38) / 0.48));
    const phxX = 152 + phxT * 26;
    const phxY = 44 + phxT * 38;
    const cratX = t >= 0.78 ? 148 : 64;

    box.innerHTML =
      `<svg viewBox="0 0 320 168" role="img" aria-label="Battle of Hydaspes Strategic Map Schematic">` +
        `<rect x="0" y="0" width="112" height="168" fill="#1a2a24"/>` +
        `<rect x="148" y="0" width="38" height="168" fill="#2d241b"/>` +
        `<rect x="186" y="0" width="134" height="168" fill="#282b1d"/>` +
        `<path d="M126 0 C114 42, 146 84, 128 128 C118 148, 128 160, 126 168 L148 168 C150 154, 138 144, 148 126 C164 84, 136 42, 148 0 Z" fill="#175d85"/>` +
        `<ellipse cx="128" cy="28" rx="9" ry="11" fill="#3a4c32" stroke="#7fb3d5" stroke-width="0.9"/>` +
        `<path d="M68 90 C84 52, 100 32, 124 28 C142 25, 160 28, 174 36" fill="none" stroke="#60a5fa" stroke-width="1.8" stroke-dasharray="4 3" opacity="${t >= 0.22 ? "0.95" : "0.35"}"/>` +
        `<path d="M178 40 C208 48, 224 72, 232 98" fill="none" stroke="#60a5fa" stroke-width="1.6" stroke-dasharray="3 2" opacity="${t >= 0.55 ? "0.92" : "0.22"}"/>` +
        `<rect x="${cratX - 10}" y="94" width="20" height="12" rx="2" fill="#2563eb" stroke="#bfdbfe" stroke-width="1"/>` +
        `<rect x="${phxX - 16}" y="${phxY - 6}" width="32" height="12" rx="2" fill="#3b82f6" stroke="#dbeafe" stroke-width="1"/>` +
        `<circle cx="${Math.min(256, cavX)}" cy="${cavY}" r="6.5" fill="#60a5fa" stroke="#ffffff" stroke-width="1.2"/>` +
        `<rect x="196" y="84" width="28" height="34" rx="4" fill="#d97706" stroke="#fde68a" stroke-width="1.2"/>` +
        `<circle cx="204" cy="64" r="5" fill="#fbbf24" opacity="${t > 0.65 ? "0.55" : "0.95"}"/>` +
        `<circle cx="204" cy="134" r="5" fill="#fbbf24" opacity="${t > 0.65 ? "0.55" : "0.95"}"/>` +
        `<text x="10" y="16" fill="#93c5fd" font-size="9" font-weight="700">${isHi ? "पश्चिमी तट (शिविर)" : "WEST BANK (CAMP)"}</text>` +
        `<text x="194" y="16" fill="#fcd34d" font-size="9" font-weight="700">${isHi ? "पूर्वी मैदान (पौरव)" : "EASTERN PLAIN (PORUS)"}</text>` +
        `<text x="139" y="156" fill="#7dd3fc" font-size="8.5" text-anchor="middle">${isHi ? "झेलम" : "Jhelum"}</text>` +
        `<text x="128" y="18" fill="#cbd5e1" font-size="8" text-anchor="middle">${isHi ? "ऊपरी द्वीप" : "Crossing Island"}</text>` +
        `<text x="210" y="104" fill="#fffbeb" font-size="8" font-weight="700" text-anchor="middle">${isHi ? "गज-दल" : "Elephants"}</text>` +
      `</svg>` +
      `<div class="strategic-map-cap">${isHi
        ? `रणनीतिक मानचित्र आरेख · ${pct}% · ${strategicOn ? "3D ऊपर से दृश्य सक्रिय" : "नीचे टॉगल या डॉक से 3D मानचित्र चुनें"}`
        : `Strategic Map Schematic · ${pct}% · ${strategicOn ? "3D Overhead View active" : "Toggle Strategic Map below or in Dock for overhead 3D framing"}`
      }</div>`;
  }

  function renderExperimentPanel() {
    const def = activeExpDef();
    const sim = def ? def.simulation : null;
    const controlsBox = $("expControls");
    const trialBox = $("expTrialBox");
    const disc = $("expDisclosure");
    if (!sim || !controlsBox) return;
    const isHi = prefs.uiLanguage === "hi";

    if ($("expSimEyebrow")) $("expSimEyebrow").textContent = activeExpMeta().subject.toUpperCase() + (isHi ? " · वर्चुअल लैब" : " · VIRTUAL LAB");
    if ($("expSimTitle")) $("expSimTitle").textContent = loc(sim, "title") || (isHi ? "सिमुलेशन चर" : "Simulation Variables");
    if (disc && def.scientificDisclosure) disc.textContent = loc(def.scientificDisclosure, "summary") || def.scientificDisclosure.summary;

    controlsBox.innerHTML = "";
    const curParams = runtime ? runtime.simManager.getParams(sim.id) : {};
    updateHydaspesStrategicMap(curParams.timelineProgress, !!curParams.strategicMap);

    Object.keys(sim.params || {}).forEach((key) => {
      const cfg = sim.params[key];
      const val = typeof curParams[key] !== "undefined" ? curParams[key] : cfg.default;
      const cfgLabel = loc(cfg, "label") || key;
      const row = document.createElement("div");
      row.className = "exp-control-row";

      if (cfg.type === "select") {
        row.innerHTML = `<div class="exp-control-head"><span>${cfgLabel}</span></div>`;
        const sel = document.createElement("select");
        sel.className = "exp-select";
        sel.setAttribute("aria-label", cfgLabel);
        (cfg.options || []).forEach((o) => {
          const opt = document.createElement("option");
          opt.value = o.value;
          opt.textContent = loc(o, "label");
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
        lbl.textContent = cfgLabel;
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
          if (activeExpId === "hydaspes") {
            const p = runtime.simManager.getParams("hydaspes");
            updateHydaspesStrategicMap(p.timelineProgress, next);
          }
          syncToolButtons();
          updateTelemetryTiles();
          feedback(next ? "toggleOn" : "toggleOff", "toggle");
          const eng = activeNs(activeExpId);
          const cid = key === "catalyst" ? "chem.catalysis" : defaultConceptForExp(activeExpId);
          if (eng && cid) eng.observe({ conceptId: cid, activityId: "sim-" + key, type: "simulation.explored", outcome: { param: key, value: next } });
        });
        head.append(lbl, sw);
        row.appendChild(head);
      } else {
        const head = document.createElement("div");
        head.className = "exp-control-head";
        const lbl = document.createElement("span");
        lbl.textContent = cfgLabel;
        const readout = document.createElement("span");
        readout.className = "mono-num";
        readout.textContent = (activeExpId === "hydaspes" && key === "timelineProgress" ? Math.round(Number(val) * 100) + "%" : val + (cfg.unit ? " " + cfg.unit : ""));
        head.append(lbl, readout);
        const wrap = document.createElement("div");
        wrap.className = "range-wrap";
        const rng = document.createElement("input");
        rng.type = "range";
        rng.min = String(cfg.min);
        rng.max = String(cfg.max);
        rng.step = String(cfg.step);
        rng.value = String(val);
        rng.setAttribute("aria-label", cfgLabel);
        rng.addEventListener("input", () => {
          const num = Number(rng.value);
          readout.textContent = (activeExpId === "hydaspes" && key === "timelineProgress" ? Math.round(num * 100) + "%" : num + (cfg.unit ? " " + cfg.unit : ""));
          if (!runtime) return;
          runtime.simManager.setParam(sim.id, key, num);
          const ctx = runtime.getActiveContext();
          if (ctx && typeof ctx.onSimParamChange === "function") ctx.onSimParamChange(key, num);
          if (activeExpId === "chemistry" && key === "temperatureK") chemReactionActive = true;
          if (activeExpId === "chemistry" && key === "exploded") chemReactionActive = false;
          if (activeExpId === "hydaspes" && key === "timelineProgress") {
            const p = runtime.simManager.getParams("hydaspes");
            updateHydaspesStrategicMap(num, !!(p && p.strategicMap));
          }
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
      $("expTrialPrompt").textContent = loc(sim.experiment, "prompt");
      $("expTrialRunLabel").textContent = loc(sim.experiment, "actionLabel") || (isHi ? "प्रयोग चलाएँ" : "Run Experiment");
      $("expTrialResult").classList.add("hide");
      selectedTrialPrediction = null;
      const cBox = $("expTrialChoices");
      cBox.innerHTML = "";
      (sim.experiment.choices || []).forEach((ch) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = loc(ch, "label");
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
          showToast(isHi ? "पहले एक पूर्वानुमान विकल्प चुनें" : "Pick a prediction hypothesis first");
          feedback("tap", "tap");
          return;
        }
        if (labStudyOnly) setLabMode("3d", true);
        if (activeExpId === "chemistry") chemReactionActive = true;
        syncToolButtons();
        const fb = $("expTrialResult");
        fb.textContent = isHi ? "3D दृश्य में प्रयोग चल रहा है… ऊपर टेलीमेट्री देखें।" : "Experiment running in 3D view… observe trajectory and telemetry above.";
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
      speakText(narrationLoc(curStage, "voice"));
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
      if (curStage) speakText(narrationLoc(curStage, "voice"));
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
    } else if (activeExpId === "hydaspes" && typeof ctx.onSimParamChange === "function" && runtime) {
      const curP = runtime.simManager.getParams("hydaspes");
      on = !curP.strategicMap;
      runtime.simManager.setParam("hydaspes", "strategicMap", on);
      ctx.onSimParamChange("strategicMap", on);
      renderExperimentPanel();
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
  if ($("tourBtn")) {
    $("tourBtn").addEventListener("click", () => {
      if (!runtime || typeof runtime.startTour !== "function") return;
      if (runtime.isTourPlaying && runtime.isTourPlaying()) {
        runtime.stopTour();
        syncToolButtons();
        feedback("toggleOff", "tap");
        return;
      }
      const def = activeExpDef();
      let frames = def && Array.isArray(def.tourKeyframes) ? def.tourKeyframes : null;
      if (!frames || !frames.length) {
        const stList = getStagesFor(activeExpId);
        frames = stList.filter((s) => s && s.cameraPose).slice(0, 6).map((s) => ({
          pose: {
            pos: s.cameraPose.pos,
            target: s.cameraPose.target || [0, 0, 0],
            rotY: s.cameraPose.rotY || 0,
            rotX: s.cameraPose.rotX || 0
          },
          durationSec: 3.4
        }));
      }
      if (frames && frames.length) {
        runtime.startTour(frames);
        syncToolButtons();
        showToast(prefs.uiLanguage === "hi" ? "सिनेमैटिक टूर शुरू (ड्रैग करने पर रुकेगा)" : "Cinematic tour started (drag view to take over)");
        feedback("toggleOn", "confirm");
      }
    });
  }
  if ($("freeFlyBtn")) {
    $("freeFlyBtn").addEventListener("click", () => {
      if (!runtime || typeof runtime.setFreeFly !== "function") return;
      const next = !runtime.isFreeFly();
      runtime.setFreeFly(next);
      syncToolButtons();
      if (next) {
        showToast(prefs.uiLanguage === "hi" ? "फ़्री-फ़्लाई सक्रिय: ड्रैग व WASD/ज़ूम से उड़ें" : "Free-Fly ON: drag look + scroll or WASD to move");
      }
      feedback(next ? "toggleOn" : "toggleOff", "toggle");
    });
  }
  if ($("speedBtn")) {
    $("speedBtn").addEventListener("click", () => {
      timelineSpeedIdx = (timelineSpeedIdx + 1) % TIMELINE_SPEEDS.length;
      const spd = TIMELINE_SPEEDS[timelineSpeedIdx];
      if (runtime) runtime.timeline.setSpeed(spd);
      syncToolButtons();
      showToast((prefs.uiLanguage === "hi" ? "गति: " : "Playback speed: ") + spd.toFixed(1) + "×");
      feedback("select", "tap");
    });
  }
  $("backdropBtn").addEventListener("click", () => {
    if (activeExpId === "blackhole" || activeExpId === "hydaspes") {
      showToast(activeExpId === "blackhole"
        ? "Space observatory uses obsidian background for contrast"
        : "Historical river valley preserves atmospheric terrain lighting");
      return;
    }
    prefs.labBackdrop = prefs.labBackdrop === "light" ? "slate" : "light";
    savePrefs();
    feedback("toggleOn", "toggle");
  });
  $("resetBtn").addEventListener("click", () => {
    clearInspectedEntity();
    if (runtime) {
      if (typeof runtime.resetCamera === "function") runtime.resetCamera();
      runtime.timeline.goToStage(getStageIndex(activeExpId));
    }
    syncToolButtons();
    feedback("confirm", "tap");
    showToast(prefs.uiLanguage === "hi" ? "दृश्य मूल स्थिति पर रीसेट" : "View reset to stage framing");
  });

  /* ---------------------- Universal Lab Scene Setup ---------------------- */
  function setupLab(forceRemount) {
    if (!runtime) return Promise.resolve(null);
    const active = runtime.getActiveExperience();
    const def = activeExpDef();
    if (!def) return Promise.resolve(null);

    if (typeof runtime.setLanguage === "function") runtime.setLanguage(prefs.uiLanguage || "en");
    if (typeof runtime.setNarrationLanguage === "function") runtime.setNarrationLanguage(prefs.narrationLanguage || "en");
    sound.setMuted(!!prefs.muted);

    if (active && active.id === activeExpId && !forceRemount) {
      runtime.resize();
      sound.setAmbience(prefs.ambienceEnabled && !labStudyOnly ? (def.ambience || "none") : "none");
      sound.setMusicActive(!!prefs.musicEnabled && !labStudyOnly);
      return Promise.resolve(runtime.getActiveContext());
    }

    clearInspectedEntity();
    if ($("phaseLabel")) $("phaseLabel").textContent = loc(activeExpMeta(), "title") || "Ready";
    if ($("vrPhase")) $("vrPhase").textContent = "READY";
    if ($("phaseDot")) $("phaseDot").style.background = "var(--accent)";
    pausedTimeline = false;
    timelineSpeedIdx = 1;
    runtime.timeline.setSpeed(1.0);
    runtime.timeline.play();

    const host = $("viewer");
    if (host) {
      host.classList.toggle("backdrop-slate", activeExpId === "blackhole" || activeExpId === "hydaspes" || prefs.labBackdrop !== "light");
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
      const playBtn = $("playCinemaBtn");
      if (playBtn) {
        const canCine = typeof runtime.hasCinematic === "function" && runtime.hasCinematic();
        playBtn.classList.toggle("hide", !canCine);
        if ($("playCinemaText")) $("playCinemaText").textContent = prefs.uiLanguage === "hi" ? "पाठ चलाएँ" : "Play Lesson";
      }
      if ($("cinemaDoneCard")) $("cinemaDoneCard").classList.add("hide");
      if ($("cinemaHud")) $("cinemaHud").classList.add("hide");
      if ($("viewer")) $("viewer").classList.remove("cinema-active");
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

  /* ---------------------- Autonomous Cinematic Playback UI (v2.1) ---------------------- */
  function setOrientationPref(mode) {
    const b = bridge();
    if (b && typeof b.setPreferredOrientation === "function") b.setPreferredOrientation(mode);
  }

  function handleCinematicStateUI(snap) {
    const hud = $("cinemaHud");
    const doneCard = $("cinemaDoneCard");
    const playBtn = $("playCinemaBtn");
    const viewer = $("viewer");
    const pauseTxt = $("cinemaPauseText");
    const isHi = prefs.uiLanguage === "hi";
    if (!snap) return;

    const active = snap.state === "PLAYING" || snap.state === "TRANSITIONING" || snap.state === "PAUSED";
    if (viewer) viewer.classList.toggle("cinema-active", active);
    if (hud) hud.classList.toggle("hide", !active || vrMode);
    if (playBtn && runtime && typeof runtime.hasCinematic === "function") {
      playBtn.classList.toggle("hide", active || !runtime.hasCinematic());
    }
    if (pauseTxt) {
      pauseTxt.textContent = snap.state === "PAUSED" ? (isHi ? "जारी" : "Resume") : (isHi ? "रोकें" : "Pause");
    }
    if (active && doneCard) doneCard.classList.add("hide");
    if (snap.state === "STOPPED" && !vrMode) {
      setOrientationPref("unspecified");
    }
    if ($("vrPhase") && vrMode && vrAutonomousActive) {
      $("vrPhase").textContent = snap.state === "PAUSED" ? "PAUSED" : snap.state === "COMPLETED" ? "DONE" : "PLAYING";
    }
    syncToolButtons();
  }

  function handleCinematicCueUI(cue, idx, total) {
    const isHi = prefs.uiLanguage === "hi";
    if ($("cinemaCueBadge")) $("cinemaCueBadge").textContent = (idx + 1) + " / " + total;
    if ($("vrPhase") && vrMode && vrAutonomousActive) $("vrPhase").textContent = (idx + 1) + " / " + total;
    if (cue && typeof cue.stageIndex === "number") {
      const stages = getStagesFor(activeExpId);
      const st = stages[cue.stageIndex];
      if (st) {
        setStageIndex(activeExpId, cue.stageIndex);
        if ($("labLessonMeta")) $("labLessonMeta").textContent = activeExpMeta().subject.toUpperCase() + (isHi ? ` · चरण ${cue.stageIndex + 1} / ${stages.length}` : ` · STAGE ${cue.stageIndex + 1} OF ${stages.length}`);
        if ($("labLessonHeader")) $("labLessonHeader").textContent = loc(st, "title");
        if ($("lessonCount")) $("lessonCount").textContent = isHi ? `चरण ${cue.stageIndex + 1} / ${stages.length}` : `STAGE ${cue.stageIndex + 1} OF ${stages.length}`;
        if ($("lessonTitle")) $("lessonTitle").textContent = loc(st, "title");
        if ($("lessonText")) $("lessonText").textContent = loc(st, "text");
        if ($("lessonKey")) $("lessonKey").textContent = loc(st, "key");
        if ($("phaseLabel")) $("phaseLabel").textContent = loc(st, "title");
      }
    }
  }

  function handleCinematicProgressUI(snap) {
    if (!snap) return;
    if ($("cinemaProgressFill")) $("cinemaProgressFill").style.width = Math.round((snap.progress || 0) * 100) + "%";
  }

  function handleCinematicCompleteUI(snap) {
    const isHi = prefs.uiLanguage === "hi";
    const card = $("cinemaDoneCard");
    if ($("cinemaProgressFill")) $("cinemaProgressFill").style.width = "100%";
    if ($("cinemaDoneEyebrow")) $("cinemaDoneEyebrow").textContent = isHi ? "पाठ पूर्ण" : "LESSON COMPLETE";
    if ($("cinemaDoneTitle")) $("cinemaDoneTitle").textContent = isHi ? "स्वचालित पाठ समाप्त हुआ" : "Autonomous lesson complete";
    if ($("cinemaDoneSub")) {
      $("cinemaDoneSub").textContent = isHi
        ? `अवधि ${Math.round(snap.elapsedSec || 0)} से. · अब स्वतंत्र रूप से देखें, दोहराएँ या परीक्षा दें।`
        : `Completed in ${Math.round(snap.elapsedSec || 0)}s · Explore freely, replay, or test mastery.`;
    }
    if (card && !vrMode) card.classList.remove("hide");
    if (!vrMode) setOrientationPref("unspecified");
    feedback("lessonDone", "complete");
    const eng = activeNs(activeExpId);
    if (eng) {
      eng.observe({
        conceptId: defaultConceptForExp(activeExpId),
        activityId: activeExpId + "-cinematic",
        type: "lesson.opened",
        outcome: { completedAutonomous: true, elapsedSec: snap.elapsedSec || 0 }
      });
    }
  }

  function handleCinematicErrorUI(err) {
    if (!err) return;
    if (err.fatal) {
      const card = $("cinemaDoneCard");
      if ($("cinemaDoneEyebrow")) $("cinemaDoneEyebrow").textContent = "PLAYBACK ERROR";
      if ($("cinemaDoneTitle")) $("cinemaDoneTitle").textContent = "Autonomous playback paused";
      if ($("cinemaDoneSub")) $("cinemaDoneSub").textContent = err.message || "Unexpected playback error.";
      if (card) card.classList.remove("hide");
      setOrientationPref("unspecified");
      feedback("error", "error");
    } else {
      showToast(err.message || "Recovered playback cue issue");
    }
  }

  function startAutonomousLesson() {
    if (!runtime) return;
    if (labStudyOnly) setLabMode("3d", true);
    sound.unlock();
    if (narration) {
      if (activeExpId !== "hydaspes") narration.setLanguage(prefs.narrationLanguage);
      narration.setSpeed(prefs.voiceRate);
      narration.setVolume(prefs.muted ? 0 : prefs.voiceVolume);
      if (activeExpId !== "hydaspes" && prefs.voiceName) narration.setVoice(prefs.voiceName);
    }
    if (activeExpId !== "hydaspes" && typeof runtime.setNarrationLanguage === "function") runtime.setNarrationLanguage(prefs.narrationLanguage);
    if (vrMode) setOrientationPref("landscape");
    const res = runtime.startCinematic();
    if (!res || !res.ok) {
      showToast((res && res.reason) || "No autonomous lesson available for this module");
      return;
    }
    feedback("open", "confirm");
  }

  if ($("playCinemaBtn")) $("playCinemaBtn").addEventListener("click", () => setupLab().then(() => startAutonomousLesson()));
  if ($("cinemaPauseBtn")) {
    $("cinemaPauseBtn").addEventListener("click", () => {
      if (!runtime) return;
      const st = runtime.getCinematicState();
      if (st.state === "PAUSED") runtime.resumeCinematic();
      else runtime.pauseCinematic("manual");
      feedback("toggleOn", "tap");
    });
  }
  if ($("cinemaExitBtn")) {
    $("cinemaExitBtn").addEventListener("click", () => {
      if (runtime) runtime.stopCinematic("manual-exit");
      setOrientationPref("unspecified");
      feedback("toggleOff", "tap");
    });
  }
  if ($("cinemaReplayBtn")) $("cinemaReplayBtn").addEventListener("click", () => startAutonomousLesson());
  if ($("cinemaExploreBtn")) {
    $("cinemaExploreBtn").addEventListener("click", () => {
      if ($("cinemaDoneCard")) $("cinemaDoneCard").classList.add("hide");
      if (runtime) runtime.stopCinematic("explore");
      feedback("tap", "tap");
    });
  }
  if ($("cinemaQuizBtn")) {
    $("cinemaQuizBtn").addEventListener("click", () => {
      if ($("cinemaDoneCard")) $("cinemaDoneCard").classList.add("hide");
      if (runtime) runtime.stopCinematic("quiz");
      navigate("quiz", { fresh: true });
    });
  }

  /* ---------------------- Autonomous VR Preparation & Stereo Mode (Milestone B) ---------------------- */
  function renderVrPrepOverlay(snap) {
    const ov = $("vrPrepOverlay");
    if (!ov) return;
    const show = snap.state === "PREPARING" || snap.state === "COUNTDOWN";
    ov.classList.toggle("hide", !show);
    if (!show) return;
    const isHi = prefs.uiLanguage === "hi";
    const meta = activeExpMeta();
    if ($("vrPrepEyebrow")) {
      $("vrPrepEyebrow").textContent = snap.autonomous
        ? (isHi ? "स्वचालित VR तैयारी" : "AUTONOMOUS VR")
        : (isHi ? "VR निरीक्षण तैयारी" : "MANUAL VR");
    }
    if ($("vrPrepCount")) $("vrPrepCount").textContent = String(snap.remainingSec || snap.totalSec);
    if ($("vrPrepTitle")) $("vrPrepTitle").textContent = isHi ? "फ़ोन को हेडसेट में रखें" : "Place phone in headset";
    if ($("vrPrepSub")) {
      $("vrPrepSub").textContent = snap.autonomous
        ? (isHi
          ? `${loc(meta, "title")} · उलटी गिनती के बाद स्वचालित पाठ शुरू होगा।`
          : `${loc(meta, "title")} · Autonomous playback begins when countdown ends.`)
        : (isHi
          ? `${loc(meta, "title")} · इस मॉड्यूल में मैनुअल VR निरीक्षण उपलब्ध है।`
          : `${loc(meta, "title")} · Manual VR inspection (no cinematic sequence yet).`);
    }
    if ($("vrPrepStartNowBtn")) $("vrPrepStartNowBtn").textContent = isHi ? "अभी शुरू करें" : "Start Now";
    if ($("vrPrepCancelBtn")) $("vrPrepCancelBtn").textContent = isHi ? "रद्द करें" : "Cancel";
    if ($("vrPrepFill")) $("vrPrepFill").style.width = Math.round((snap.progress || 0) * 100) + "%";
  }

  vrFlow = window.VexedusVrFlow ? window.VexedusVrFlow.createController({
    countdownSec: prefs.vrCountdownSec || 12,
    onState(snap) {
      renderVrPrepOverlay(snap);
    },
    onTick(snap) {
      renderVrPrepOverlay(snap);
    },
    onReadyToEnter(snap) {
      renderVrPrepOverlay(snap);
      setVr(true, { autonomous: snap.autonomous });
    },
    onCancel() {
      renderVrPrepOverlay({ state: "IDLE" });
      setOrientationPref("unspecified");
    },
    onExit() {
      renderVrPrepOverlay({ state: "IDLE" });
    }
  }) : null;

  function requestEnterVr() {
    if (labStudyOnly) setLabMode("3d", true);
    sound.unlock();
    return setupLab().then(() => {
      const canAuto = !!(runtime && typeof runtime.hasCinematic === "function" && runtime.hasCinematic());
      if (!vrFlow) {
        setVr(true, { autonomous: canAuto });
        return;
      }
      setOrientationPref("landscape");
      vrFlow.begin(activeExpId, {
        autonomous: canAuto,
        countdownSec: prefs.vrCountdownSec || 6,
        startCountdownImmediately: true
      });
      feedback("open", "select");
    }).catch(() => {
      if (vrFlow) vrFlow.cancel("load-failed");
      setOrientationPref("unspecified");
    });
  }

  function setVr(on, opts) {
    const enterOpts = opts || {};
    vrMode = !!on;
    vrAutonomousActive = vrMode && !!enterOpts.autonomous;
    document.body.classList.toggle("vr-active", vrMode);
    $("viewer").classList.toggle("vr", vrMode);
    const hud = $("vrHud");
    hud.classList.toggle("active", vrMode);
    hud.classList.toggle("vr-autonomous", vrAutonomousActive);
    const b = bridge();
    if (b && typeof b.setVrImmersive === "function") b.setVrImmersive(vrMode);

    if (runtime) runtime.setVrMode(vrMode);

    const idx = getStageIndex(activeExpId);
    const stages = getStagesFor(activeExpId);
    const cur = stages[idx];
    const eng = activeNs(activeExpId);

    if (vrMode) {
      if (labStudyOnly) setLabMode("3d", true);
      if ($("cinemaHud")) $("cinemaHud").classList.add("hide");
      setOrientationPref("landscape");
      if (runtime) runtime.setAutoRotate(false);
      if (b && typeof b.startHeadTracking === "function") b.startHeadTracking();
      if (eng) {
        eng.observe({
          conceptId: primaryConceptForLesson(idx, activeExpId) || defaultConceptForExp(activeExpId),
          activityId: activeExpId + "-vr-" + idx,
          type: "vr.session-entered",
          context: { mode: "vr", autonomous: vrAutonomousActive }
        });
      }
      if (vrAutonomousActive) {
        if ($("vrPhase")) $("vrPhase").textContent = "STARTING";
        startAutonomousLesson();
      } else if (cur && !(runtime && runtime.getCinematicState && runtime.getCinematicState().state === "PLAYING")) {
        if ($("vrPhase")) $("vrPhase").textContent = "MANUAL VR";
        $("vrCaption").textContent = loc(cur, "title");
        $("vrCaption").classList.add("show");
        if (prefs.vrAutoNarrate) {
          speakText((prefs.narrationLanguage === "hi" ? "" : "Welcome to " + activeExpMeta().title + ". Look around naturally. ") + narrationLoc(cur, "voice"));
        }
      }
      feedback("open", "confirm");
    } else {
      if (vrFlow && vrFlow.isActive()) vrFlow.exit("manual-exit");
      vrAutonomousActive = false;
      hud.classList.remove("vr-autonomous");
      setOrientationPref("unspecified");
      if (b && typeof b.stopHeadTracking === "function") b.stopHeadTracking();
      if (runtime && runtime.cinematic && runtime.cinematic.isActive()) {
        runtime.stopCinematic("vr-exit");
      }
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
    if (runtime && runtime.cinematic && runtime.cinematic.isActive()) runtime.stopCinematic("vr-skip");
    stopVoice();
    renderLesson();
    feedback("nav", "select");
    if (vrMode && prefs.vrAutoNarrate && stages[nextIdx]) {
      speakText(narrationLoc(stages[nextIdx], "voice"));
    }
  }

  $("enterVr").addEventListener("click", () => requestEnterVr());
  if ($("vrPrepStartNowBtn")) $("vrPrepStartNowBtn").addEventListener("click", () => { if (vrFlow) vrFlow.startNow(); });
  if ($("vrPrepCancelBtn")) $("vrPrepCancelBtn").addEventListener("click", () => { if (vrFlow) vrFlow.cancel("user-cancel"); feedback("toggleOff", "tap"); });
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

  window.onAndroidPause = () => {
    if (vrFlow && vrFlow.isPending()) vrFlow.cancel("android-pause");
    if (runtime && runtime.cinematic && runtime.cinematic.isPlaying()) {
      runtime.pauseCinematic("android-pause");
    } else if (!(runtime && runtime.cinematic && runtime.cinematic.isPaused())) {
      stopVoice();
    }
    sound.suspend();
    if (runtime) runtime.setPausedWhenHidden(true);
  };

  window.onAndroidResume = () => {
    refreshDeviceState();
    if (runtime && currentView === "lab") {
      runtime.setPausedWhenHidden(false);
    }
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
      if (vrFlow && vrFlow.isPending()) vrFlow.cancel("hidden");
      if (runtime && runtime.cinematic && runtime.cinematic.isPlaying()) {
        runtime.pauseCinematic("hidden");
      } else if (!(runtime && runtime.cinematic && runtime.cinematic.isPaused())) {
        stopVoice();
      }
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

  // Expose read-only diagnostics handle for automated profiling & E2E verification
  window.__vexedusDebug = {
    getPerfStats: () => (runtime && typeof runtime.getPerfStats === "function" ? runtime.getPerfStats() : null),
    getCinematicState: () => (runtime && typeof runtime.getCinematicState === "function" ? runtime.getCinematicState() : null),
    getCameraState: () => {
      const c = runtime && typeof runtime.getCameraController === "function" ? runtime.getCameraController() : null;
      return c ? c.getState() : null;
    },
    getLanguages: () => ({
      uiLanguage: prefs.uiLanguage,
      narrationLanguage: prefs.narrationLanguage,
      runtimeUi: runtime && runtime.getLanguage ? runtime.getLanguage() : null,
      runtimeNarration: runtime && runtime.getNarrationLanguage ? runtime.getNarrationLanguage() : null,
      narrationMgr: narration && narration.getLanguage ? narration.getLanguage() : null
    }),
    getVrFlowState: () => ({
      vrMode,
      vrAutonomousActive,
      vrCountdownSec: prefs.vrCountdownSec,
      flow: vrFlow ? vrFlow.getSnapshot() : null
    }),
    getAnimationControllerCount: () => (runtime && runtime.getAnimationControllerCount ? runtime.getAnimationControllerCount() : 0)
  };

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

