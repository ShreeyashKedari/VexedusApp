/* ==========================================================================
   VEXEDUS Application Controller & 3D Anatomy Lab Engine
   Preserves verified 11-part BodyParts3D heart.glb, StereoCamera VR, and
   non-fighting Android rotation-vector head tracking.
   ========================================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const RING_CIRCUMFERENCE = 2 * Math.PI * 28; // r=28 -> ~175.93
  const bridge = () => (window.Vexedus ? window.Vexedus : null);
  const sound = window.VexedusSound || { play() {}, unlock() {}, setEnabled() {}, setVolume() {}, setNarrationActive() {}, setRingerNormal() {}, suspend() {} };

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
    theme: "dark",          // "dark" | "light"
    textScale: "standard",  // "standard" | "large" | "xl"
    highContrast: false,
    sfxEnabled: true,
    sfxVolume: 0.55,
    voiceRate: 0.95,
    voiceVolume: 1.0,
    hapticsEnabled: true,
    reducedMotion: false,
    labBackdrop: "light",   // "light" | "slate"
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
    ttsReady: false,
    sdkInt: 0,
    versionName: "1.3",
    versionCode: 4
  };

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
    updateDeviceNotes();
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
    if (snd) sound.play(snd);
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

    sound.setEnabled(prefs.sfxEnabled);
    sound.setVolume(prefs.sfxVolume);

    const b = bridge();
    if (b) {
      if (typeof b.setHapticsEnabled === "function") b.setHapticsEnabled(prefs.hapticsEnabled);
      if (typeof b.setSpeechRate === "function") b.setSpeechRate(prefs.voiceRate);
      if (typeof b.setNarrationVolume === "function") b.setNarrationVolume(prefs.voiceVolume);
      if (typeof b.setSystemChrome === "function") b.setSystemChrome(prefs.theme === "light");
    }

    const cap = $("vrCaption");
    if (cap) cap.classList.toggle("large", prefs.vrCaptionSize === "large");

    applyLabBackdrop();
    syncSettingsUI();
  }

  /* ---------------------- Content Catalog ---------------------- */
  let lessons = [
    { title: "Meet the human heart", text: "The heart is a muscular organ in the chest, between the lungs and slightly left of the midline. It continuously pumps blood, delivering oxygen and nutrients to tissues and carrying waste products away.", key: "OBJECTIVE · Locate the heart and explain its role as a pump.", voice: "Before we look inside, picture what the heart does every second. It is a muscular pump, roughly the size of your fist, sitting between your lungs. Its job is not to make blood. Its job is to keep blood moving. That movement delivers oxygen and nutrients to your cells and carries carbon dioxide and other wastes away. Think of it as two pumps working side by side: one sends blood to the lungs, and the other sends blood around the body." },
    { title: "The four chambers", text: "The heart has four chambers. The right atrium and left atrium receive blood. The right ventricle pumps blood to the lungs, while the left ventricle pumps oxygenated blood to the body. A muscular septum separates the two sides.", key: "REMEMBER · Atria receive. Ventricles pump.", voice: "Now imagine the heart divided into four rooms. The two upper rooms are called atria. They receive blood returning to the heart. The two lower rooms are ventricles, and they do the powerful pumping. The right side handles blood returning from the body and sends it to the lungs. The left side receives blood from the lungs and sends it out to the body. A muscular wall called the septum separates the two sides, helping keep the blood streams apart. Here is the simple rule: atria receive, ventricles pump." },
    { title: "Valves keep blood moving forward", text: "The tricuspid valve lies between the right atrium and right ventricle. The mitral, or bicuspid, valve lies between the left atrium and left ventricle. Pulmonary and aortic semilunar valves guard the exits of the ventricles.", key: "KEY IDEA · Valves prevent the backward flow of blood.", voice: "A pump would be inefficient if blood could simply flow backwards. That is why the heart has valves. Think of each valve as a one-way door. The tricuspid valve sits between the right atrium and right ventricle. On the left, the mitral valve sits between the left atrium and left ventricle. At the exits, the pulmonary valve guards the route to the lungs, and the aortic valve guards the route to the body. Pressure differences open and close these valves. They do not need a separate muscle to pull them shut." },
    { title: "Follow the blood", text: "Blood from the body enters the right atrium through the venae cavae. It moves to the right ventricle and travels through the pulmonary artery to the lungs. Oxygenated blood returns through pulmonary veins to the left atrium, then the left ventricle.", key: "ROUTE · Body → right heart → lungs → left heart → body.", voice: "Let's follow one drop of blood. After delivering oxygen to your body, it returns with less oxygen through two large veins: the superior and inferior vena cava. It enters the right atrium, passes through the tricuspid valve, and reaches the right ventricle. The right ventricle pumps it through the pulmonary valve and pulmonary artery to the lungs. In the lungs, the blood releases carbon dioxide and picks up oxygen. It returns through the pulmonary veins to the left atrium, passes through the mitral valve, and enters the left ventricle. Finally, the left ventricle pumps it through the aortic valve into the aorta, which distributes it around the body. Notice the important exception: pulmonary arteries carry oxygen-poor blood, while pulmonary veins carry oxygen-rich blood." },
    { title: "Double circulation", text: "Pulmonary circulation carries blood between the heart and lungs. Systemic circulation carries blood between the heart and the rest of the body. Blood passes through the heart twice during one complete circuit.", key: "HSC CONCEPT · Pulmonary + systemic circulation = double circulation.", voice: "You have just followed two connected circuits. The first is pulmonary circulation: right side of the heart to the lungs, then back to the left side. The second is systemic circulation: left side of the heart to the body, then back to the right side. Because blood passes through the heart once on its way to the lungs and again on its way to the body, we call this double circulation. Keeping these circuits separate helps the body deliver oxygen efficiently." },
    { title: "The cardiac cycle", text: "One heartbeat is a cardiac cycle. It includes atrial systole, ventricular systole and joint diastole. Systole is contraction; diastole is relaxation. Coordinated chamber action and valve movement keep blood flowing in one direction.", key: "RECALL · Systole means contraction. Diastole means relaxation.", voice: "Now let's zoom out and watch how one heartbeat works. The cardiac cycle is one complete sequence of contraction and relaxation. First, the atria contract and push blood into the ventricles. Next, the ventricles contract and push blood out: the right ventricle towards the lungs, and the left ventricle towards the body. Then all four chambers relax and begin filling again. Systole means contraction. Diastole means relaxation. The valves respond to pressure changes, so blood moves forward rather than backwards. Every beat repeats this coordinated cycle." }
  ];

  const cachedLessons = readJson("vxRemoteLessons", null);
  if (Array.isArray(cachedLessons) && cachedLessons.length === 6 && cachedLessons.every((x) => x.title && x.text && x.voice)) {
    lessons = cachedLessons;
  }

  const structures = [
    { name: "All structures", desc: "Full 11-part anatomical view of the heart, great vessels and coronary arteries in standard anatomical orientation (the heart's right side appears on the viewer's left).", parts: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall", "ascending-aorta", "aortic-arch", "pulmonary-trunk", "superior-vena-cava", "left-coronary", "right-coronary"], cut: false, rot: [0, 0], dist: 4.55 },
    { name: "Right atrium", desc: "Receives oxygen-poor blood returning from the body via the superior and inferior venae cavae and passes it through the tricuspid valve into the right ventricle.", parts: ["right-atrium", "superior-vena-cava"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { name: "Right ventricle", desc: "Anterior pumping chamber that sends oxygen-poor blood upward through the pulmonary valve into the pulmonary trunk toward the lungs.", parts: ["right-ventricle", "pulmonary-trunk"], cut: true, rot: [0.12, 0.06], dist: 3.25 },
    { name: "Left atrium", desc: "Posterior upper chamber that receives oxygen-rich blood returning from the lungs through the pulmonary veins and directs it through the mitral valve.", parts: ["left-atrium"], cut: true, rot: [2.6, -0.12], dist: 3.45 },
    { name: "Left ventricle", desc: "Thick-walled systemic pumping chamber that drives oxygen-rich blood through the aortic valve into the ascending aorta and out to the entire body.", parts: ["left-ventricle", "ventricular-wall", "ascending-aorta"], cut: true, rot: [-0.62, 0.08], dist: 3.35 },
    { name: "Great vessels", desc: "The superior vena cava returns venous blood; the pulmonary trunk carries deoxygenated blood to the lungs; the ascending aorta and aortic arch distribute oxygenated blood to the body.", parts: ["ascending-aorta", "aortic-arch", "pulmonary-trunk", "superior-vena-cava"], cut: false, rot: [0.22, 0.22], dist: 3.9 },
    { name: "Coronary arteries", desc: "Left and right coronary arteries branch from the base of the aorta to supply oxygen-rich blood directly to the heart muscle (myocardium).", parts: ["left-coronary", "right-coronary"], cut: false, rot: [-0.25, 0.12], dist: 3.45 }
  ];

  const bloodRoute = [
    { title: "Superior Vena Cava", desc: "Deoxygenated blood returns from the upper body into the right heart.", color: "#56a0f5", parts: ["superior-vena-cava"], cut: false, rot: [0.35, 0.1], dist: 3.7 },
    { title: "Right Atrium", desc: "Receives venous blood and contracts during atrial systole.", color: "#56a0f5", parts: ["right-atrium"], cut: false, rot: [0.58, -0.05], dist: 3.3 },
    { title: "Tricuspid Valve → Right Ventricle", desc: "One-way right AV valve opens as the right ventricle fills with O₂-poor blood.", color: "#e5b567", parts: ["right-ventricle"], cut: true, rot: [0.16, 0.05], dist: 3.25 },
    { title: "Pulmonary Valve → Pulmonary Trunk", desc: "Right ventricle pumps oxygen-poor blood toward the lungs for gas exchange.", color: "#56a0f5", parts: ["pulmonary-trunk"], cut: true, rot: [-0.1, 0.12], dist: 3.4 },
    { title: "Left Atrium", desc: "Oxygen-rich blood returns from the lungs via pulmonary veins.", color: "#e86874", parts: ["left-atrium"], cut: true, rot: [2.5, -0.1], dist: 3.45 },
    { title: "Mitral Valve → Left Ventricle", desc: "Thick muscular chamber receives oxygenated blood for systemic pumping.", color: "#e5b567", parts: ["left-ventricle", "ventricular-wall"], cut: true, rot: [-0.6, 0.08], dist: 3.35 },
    { title: "Aortic Valve → Aorta & Arch", desc: "Drives oxygenated blood into systemic circulation across the body.", color: "#e86874", parts: ["ascending-aorta", "aortic-arch"], cut: false, rot: [-0.2, 0.18], dist: 3.85 }
  ];

  const experiences = [
    { id: "heart", title: "The Human Heart", category: "anatomy", subject: "Biology", icon: "i-heart", tone: "live", status: "live", desc: "11-part BodyParts3D anatomy, cutaway chambers, blood-flow pathway, cardiac cycle & VR.", meta: "6 lessons · 3D & VR" },
    { id: "brain", title: "Inside the Brain", category: "anatomy", subject: "Biology", icon: "i-brain", tone: "", status: "planned", desc: "Explore cortical lobes, neural pathways, and sensory processing in guided 3D.", meta: "Planned module" },
    { id: "blackhole", title: "Event Horizon & Spacetime", category: "physics", subject: "Physics", icon: "i-orbit", tone: "phys", status: "planned", desc: "Schwarzschild radius, gravitational lensing approximation, and relativistic orbits.", meta: "Planned module" },
    { id: "electricity", title: "Electricity & Fields Lab", category: "physics", subject: "Physics", icon: "i-bolt", tone: "phys", status: "planned", desc: "Interactive circuit topology, potential differences, and electromagnetic induction.", meta: "Planned module" },
    { id: "atom", title: "Atomic Orbitals", category: "chemistry", subject: "Chemistry", icon: "i-atom", tone: "chem", status: "planned", desc: "Visualize s, p, and d orbital probability clouds and chemical bonding geometry.", meta: "Planned module" }
  ];

  const plannedDisciplines = [
    { name: "Physics", icon: "i-orbit", desc: "Black holes, relativity, electromagnetism & waves" },
    { name: "Chemistry", icon: "i-atom", desc: "Atomic orbitals, molecular geometry & reactions" },
    { name: "Mathematics", icon: "i-cube", desc: "3D vectors, calculus surfaces & complex planes" },
    { name: "Human Systems", icon: "i-brain", desc: "Brain, lungs, skeletal & nervous system labs" }
  ];

  const questions = [
    ["Which chambers receive blood entering the heart?", ["Ventricles", "Atria", "Aorta", "Septum"], 1, "The right and left atria receive blood returning to the heart before passing it to the ventricles."],
    ["Which valve lies between the right atrium and right ventricle?", ["Mitral", "Aortic", "Tricuspid", "Pulmonary"], 2, "The tricuspid valve guards the right atrioventricular opening to prevent backflow."],
    ["Which vessel carries blood from the right ventricle to the lungs?", ["Pulmonary artery", "Pulmonary vein", "Aorta", "Vena cava"], 0, "The pulmonary artery (trunk) carries oxygen-poor blood away from the right ventricle to the lungs."],
    ["What defines double circulation in humans?", ["Two hearts pump together", "Blood passes through the heart twice per circuit", "Blood loops around the body twice", "Valves open in reverse"], 1, "Blood passes through the heart once for the pulmonary circuit and once for the systemic circuit."],
    ["What does systole mean in the cardiac cycle?", ["Relaxation", "Passive filling", "Contraction", "Gas exchange"], 2, "Systole refers to chamber contraction; diastole refers to relaxation and refilling."],
    ["Which chamber pumps oxygenated blood into the aorta?", ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"], 3, "The thick-walled left ventricle generates the pressure needed for systemic circulation through the aorta."]
  ];

  const lessonConfigs = [
    { pos: [0.0, 0.08, 4.95], target: [0.0, -0.02, 0.0], rotY: 0.0, rotX: 0.0, cutaway: false, thorax: true, flow: false, valves: false, highlight: [], labels: ["superior-vena-cava", "aortic-arch", "right-atrium", "left-ventricle"] },
    { pos: [0.0, 0.02, 3.55], target: [0.0, -0.16, 0.05], rotY: 0.12, rotX: 0.04, cutaway: true, thorax: false, flow: false, valves: false, highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"], labels: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "ventricular-wall"] },
    { pos: [0.05, -0.02, 3.15], target: [0.0, -0.05, 0.18], rotY: 0.08, rotX: 0.08, cutaway: true, thorax: false, flow: true, valves: true, highlight: ["right-ventricle", "left-ventricle"], labels: ["tricuspid-valve", "mitral-valve", "pulmonary-valve", "aortic-valve"] },
    { pos: [0.18, 0.12, 3.65], target: [-0.04, 0.02, 0.05], rotY: 0.24, rotX: 0.02, cutaway: true, thorax: false, flow: true, valves: true, highlight: ["superior-vena-cava", "right-atrium", "right-ventricle", "pulmonary-trunk", "left-atrium", "left-ventricle", "ascending-aorta", "aortic-arch"], labels: ["superior-vena-cava", "pulmonary-trunk", "aortic-arch", "right-atrium", "left-ventricle"] },
    { pos: [0.0, 0.22, 4.15], target: [0.0, 0.05, 0.0], rotY: 0.0, rotX: 0.06, cutaway: true, thorax: false, flow: true, valves: false, highlight: ["pulmonary-trunk", "aortic-arch", "ascending-aorta", "superior-vena-cava"], labels: ["pulmonary-trunk", "aortic-arch", "superior-vena-cava", "right-ventricle", "left-ventricle"] },
    { pos: [0.0, 0.06, 3.7], target: [0.0, -0.08, 0.05], rotY: -0.18, rotX: 0.05, cutaway: true, thorax: false, flow: true, valves: true, highlight: ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle"], labels: ["right-atrium", "right-ventricle", "left-ventricle", "aortic-arch"] }
  ];

  /* ---------------------- NeuroSync Core Intelligence ---------------------- */
  const ns = (window.NeuroSyncEngineFactory && window.NeuroSyncHeartKnowledge && window.NeuroSyncPersistence)
    ? window.NeuroSyncEngineFactory.createEngine({
        knowledge: window.NeuroSyncHeartKnowledge,
        storage: window.NeuroSyncPersistence.createLocalStorageAdapter(),
        learnerId: "local-learner"
      })
    : null;
  let activeAdaptiveSession = null; // { intervention, item } when running targeted NeuroSync check

  function primaryConceptForLesson(idx) {
    if (!ns) return null;
    const map = ns.knowledge.curriculum.lessonConceptMap[idx];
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
    if (!ns) { showToast("NeuroSync unavailable", "error"); return; }
    const payload = ns.exportData();
    const json = JSON.stringify(payload, null, 2);
    const wrap = document.createElement("div");
    const info = document.createElement("p");
    info.className = "meta";
    info.style.marginBottom = "8px";
    info.textContent = "Stored strictly on-device (no cloud sync). Integrity: " + (payload.summary.integrityVerified ? "Verified" : "Tamper/corruption flagged") + " · Events: " + payload.summary.totalEvents + ".";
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

  /* ---------------------- Learning Progress State ---------------------- */
  let seen = new Set(readJson("vxSeen", []));
  let lessonIndex = Math.max(0, Math.min(lessons.length - 1, Number(localStorage.getItem("vxLastLesson") || 0)));
  let quizIndex = 0, quizScore = 0, answered = false, quizResults = [];
  let libraryFilter = "all", libraryQuery = "";

  /* ---------------------- Navigation Router & History Stack ---------------------- */
  const ROOT_TABS = new Set(["home", "hub", "library", "progress"]);
  const FOCUSED_VIEWS = new Set(["lab", "detail", "quiz", "settings"]);
  let currentView = "home";
  let navStack = ["home"];
  let labStudyOnly = false;
  let speaking = false;

  function renderView(id, pushHistory, opts) {
    if (!$("page-" + id)) return;
    const prev = currentView;
    if (prev === "lab" && id !== "lab") {
      if (vrMode) setVr(false);
      stopVoice();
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
      setLabMode(opts && opts.studyOnly ? "study" : "3d", true);
      if (!opts || !opts.studyOnly) {
        setupLab();
        resize3D();
      }
      renderLesson();
      renderStructures();
      renderBloodRoute();
      if (opts && opts.enterVr) {
        if (!renderer) setupLab();
        setTimeout(() => setVr(true), 80);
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
    const nsSummary = ns ? ns.getMasterySummary() : null;
    const nextDec = ns ? ns.decide() : null;
    const pct = nsSummary && nsSummary.totalConcepts > 0
      ? Math.round((nsSummary.masteredCount / nsSummary.totalConcepts) * 100)
      : 0;
    const hr = new Date().getHours();
    $("homeGreeting").textContent = hr < 12 ? "Good morning." : hr < 18 ? "Ready to explore." : "Evening study session.";
    $("homeHeroMeta").textContent = nextDec
      ? "NEUROSYNC · " + nextDec.action.replace(/-/g, " ").toUpperCase()
      : "BIOLOGY · LESSON " + (lessonIndex + 1) + " OF " + lessons.length;
    $("homeHeroTitle").textContent = nextDec ? nextDec.conceptTitle : lessons[lessonIndex].title;
    $("homeHeroDesc").textContent = nextDec ? nextDec.reason : lessons[lessonIndex].text;
    $("homeResumeLabel").textContent = seen.size > 0 ? "Resume Lab" : "Start Lab";
    $("homeProgressPct").textContent = pct + "%";
    setRing($("homeProgressRing"), pct);

    const best = localStorage.getItem("vxBestScore");
    if (nsSummary && nsSummary.activeMisconceptions > 0) {
      $("homeQuizMeta").textContent = nsSummary.activeMisconceptions + " gap(s) flagged";
    } else if (nsSummary && nsSummary.dueRevisions > 0) {
      $("homeQuizMeta").textContent = nsSummary.dueRevisions + " revision due";
    } else {
      $("homeQuizMeta").textContent = best !== null ? "Best score: " + best + "%" : questions.length + " questions ready";
    }

    // Horizontal lesson stepper
    const stepper = $("homeLessonStepper");
    stepper.innerHTML = "";
    lessons.forEach((l, i) => {
      const btn = document.createElement("button");
      btn.className = "step-chip" + (i === lessonIndex ? " current" : seen.has(i) ? " done" : "");
      btn.innerHTML = `<span class="step-num">${seen.has(i) && i !== lessonIndex ? "✓" : i + 1}</span><span class="step-text">${l.title}</span>`;
      btn.addEventListener("click", () => {
        lessonIndex = i;
        localStorage.setItem("vxLastLesson", String(lessonIndex));
        navigate("lab");
      });
      stepper.appendChild(btn);
    });

    // Featured shelf (3 items: Heart + 2 previews)
    const shelf = $("homeDiscoverShelf");
    shelf.innerHTML = "";
    experiences.slice(0, 3).forEach((exp) => shelf.appendChild(createExpCard(exp)));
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
      if (exp.status === "live") navigate("detail");
      else showPlannedPreview(exp);
    });
    return card;
  }

  function renderHub() {
    const pct = Math.round((seen.size / lessons.length) * 100);
    $("hubBioCount").textContent = seen.size + " / " + lessons.length + " lessons";
    $("hubBioBar").style.width = pct + "%";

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
      { id: "anatomy", label: "Anatomy" },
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
    $("detailLessonCount").textContent = lessons.length + " stages";
    $("detailProgressMeta").textContent = seen.size + " of " + lessons.length + " completed";
    const list = $("detailSyllabusList");
    list.innerHTML = "";
    lessons.forEach((l, i) => {
      const done = seen.has(i);
      const b = document.createElement("button");
      b.className = "list-row";
      b.innerHTML = `
        <span class="step-num" style="${done ? "background:var(--ok-soft);color:var(--ok)" : ""}">${done ? "✓" : i + 1}</span>
        <div class="list-row-main"><strong>${l.title}</strong><small>${l.key}</small></div>
        <div class="list-row-end"><svg class="ic ic-sm"><use href="#i-next"/></svg></div>
      `;
      b.addEventListener("click", () => {
        lessonIndex = i;
        localStorage.setItem("vxLastLesson", String(lessonIndex));
        navigate("lab");
      });
      list.appendChild(b);
    });
  }

  function renderProgress() {
    const best = localStorage.getItem("vxBestScore");
    const nsSummary = ns ? ns.getMasterySummary() : null;
    const masteryPct = nsSummary && nsSummary.totalConcepts > 0
      ? Math.round((nsSummary.masteredCount / nsSummary.totalConcepts) * 100)
      : 0;

    setRing($("progressRing"), masteryPct);
    $("progressPctLabel").textContent = masteryPct + "%";
    $("statLessons").textContent = seen.size + "/" + lessons.length;
    if ($("statMastered")) $("statMastered").textContent = nsSummary ? (nsSummary.masteredCount + "/" + nsSummary.totalConcepts) : "0/8";
    $("statBestQuiz").textContent = best !== null ? best + "%" : "—";

    if (nsSummary && nsSummary.masteredCount === nsSummary.totalConcepts) {
      $("progressTitle").textContent = "All heart competencies demonstrated";
      $("progressSubtitle").textContent = "Continue spaced revisions and transfer scenarios to retain mastery.";
    } else if (nsSummary && nsSummary.activeMisconceptions > 0) {
      $("progressTitle").textContent = nsSummary.activeMisconceptions + " misconception(s) flagged";
      $("progressSubtitle").textContent = "NeuroSync recommends targeted follow-up checks in the Heart Lab.";
    } else if (nsSummary && nsSummary.dueRevisions > 0) {
      $("progressTitle").textContent = nsSummary.dueRevisions + " revision check(s) due";
      $("progressSubtitle").textContent = "Quick recall checks keep long-term retention strong.";
    } else if (nsSummary && nsSummary.developingCount > 0) {
      $("progressTitle").textContent = "Building evidence-based mastery";
      $("progressSubtitle").textContent = nsSummary.masteredCount + " mastered · " + nsSummary.developingCount + " developing · " + nsSummary.unassessedCount + " unassessed.";
    } else {
      $("progressTitle").textContent = seen.size > 0 ? "Lessons explored — assess next" : "Just getting started";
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
          lessonIndex = typeof c.lessonIndex === "number" ? c.lessonIndex : 0;
          navigate("lab");
        });
        compList.appendChild(row);
      });
    }

    const cl = $("progressChecklist");
    cl.innerHTML = "";
    lessons.forEach((l, i) => {
      const done = seen.has(i);
      const b = document.createElement("button");
      b.className = "list-row";
      b.innerHTML = `
        <span class="step-num" style="${done ? "background:var(--ok-soft);color:var(--ok)" : ""}">${done ? "✓" : i + 1}</span>
        <div class="list-row-main"><strong>${l.title}</strong><small>${done ? "Explored (activity only)" : "Not visited yet"}</small></div>
        <div class="list-row-end"><svg class="ic ic-sm"><use href="#i-next"/></svg></div>
      `;
      b.addEventListener("click", () => {
        lessonIndex = i;
        navigate("lab");
      });
      cl.appendChild(b);
    });
  }

  function confirmResetProgress() {
    openDialog({
      title: "Reset learning progress?",
      message: "This clears completed heart lessons, quiz history, and all on-device NeuroSync competency evidence. Preferences stay intact.",
      confirmLabel: "Reset Data",
      danger: true,
      onConfirm: () => {
        seen = new Set();
        lessonIndex = 0;
        activeAdaptiveSession = null;
        localStorage.removeItem("vxSeen");
        localStorage.removeItem("vxLastLesson");
        localStorage.removeItem("vxScore");
        localStorage.removeItem("vxBestScore");
        localStorage.removeItem("vxQuizAttempts");
        if (ns) ns.resetLearnerData();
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

  function startAdaptiveAssessment(decision) {
    if (!ns) { navigate("quiz", { fresh: true }); return; }
    const iv = ns.buildIntervention(decision);
    const item = iv.followUpItemId ? ns.knowledge.getItem(iv.followUpItemId) : null;
    if (!item) { navigate("quiz", { fresh: true }); return; }
    activeAdaptiveSession = { intervention: iv, item };
    answered = false;
    navigate("quiz");
  }

  function appendConfidenceAndHint(card, item, stateObj) {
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
        if (ns && item.conceptId) {
          ns.observe({ conceptId: item.conceptId, activityId: item.id, type: "hint.requested", outcome: { itemId: item.id, hintUsed: true } });
        }
        feedback("tap", "tap");
      });
      confRow.appendChild(hb);
      card.append(confRow, hintBox);
      return;
    }
    card.appendChild(confRow);
  }

  function appendContestButton(fb, eventId) {
    if (!ns || !eventId) return;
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
          ns.contestEvidence(eventId, "Learner flagged answer for review / accidental selection.");
          showToast("Review note logged", "ok");
        }
      });
    });
    fb.appendChild(document.createElement("br"));
    fb.appendChild(cb);
  }

  function renderAdaptiveItem(area, stepper) {
    const { intervention, item } = activeAdaptiveSession;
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
    appendConfidenceAndHint(card, item, stateObj);

    const fb = document.createElement("div");
    fb.className = "quiz-feedback hide";
    const doneRow = document.createElement("div");
    doneRow.className = "btn-row hide";
    doneRow.style.marginTop = "14px";
    const nextDecBtn = document.createElement("button");
    nextDecBtn.className = "btn btn-primary";
    nextDecBtn.textContent = "Next Step";
    nextDecBtn.addEventListener("click", () => {
      const nextDec = ns.decide();
      if (nextDec && nextDec.itemId) startAdaptiveAssessment(nextDec);
      else { activeAdaptiveSession = null; navigate("lab"); }
    });
    const backLabBtn = document.createElement("button");
    backLabBtn.className = "btn btn-secondary";
    backLabBtn.textContent = "Return to Lab";
    backLabBtn.addEventListener("click", () => { activeAdaptiveSession = null; navigate("lab"); });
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
      if (res.event) appendContestButton(fb, res.event.id);
      fb.classList.remove("hide");
      doneRow.classList.remove("hide");
      if (res.correct) feedback("success", "success");
      else feedback("error", "error");
    }

    if (item.format === "mcq" || item.format === "scenario" || item.format === "reasoning") {
      item.options.forEach((opt, i) => {
        const b = document.createElement("button");
        b.className = "quiz-option";
        b.innerHTML = `<span class="quiz-key">${String.fromCharCode(65 + i)}</span><span>${opt}</span>`;
        b.addEventListener("click", () => {
          if (answered) return;
          const res = ns.evaluateAssessment(item.id, i, {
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
      note.textContent = "Select the matching BodyParts3D anatomical mesh:";
      card.appendChild(note);
      const chips = document.createElement("div");
      chips.className = "btn-row";
      chips.style.marginTop = "8px";
      const choices = ["right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "pulmonary-trunk", "ascending-aorta", "aortic-arch", "superior-vena-cava", "left-coronary", "right-coronary"];
      choices.forEach((mesh) => {
        const b = document.createElement("button");
        b.className = "btn btn-secondary btn-sm";
        b.textContent = mesh.replace(/-/g, " ");
        b.addEventListener("click", () => {
          if (answered) return;
          const res = ns.evaluateAssessment(item.id, mesh, {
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
        const res = ns.evaluateAssessment(item.id, val, {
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

  function renderQuiz() {
    const area = $("quizArea");
    const stepper = $("quizStepper");
    if (activeAdaptiveSession && ns) {
      renderAdaptiveItem(area, stepper);
      return;
    }

    stepper.innerHTML = "";
    questions.forEach((_, i) => {
      const pip = document.createElement("div");
      const r = quizResults[i];
      pip.className = "quiz-pip" + (i === quizIndex && quizIndex < questions.length ? " current" : r === true ? " correct" : r === false ? " wrong" : "");
      stepper.appendChild(pip);
    });

    if (quizIndex >= questions.length) {
      const pct = Math.round((quizScore / questions.length) * 100);
      localStorage.setItem("vxScore", String(pct));
      const prevBest = localStorage.getItem("vxBestScore");
      if (prevBest === null || pct > Number(prevBest)) localStorage.setItem("vxBestScore", String(pct));
      const attempts = Number(localStorage.getItem("vxQuizAttempts") || 0) + 1;
      localStorage.setItem("vxQuizAttempts", String(attempts));
      $("quizMetaTop").textContent = "Complete";

      const nextDec = ns ? ns.decide() : null;
      const band = pct >= 84 ? "Strong diagnostic result" : pct >= 50 ? "Developing foundation" : "Needs targeted review";
      area.innerHTML = "";
      const card = document.createElement("div");
      card.className = "surface";
      card.style.textAlign = "center";
      card.innerHTML = `
        <div class="eyebrow">RESULT · ${band.toUpperCase()}</div>
        <div style="font-size:2.8rem;font-weight:750;letter-spacing:-0.03em;margin:10px 0 4px;font-variant-numeric:tabular-nums">${pct}%</div>
        <p class="body-copy">${quizScore} of ${questions.length} answers correct. Recorded as NeuroSync competency evidence.</p>
        ${nextDec ? `<div class="ns-variant" style="text-align:left;margin-top:14px"><strong>Next recommended step:</strong> ${nextDec.reason}</div>` : ""}
      `;
      const row = document.createElement("div");
      row.className = "btn-row";
      row.style.marginTop = "20px";
      if (nextDec && nextDec.itemId) {
        const adaptBtn = document.createElement("button");
        adaptBtn.className = "btn btn-primary";
        adaptBtn.textContent = "Follow Adaptive Step";
        adaptBtn.addEventListener("click", () => startAdaptiveAssessment(nextDec));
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

    const q = questions[quizIndex];
    const mappedItemId = ns && ns.knowledge.defaultQuizIds ? ns.knowledge.defaultQuizIds[quizIndex] : null;
    const mappedItem = ns && mappedItemId ? ns.knowledge.getItem(mappedItemId) : null;

    $("quizMetaTop").textContent = "Question " + (quizIndex + 1) + " / " + questions.length;
    area.innerHTML = "";
    const card = document.createElement("div");
    card.className = "surface";
    const h = document.createElement("h2");
    h.className = "title-md";
    h.textContent = q[0];
    card.appendChild(h);

    const stateObj = { confidence: null, hintUsed: false };
    appendConfidenceAndHint(card, mappedItem, stateObj);

    const fb = document.createElement("div");
    fb.className = "quiz-feedback hide";

    const next = document.createElement("button");
    next.className = "btn btn-primary btn-block hide";
    next.style.marginTop = "14px";
    next.textContent = quizIndex === questions.length - 1 ? "See Results" : "Next Question";
    next.addEventListener("click", () => {
      quizIndex++;
      answered = false;
      feedback("nav", "tap");
      renderQuiz();
    });

    q[1].forEach((opt, i) => {
      const b = document.createElement("button");
      b.className = "quiz-option";
      b.innerHTML = `<span class="quiz-key">${String.fromCharCode(65 + i)}</span><span>${opt}</span>`;
      b.addEventListener("click", () => {
        if (answered) return;
        answered = true;
        let ok = i === q[2];
        let eventId = null;
        if (ns && mappedItemId) {
          const res = ns.evaluateAssessment(mappedItemId, i, {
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
          if (j === q[2]) { x.classList.add("correct"); k.textContent = "✓"; }
          else if (j === i && !ok) { x.classList.add("wrong"); k.textContent = "✕"; }
        });
        fb.textContent = (ok ? "Correct — " : "Not quite — ") + q[3];
        if (eventId) appendContestButton(fb, eventId);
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
      lessons = data;
      renderLesson();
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

  /* ---------------------- Voice Narration Bridge ---------------------- */
  function setNarrationUI(active, msg) {
    speaking = active;
    sound.setNarrationActive(active);
    const lbl = $("speakLabel");
    const st = $("narrationStatus");
    if (lbl) lbl.textContent = active ? "Speaking" : "Narrate";
    if (st) st.textContent = msg || (active ? "Audio narration playing" : "Audio guide ready");
  }

  function speakText(text) {
    const b = bridge();
    if (b && typeof b.speak === "function") {
      setNarrationUI(true, "Audio narration playing");
      b.speak(text);
    } else if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = prefs.voiceRate;
      u.volume = prefs.voiceVolume;
      u.onstart = () => setNarrationUI(true, "Browser voice playing");
      u.onend = () => {
        setNarrationUI(false, "Audio guide ready");
        if (vrMode) setTimeout(() => { if (vrMode) $("vrCaption").classList.remove("show"); }, 900);
      };
      u.onerror = () => setNarrationUI(false, "Voice unavailable");
      window.speechSynthesis.speak(u);
    } else {
      setNarrationUI(false, "Speech engine unavailable");
      showToast("Text-to-Speech unavailable on this browser", "error");
    }
  }

  function stopVoice() {
    if (captionTimer) { clearInterval(captionTimer); captionTimer = 0; }
    const cap = $("vrCaption");
    if (cap) cap.classList.remove("show");
    const b = bridge();
    if (b && typeof b.stop === "function") b.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setNarrationUI(false, "Audio guide ready");
  }

  window.onSpeechStart = () => setNarrationUI(true, "Audio narration playing");
  window.onSpeechError = (msg) => {
    setNarrationUI(false, msg || "Narration error");
    showToast(msg || "Could not play narration", "error");
  };
  window.onSpeechRange = (start, end) => {
    if (!vrMode || !captionText) return;
    if (captionFallback) { clearInterval(captionTimer); captionTimer = 0; captionFallback = false; }
    const words = captionText.slice(0, end).trim().split(/\s+/);
    $("vrCaption").textContent = words.slice(-5).join(" ");
    $("vrCaption").classList.add("show");
  };
  window.onSpeechDone = () => {
    setNarrationUI(false, "Audio guide ready");
    setTimeout(() => { if (vrMode) $("vrCaption").classList.remove("show"); }, 900);
  };
  window.onDeviceStateChange = refreshDeviceState;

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

    $("swContrast").setAttribute("aria-checked", String(prefs.highContrast));
    $("swSfx").setAttribute("aria-checked", String(prefs.sfxEnabled));
    $("swHaptics").setAttribute("aria-checked", String(prefs.hapticsEnabled));
    $("swMotion").setAttribute("aria-checked", String(prefs.reducedMotion));
    $("swVrNarrate").setAttribute("aria-checked", String(prefs.vrAutoNarrate));
    $("swDefaultBeat").setAttribute("aria-checked", String(prefs.defaultBeat));

    $("rngSfxVol").value = String(Math.round(prefs.sfxVolume * 100));
    $("valSfxVol").textContent = Math.round(prefs.sfxVolume * 100) + "%";
    $("rngVoiceRate").value = String(Math.round(prefs.voiceRate * 100));
    $("valVoiceRate").textContent = prefs.voiceRate.toFixed(2) + "×";
    $("rngVoiceVol").value = String(Math.round(prefs.voiceVolume * 100));
    $("valVoiceVol").textContent = Math.round(prefs.voiceVolume * 100) + "%";
  }

  function updateDeviceNotes() {
    $("aboutVersion").textContent = "VEXEDUS v" + deviceState.versionName + " (build " + deviceState.versionCode + ")";
    const sensorTxt = deviceState.hasRotationSensor ? "Rotation sensor ready" : "No hardware rotation sensor detected";
    const ttsTxt = deviceState.ttsReady ? "Speech engine ready" : "Speech engine pending/unavailable";
    const vibTxt = deviceState.hasVibrator ? (deviceState.systemHaptics ? "Haptics supported" : "Disabled in Android settings") : "No vibrator reported";
    $("aboutCapabilities").textContent = sensorTxt + " · " + ttsTxt + " · " + vibTxt + (deviceState.sdkInt ? " · API " + deviceState.sdkInt : "");
    $("hapticDeviceNote").textContent = !deviceState.systemHaptics ? "Turned off in Android system settings" : deviceState.hasVibrator ? "Tactile confirmation on key actions" : "Not supported on this device/browser";
    $("motionDeviceNote").textContent = deviceState.reducedMotion ? "OS reduced-motion preference active" : "Simplifies transitions across the app";
    $("sfxStatusNote").textContent = deviceState.ringerNormal === false ? "Device ringer muted/vibrate — UI cues silenced" : "Subtle harmonic cues; ducks during voice";
    $("narrationMeta").textContent = deviceState.ttsReady ? "Android TTS · " + prefs.voiceRate.toFixed(2) + "× speed" : "Device speech fallback";
  }

  bindSegMini("setThemeCtrl", () => prefs.theme, (v) => { prefs.theme = v; showToast(v === "light" ? "Atlas Light theme" : "Obsidian Dark theme"); });
  bindSegMini("setScaleCtrl", () => prefs.textScale, (v) => { prefs.textScale = v; });
  bindSegMini("setBackdropCtrl", () => prefs.labBackdrop, (v) => { prefs.labBackdrop = v; });
  bindSegMini("setVrCapCtrl", () => prefs.vrCaptionSize, (v) => { prefs.vrCaptionSize = v; });

  function bindSwitch(id, key, onToggle) {
    $(id).addEventListener("click", () => {
      prefs[key] = !prefs[key];
      savePrefs();
      feedback(prefs[key] ? "toggleOn" : "toggleOff", "toggle");
      if (onToggle) onToggle(prefs[key]);
    });
  }
  bindSwitch("swContrast", "highContrast");
  bindSwitch("swSfx", "sfxEnabled");
  bindSwitch("swHaptics", "hapticsEnabled");
  bindSwitch("swMotion", "reducedMotion");
  bindSwitch("swVrNarrate", "vrAutoNarrate");
  bindSwitch("swDefaultBeat", "defaultBeat", (v) => { beatEnabled = v; if (!v) resetChamberScales(); syncToolButtons(); });

  $("rngSfxVol").addEventListener("input", (e) => {
    prefs.sfxVolume = Number(e.target.value) / 100;
    $("valSfxVol").textContent = e.target.value + "%";
    sound.setVolume(prefs.sfxVolume);
  });
  $("rngSfxVol").addEventListener("change", () => { savePrefs(); sound.play("confirm"); });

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
  $("hubLaunchLabBtn").addEventListener("click", () => navigate("lab"));
  $("detailStartLab").addEventListener("click", () => navigate("lab"));
  $("detailStartStudy").addEventListener("click", () => navigate("lab", { studyOnly: true }));
  $("detailStartVr").addEventListener("click", () => navigate("lab", { enterVr: true }));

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
      resize3D();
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
    openSheet({
      eyebrow: "MODEL & SCIENTIFIC SCOPE",
      title: "BodyParts3D Human Heart",
      body: "Geometry uses 11 separately named anatomical meshes from BodyParts3D (© The Database Center for Life Science, CC BY 4.0): right & left atria, right & left ventricles, ventricular wall (myocardium), ascending aorta, aortic arch, pulmonary trunk, superior vena cava, and left/right coronary arteries. Heartbeat phasing, valve leaflet gates, and blood-flow particles are simplified educational models—not clinical simulations."
    });
  });

  /* ==========================================================================
     THREE.JS 3D HEART ANATOMY LAB & STEREOSCOPIC VR ENGINE
     ========================================================================== */
  let scene, camera, cameraRig, renderer, stereo = null, clock = null, studioDomeMat = null;
  let heartRoot = null, heartParts = {}, partBounds = {}, thoraxGroup = null, floorRing = null;
  let labelsGroup = null, labelEntries = {}, flowGroup = null, flowParticles = [], valveGroup = null, valveIndicators = {};
  let modelLoaded = false, autoRotate = false, cutawayMode = false, showLabels = true, showFlow = false, beatEnabled = !!prefs.defaultBeat;
  let vrMode = false, captionTimer = 0, captionText = "", captionFallback = false, lastPhaseName = "";
  let targetRotY = 0, targetRotX = 0, curRotY = 0, curRotX = 0, userInteracting = false, activeStructureIdx = -1, activeRouteIdx = -1;
  let cameraGoal = window.THREE ? new THREE.Vector3(0, 0.08, 4.95) : null;
  let cameraTargetGoal = window.THREE ? new THREE.Vector3(0, 0, 0) : null;
  let cameraTargetCur = window.THREE ? new THREE.Vector3(0, 0, 0) : null;

  let baseHeadQuaternion = null;
  const headDeltaQuaternion = window.THREE ? new THREE.Quaternion() : null;
  const tmpSensorQ = window.THREE ? new THREE.Quaternion() : null;
  const tmpBaseInvQ = window.THREE ? new THREE.Quaternion() : null;
  const tmpDeltaQ = window.THREE ? new THREE.Quaternion() : null;
  const tmpTargetQ = window.THREE ? new THREE.Quaternion() : null;
  const tmpLookMat = window.THREE ? new THREE.Matrix4() : null;
  const tmpWorldUp = window.THREE ? new THREE.Vector3(0, 1, 0) : null;
  const tmpPt = window.THREE ? new THREE.Vector3() : null;

  function syncToolButtons() {
    const toggle = (id, on) => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle("active", on);
      el.setAttribute("aria-pressed", String(on));
    };
    toggle("cutawayBtn", cutawayMode);
    toggle("labelsBtn", showLabels);
    toggle("flowBtn", showFlow);
    toggle("beatBtn", beatEnabled);
    toggle("autoBtn", autoRotate);
    const isLight = prefs.labBackdrop === "light";
    toggle("backdropBtn", !isLight);
    $("backdropBtnText").textContent = isLight ? "Clinical" : "Slate";
  }

  function makeStudioTexture(isLight) {
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (isLight) {
      grad.addColorStop(0, "#c8d6e3");
      grad.addColorStop(0.45, "#eef3f7");
      grad.addColorStop(0.72, "#e2e9ef");
      grad.addColorStop(1, "#b7c8d6");
    } else {
      grad.addColorStop(0, "#121d29");
      grad.addColorStop(0.45, "#233344");
      grad.addColorStop(0.78, "#1b2836");
      grad.addColorStop(1, "#0d161f");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(cv);
  }

  function applyLabBackdrop() {
    const host = $("viewer");
    const isLight = prefs.labBackdrop === "light";
    if (host) host.classList.toggle("backdrop-slate", !isLight);
    if (scene && studioDomeMat) {
      const hex = isLight ? 0xe5edf3 : 0x1a2735;
      scene.background.setHex(hex);
      scene.fog.color.setHex(hex);
      if (studioDomeMat.map) studioDomeMat.map.dispose();
      studioDomeMat.map = makeStudioTexture(isLight);
      studioDomeMat.needsUpdate = true;
    }
    syncToolButtons();
  }

  function applyLessonState() {
    const cfg = lessonConfigs[lessonIndex] || lessonConfigs[0];
    if (cameraGoal && cameraTargetGoal) {
      cameraGoal.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      cameraTargetGoal.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    }
    if (!vrMode) { targetRotY = cfg.rotY; targetRotX = cfg.rotX; }
    cutawayMode = cfg.cutaway;
    showFlow = cfg.flow;
    activeStructureIdx = -1;
    activeRouteIdx = -1;
    if (thoraxGroup) thoraxGroup.visible = cfg.thorax;
    if (flowGroup) flowGroup.visible = showFlow;
    if (valveGroup) valveGroup.visible = cfg.valves || (cutawayMode && lessonIndex === 2);
    applyPartHighlights(cfg.highlight, cutawayMode);
    updateVisibleLabels(cfg.labels);
    syncToolButtons();
    $("labLessonMeta").textContent = "LESSON " + (lessonIndex + 1) + " OF " + lessons.length;
    $("labLessonHeader").textContent = lessons[lessonIndex].title;
  }

  function applyPartHighlights(selectedNames, cutaway) {
    if (!modelLoaded) return;
    const hasSelection = Array.isArray(selectedNames) && selectedNames.length > 0;
    Object.keys(heartParts).forEach((name) => {
      const mat = heartParts[name].material;
      if (!mat) return;
      const isWall = name === "ventricular-wall";
      const isSelected = hasSelection && selectedNames.includes(name);
      if (isWall && cutaway) {
        mat.transparent = true; mat.depthWrite = false; mat.opacity = isSelected ? 0.36 : 0.20;
      } else if (hasSelection && !isSelected) {
        mat.transparent = true; mat.depthWrite = true; mat.opacity = isWall ? 0.42 : 0.55;
      } else {
        mat.transparent = false; mat.depthWrite = true; mat.opacity = 1.0;
      }
      if (mat.emissive) {
        if (isSelected && hasSelection) {
          mat.emissive.setHex(name === "pulmonary-trunk" || name === "superior-vena-cava" ? 0x1c4b6e : 0x522119);
          mat.emissiveIntensity = 0.46;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0.0;
        }
      }
      mat.needsUpdate = true;
    });
  }

  function updateVisibleLabels(visibleIds) {
    const list = Array.isArray(visibleIds) ? visibleIds : [];
    Object.keys(labelEntries).forEach((id) => {
      labelEntries[id].group.visible = showLabels && list.includes(id);
    });
  }

  function renderNeuroSyncLabCard() {
    const card = $("nsLabCard");
    if (!card || !ns) { if (card) card.classList.add("hide"); return; }
    card.classList.remove("hide");
    const focusCid = primaryConceptForLesson(lessonIndex);
    const dec = ns.decide({ focusConceptId: focusCid });
    const stratEl = $("nsLabStrategy");
    stratEl.textContent = formatStrategy(dec.strategy);
    stratEl.className = "badge " + (dec.action === "address-misconception" ? "badge-warn" : dec.action === "spaced-revision" ? "badge-brass" : "badge-live");
    $("nsLabTitle").textContent = dec.conceptTitle + " · " + dec.action.replace(/-/g, " ");
    $("nsLabReason").textContent = dec.reason;

    const variantEl = $("nsLabVariant");
    const authored = ns.knowledge.getInstruction(dec.conceptId, dec.strategy);
    if (authored && authored.text && dec.action !== "diagnostic-check") {
      variantEl.textContent = authored.text;
      variantEl.classList.remove("hide");
    } else {
      variantEl.classList.add("hide");
    }

    const actBtn = $("nsLabActionBtn");
    actBtn.textContent = dec.action === "identify-3d" ? "Start 3D Identification" : dec.action === "spaced-revision" ? "Start Revision Check" : dec.action === "address-misconception" ? "Fix Misconception" : dec.action === "verify-reasoning" ? "Verify Reasoning" : "Start Adaptive Check";
    actBtn.onclick = () => startAdaptiveAssessment(dec);

    const demoBtn = $("nsLabDemoBtn");
    const def = ns.knowledge.getConcept(dec.conceptId);
    if (def && def.meshes && def.meshes.length > 0) {
      demoBtn.classList.remove("hide");
      demoBtn.onclick = () => {
        if (labStudyOnly) setLabMode("3d", true);
        const shouldCut = dec.conceptId === "heart.chambers" || dec.conceptId === "heart.valves" || dec.conceptId === "heart.cardiac-cycle";
        const shouldFlow = dec.conceptId === "heart.pulmonary-circuit" || dec.conceptId === "heart.systemic-circuit" || dec.conceptId === "heart.double-circulation";
        cutawayMode = shouldCut;
        showFlow = shouldFlow;
        if (flowGroup) flowGroup.visible = showFlow;
        if (thoraxGroup) thoraxGroup.visible = false;
        applyPartHighlights(def.meshes, cutawayMode);
        updateVisibleLabels(def.meshes.slice(0, 5));
        syncToolButtons();
        showToast("Focused: " + def.title);
        feedback("select", "select");
      };
    } else {
      demoBtn.classList.add("hide");
    }
  }

  function renderLesson() {
    const l = lessons[lessonIndex];
    const prevCount = seen.size;
    seen.add(lessonIndex);
    writeJson("vxSeen", [...seen]);
    localStorage.setItem("vxLastLesson", String(lessonIndex));

    if (ns) {
      const cid = primaryConceptForLesson(lessonIndex);
      if (cid) {
        ns.observe({
          conceptId: cid,
          activityId: "lesson-" + lessonIndex,
          type: "lesson.opened",
          outcome: { lessonIndex }
        });
      }
    }

    $("lessonCount").textContent = "LESSON " + (lessonIndex + 1) + " OF " + lessons.length;
    $("lessonTitle").textContent = l.title;
    $("lessonText").textContent = l.text;
    $("lessonKey").textContent = l.key;
    $("prevLessonBtn").disabled = lessonIndex === 0;
    $("nextLessonBtn").innerHTML = lessonIndex === lessons.length - 1
      ? 'Finish &amp; Quiz <svg class="ic ic-sm"><use href="#i-arrow-r"/></svg>'
      : 'Next Lesson <svg class="ic ic-sm"><use href="#i-next"/></svg>';

    if (prevCount < lessons.length && seen.size === lessons.length) {
      showToast("All 6 heart lessons explored", "ok");
      feedback("lessonDone", "complete");
    }
    applyLessonState();
    renderNeuroSyncLabCard();
  }

  function renderStructures() {
    const box = $("structureTabs");
    box.innerHTML = "";
    structures.forEach((s, i) => {
      const b = document.createElement("button");
      b.textContent = s.name;
      b.className = "chip" + ((activeStructureIdx === i || (activeStructureIdx === -1 && i === 0)) ? " active" : "");
      b.addEventListener("click", () => {
        activeStructureIdx = i;
        activeRouteIdx = -1;
        box.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        $("structureTitle").textContent = s.name;
        $("structureText").textContent = s.desc;
        $("structurePartsMeta").textContent = "Mesh group: " + s.parts.join(", ");
        autoRotate = false;
        cutawayMode = s.cut;
        targetRotY = s.rot[0];
        targetRotX = s.rot[1];
        if (cameraGoal && cameraTargetGoal) {
          cameraGoal.set(0, 0.04, s.dist);
          cameraTargetGoal.set(0, -0.04, 0);
        }
        applyPartHighlights(i === 0 ? [] : s.parts, cutawayMode);
        updateVisibleLabels(i === 0 ? lessonConfigs[lessonIndex].labels : s.parts);
        if (thoraxGroup) thoraxGroup.visible = false;
        if (valveGroup) valveGroup.visible = false;
        syncToolButtons();
        if (ns && i > 0) {
          const cid = i === 6 ? "heart.coronary-supply" : i === 5 ? "heart.systemic-circuit" : "heart.chambers";
          ns.observe({
            conceptId: cid,
            activityId: "structure-" + i,
            type: "structure.inspected",
            outcome: { selectedMesh: s.parts[0] }
          });
        }
        feedback("select", "select");
      });
      box.appendChild(b);
    });
    const cur = structures[Math.max(0, activeStructureIdx)];
    $("structureTitle").textContent = cur.name;
    $("structureText").textContent = cur.desc;
    $("structurePartsMeta").textContent = "Mesh group: " + cur.parts.join(", ");
  }

  function renderBloodRoute() {
    const list = $("bloodRouteList");
    list.innerHTML = "";
    bloodRoute.forEach((st, i) => {
      const b = document.createElement("button");
      b.className = "route-step" + (activeRouteIdx === i ? " active" : "");
      b.innerHTML = `<span class="route-dot" style="background:${st.color}"></span><div><strong>${i + 1}. ${st.title}</strong><small>${st.desc}</small></div>`;
      b.addEventListener("click", () => {
        activeRouteIdx = i;
        activeStructureIdx = -1;
        list.querySelectorAll(".route-step").forEach((x, j) => x.classList.toggle("active", j === i));
        autoRotate = false;
        cutawayMode = st.cut;
        showFlow = true;
        if (flowGroup) flowGroup.visible = true;
        if (thoraxGroup) thoraxGroup.visible = false;
        targetRotY = st.rot[0];
        targetRotX = st.rot[1];
        if (cameraGoal && cameraTargetGoal) {
          cameraGoal.set(0, 0.06, st.dist);
          cameraTargetGoal.set(0, 0, 0);
        }
        applyPartHighlights(st.parts, cutawayMode);
        updateVisibleLabels(st.parts);
        syncToolButtons();
        if (ns) {
          const cid = i <= 3 ? "heart.pulmonary-circuit" : "heart.systemic-circuit";
          ns.observe({
            conceptId: cid,
            activityId: "blood-route-" + i,
            type: "blood-route.step-explored",
            outcome: { selectedMesh: st.parts[0] }
          });
        }
        feedback("select", "select");
      });
      list.appendChild(b);
    });
  }

  /* Lab Controls */
  $("speakBtn").addEventListener("click", () => {
    if (speaking) { stopVoice(); feedback("toggleOff", "tap"); }
    else { feedback("tap", "tap"); speakText(lessons[lessonIndex].voice); }
  });
  $("stopBtn").addEventListener("click", () => { stopVoice(); feedback("tap", "tap"); });
  $("prevLessonBtn").addEventListener("click", () => {
    if (lessonIndex > 0) {
      lessonIndex--;
      stopVoice();
      renderLesson();
      feedback("nav", "tap");
    }
  });
  $("nextLessonBtn").addEventListener("click", () => {
    if (lessonIndex < lessons.length - 1) {
      lessonIndex++;
      stopVoice();
      renderLesson();
      feedback("nav", "tap");
    } else {
      stopVoice();
      navigate("quiz", { fresh: true });
    }
  });
  $("labUpdateBtn").addEventListener("click", () => { feedback("tap", "tap"); checkContentUpdates(); });

  $("cutawayBtn").addEventListener("click", () => {
    cutawayMode = !cutawayMode;
    const cfg = lessonConfigs[lessonIndex] || lessonConfigs[0];
    const sel = activeStructureIdx > 0 ? structures[activeStructureIdx].parts : cfg.highlight;
    applyPartHighlights(sel, cutawayMode);
    if (valveGroup) valveGroup.visible = cfg.valves || (cutawayMode && lessonIndex === 2);
    syncToolButtons();
    feedback(cutawayMode ? "toggleOn" : "toggleOff", "toggle");
  });
  $("labelsBtn").addEventListener("click", () => {
    showLabels = !showLabels;
    const cfg = lessonConfigs[lessonIndex] || lessonConfigs[0];
    const list = activeStructureIdx > 0 ? structures[activeStructureIdx].parts : cfg.labels;
    updateVisibleLabels(list);
    syncToolButtons();
    feedback(showLabels ? "toggleOn" : "toggleOff", "toggle");
  });
  $("flowBtn").addEventListener("click", () => {
    showFlow = !showFlow;
    if (flowGroup) flowGroup.visible = showFlow;
    syncToolButtons();
    feedback(showFlow ? "toggleOn" : "toggleOff", "toggle");
  });
  $("beatBtn").addEventListener("click", () => {
    beatEnabled = !beatEnabled;
    if (!beatEnabled) resetChamberScales();
    syncToolButtons();
    feedback(beatEnabled ? "toggleOn" : "toggleOff", "toggle");
  });
  $("autoBtn").addEventListener("click", () => {
    autoRotate = !autoRotate;
    syncToolButtons();
    feedback(autoRotate ? "toggleOn" : "toggleOff", "toggle");
  });
  $("backdropBtn").addEventListener("click", () => {
    prefs.labBackdrop = prefs.labBackdrop === "light" ? "slate" : "light";
    savePrefs();
    feedback("toggleOn", "toggle");
  });
  $("resetBtn").addEventListener("click", () => {
    applyLessonState();
    feedback("confirm", "tap");
    showToast("View reset to lesson framing");
  });

  function createFloorRing() {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6d8aa3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const r1 = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.21, 64), ringMat);
    r1.rotation.x = -Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.64, 64), ringMat);
    r2.rotation.x = -Math.PI / 2;
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    const sx = cv.getContext("2d");
    const sg = sx.createRadialGradient(64, 64, 6, 64, 64, 62);
    sg.addColorStop(0, "rgba(28,46,64,0.22)");
    sg.addColorStop(0.55, "rgba(28,46,64,0.08)");
    sg.addColorStop(1, "rgba(28,46,64,0)");
    sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const shadowDisk = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    shadowDisk.rotation.x = -Math.PI / 2;
    shadowDisk.position.y = -0.01;
    g.add(shadowDisk, r1, r2);
    g.position.y = -1.45;
    scene.add(g);
    return g;
  }

  function createThoraxReference() {
    const g = new THREE.Group();
    const boneMat = new THREE.MeshStandardMaterial({ color: 0x8fa3b4, transparent: true, opacity: 0.25, roughness: 0.75, metalness: 0.05 });
    const addRib = (pts, r) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(v[0], v[1], v[2])));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 26, r, 8, false), boneMat));
    };
    for (let i = 0; i < 7; i++) {
      const y = 0.98 - i * 0.30;
      const width = 1.18 + Math.sin(i * 0.42) * 0.22;
      for (const s of [-1, 1]) {
        addRib([[s * 0.09, y, 0.82], [s * width * 0.52, y + 0.08, 0.74], [s * width, y - 0.02, 0.18], [s * width * 0.92, y - 0.14, -0.58], [s * 0.18, y - 0.18, -0.92]], 0.030);
      }
    }
    const sternum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 1.95, 12), boneMat);
    sternum.position.set(0.04, 0.08, 0.85);
    g.add(sternum);
    const lungMat = new THREE.MeshStandardMaterial({ color: 0xd8a8ab, transparent: true, opacity: 0.12, roughness: 0.9, depthWrite: false });
    const lGeo = new THREE.SphereGeometry(0.95, 18, 14);
    const leftLung = new THREE.Mesh(lGeo, lungMat); leftLung.scale.set(0.68, 1.18, 0.68); leftLung.position.set(1.06, 0.02, -0.25);
    const rightLung = new THREE.Mesh(lGeo, lungMat); rightLung.scale.set(0.76, 1.22, 0.72); rightLung.position.set(-1.08, 0.05, -0.25);
    g.add(leftLung, rightLung);
    scene.add(g);
    return g;
  }

  function makePillLabel(title, sub, lx, ly, lz, ax, ay, az, accent) {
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
    ctx.lineWidth = 4; ctx.strokeStyle = accent || "#38cfc4"; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 33px system-ui,-apple-system,sans-serif"; ctx.fillStyle = "#ffffff";
    ctx.fillText(title, 256, sub ? 43 : 58);
    if (sub) { ctx.font = "500 22px system-ui,-apple-system,sans-serif"; ctx.fillStyle = "#b8d0e3"; ctx.fillText(sub, 256, 79); }
    const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.position.set(lx, ly, lz); sprite.scale.set(0.92, 0.21, 1); sprite.renderOrder = 10;
    grp.add(sprite);
    const edgeX = lx < ax ? lx + 0.42 : lx - 0.42;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(edgeX, ly, lz), new THREE.Vector3(ax, ay, az)]), new THREE.LineBasicMaterial({ color: accent || 0x38cfc4, transparent: true, opacity: 0.9, depthTest: false }));
    line.renderOrder = 9; grp.add(line);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), new THREE.MeshBasicMaterial({ color: accent || 0x38cfc4, depthTest: false }));
    dot.position.set(ax, ay, az); dot.renderOrder = 10; grp.add(dot);
    return grp;
  }

  function getAnchor(name, offset) {
    const b = partBounds[name];
    if (!b) return new THREE.Vector3(offset[0], offset[1], offset[2]);
    return new THREE.Vector3(b.center.x + (offset ? offset[0] : 0), b.center.y + (offset ? offset[1] : 0), b.center.z + (offset ? offset[2] : 0));
  }

  function buildLabelsAndIndicators() {
    labelsGroup = new THREE.Group(); heartRoot.add(labelsGroup);
    const tricuspidPos = getAnchor("right-atrium", [0.14, -0.16, 0.12]).lerp(getAnchor("right-ventricle", [0, 0.18, 0]), 0.5);
    const mitralPos = getAnchor("left-atrium", [0.12, -0.12, 0.1]).lerp(getAnchor("left-ventricle", [0, 0.18, 0]), 0.5);
    const pulmonaryPos = getAnchor("right-ventricle", [0.06, 0.34, -0.02]).lerp(getAnchor("pulmonary-trunk", [0, -0.12, 0]), 0.5);
    const aorticPos = getAnchor("left-ventricle", [-0.12, 0.28, 0.02]).lerp(getAnchor("ascending-aorta", [0, -0.16, 0]), 0.5);

    valveGroup = new THREE.Group(); heartRoot.add(valveGroup);
    const makeValve = (name, pos, rot) => {
      const vg = new THREE.Group(); vg.position.copy(pos); vg.rotation.set(rot[0], rot[1], rot[2]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 10, 24), new THREE.MeshStandardMaterial({ color: 0xe5b567, emissive: 0x664912, emissiveIntensity: 0.35, roughness: 0.4 }));
      const leafMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, transparent: true, opacity: 0.86, side: THREE.DoubleSide, roughness: 0.45 });
      const leafGeo = new THREE.PlaneGeometry(0.105, 0.09);
      const l1 = new THREE.Mesh(leafGeo, leafMat); l1.position.set(-0.052, 0, 0);
      const l2 = new THREE.Mesh(leafGeo, leafMat); l2.position.set(0.052, 0, 0);
      vg.add(ring, l1, l2); valveGroup.add(vg);
      valveIndicators[name] = { group: vg, l1, l2 };
    };
    makeValve("tricuspid", tricuspidPos, [Math.PI / 2, 0, 0]);
    makeValve("mitral", mitralPos, [Math.PI / 2, 0, 0]);
    makeValve("pulmonary", pulmonaryPos, [Math.PI / 2, 0.25, 0]);
    makeValve("aortic", aorticPos, [Math.PI / 2, -0.25, 0]);
    valveGroup.visible = false;

    const specs = [
      { id: "superior-vena-cava", t: "SUPERIOR VENA CAVA", s: "Venous return", lp: [-1.38, 0.88, 0.22], a: getAnchor("superior-vena-cava", [-0.08, 0.08, 0.12]), c: "#56a0f5" },
      { id: "aortic-arch", t: "AORTIC ARCH", s: "Systemic artery", lp: [1.28, 0.92, 0.18], a: getAnchor("aortic-arch", [0.06, 0.12, 0.14]), c: "#e86874" },
      { id: "pulmonary-trunk", t: "PULMONARY TRUNK", s: "To lungs (O₂-poor)", lp: [1.38, 0.44, 0.34], a: getAnchor("pulmonary-trunk", [0.04, 0.08, 0.22]), c: "#56a0f5" },
      { id: "right-atrium", t: "RIGHT ATRIUM", s: "Receives venous blood", lp: [-1.42, 0.06, 0.38], a: getAnchor("right-atrium", [-0.12, 0.18, 0.26]), c: "#38cfc4" },
      { id: "left-atrium", t: "LEFT ATRIUM", s: "From lungs (O₂-rich)", lp: [1.42, 0.04, -0.08], a: getAnchor("left-atrium", [0.24, 0.12, 0.06]), c: "#e86874" },
      { id: "right-ventricle", t: "RIGHT VENTRICLE", s: "Pumps to lungs", lp: [-1.36, -0.56, 0.52], a: getAnchor("right-ventricle", [-0.08, -0.02, 0.26]), c: "#56a0f5" },
      { id: "left-ventricle", t: "LEFT VENTRICLE", s: "Pumps to body", lp: [1.38, -0.54, 0.32], a: getAnchor("left-ventricle", [0.18, -0.05, 0.22]), c: "#e86874" },
      { id: "ventricular-wall", t: "MYOCARDIUM", s: "Thick left wall", lp: [1.28, -0.98, 0.38], a: getAnchor("ventricular-wall", [0.32, -0.32, 0.28]), c: "#e5b567" },
      { id: "ascending-aorta", t: "ASCENDING AORTA", s: "Exits left ventricle", lp: [-1.28, 0.46, 0.28], a: getAnchor("ascending-aorta", [-0.06, 0.06, 0.18]), c: "#e86874" },
      { id: "left-coronary", t: "LEFT CORONARY", s: "Feeds heart muscle", lp: [1.34, -0.22, 0.52], a: getAnchor("left-coronary", [0.18, 0.08, 0.28]), c: "#e5b567" },
      { id: "right-coronary", t: "RIGHT CORONARY", s: "Feeds heart muscle", lp: [-1.38, -0.24, 0.50], a: getAnchor("right-coronary", [-0.22, 0.08, 0.28]), c: "#e5b567" },
      { id: "tricuspid-valve", t: "TRICUSPID VALVE", s: "Right AV gate", lp: [-1.38, -0.16, 0.42], a: tricuspidPos, c: "#e5b567" },
      { id: "mitral-valve", t: "MITRAL VALVE", s: "Left AV gate", lp: [1.38, -0.24, 0.34], a: mitralPos, c: "#e5b567" },
      { id: "pulmonary-valve", t: "PULMONARY VALVE", s: "RV exit gate", lp: [-1.34, 0.36, 0.44], a: pulmonaryPos, c: "#e5b567" },
      { id: "aortic-valve", t: "AORTIC VALVE", s: "LV exit gate", lp: [1.34, 0.42, 0.36], a: aorticPos, c: "#e5b567" }
    ];
    specs.forEach((s) => {
      const grp = makePillLabel(s.t, s.s, s.lp[0], s.lp[1], s.lp[2], s.a.x, s.a.y, s.a.z, s.c);
      grp.visible = false; labelsGroup.add(grp); labelEntries[s.id] = { group: grp };
    });

    flowGroup = new THREE.Group(); heartRoot.add(flowGroup);
    const deoxPts = [getAnchor("superior-vena-cava", [0, 0.28, 0.02]), getAnchor("superior-vena-cava", [0, -0.16, 0.02]), getAnchor("right-atrium", [0.04, 0.08, 0.12]), tricuspidPos.clone(), getAnchor("right-ventricle", [0, -0.08, 0.12]), pulmonaryPos.clone(), getAnchor("pulmonary-trunk", [0.06, 0.12, 0.04]), getAnchor("pulmonary-trunk", [0.24, 0.28, -0.10])];
    const oxPts = [getAnchor("left-atrium", [0.38, 0.18, -0.18]), getAnchor("left-atrium", [0.02, 0.02, 0.05]), mitralPos.clone(), getAnchor("left-ventricle", [0.05, -0.10, 0.08]), aorticPos.clone(), getAnchor("ascending-aorta", [0, 0.14, 0.04]), getAnchor("aortic-arch", [0.02, 0.18, -0.05]), getAnchor("aortic-arch", [0.10, -0.05, -0.46])];

    const makeFlow = (pts, hex, tubeHex) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.020, 8, false), new THREE.MeshBasicMaterial({ color: tubeHex, transparent: true, opacity: 0.44, depthWrite: false })));
      const beadGeo = new THREE.SphereGeometry(0.042, 12, 10);
      const beadMat = new THREE.MeshBasicMaterial({ color: hex });
      for (let i = 0; i < 7; i++) {
        const bead = new THREE.Mesh(beadGeo, beadMat);
        flowGroup.add(bead);
        flowParticles.push({ mesh: bead, curve, offset: i / 7, speed: 0.20 });
      }
    };
    makeFlow(deoxPts, 0x4da3ff, 0x1f6fd1);
    makeFlow(oxPts, 0xff5964, 0xd93848);
    flowGroup.visible = showFlow;
  }

  function resetChamberScales() {
    Object.keys(heartParts).forEach((name) => {
      const m = heartParts[name];
      if (m.userData.baseScale) m.scale.copy(m.userData.baseScale);
    });
  }

  function updateCardiacCycle(elapsed) {
    const phase = elapsed % 1.0;
    let phaseName = "Joint diastole", dotColor = "#38cfc4";
    let atrialSqueeze = 0, ventSqueeze = 0, vesselPulse = 0, avOpen = 0.68, slOpen = 0.0;
    if (phase < 0.16) {
      phaseName = "Atrial systole"; dotColor = "#e5b567";
      const t = Math.sin((phase / 0.16) * Math.PI);
      atrialSqueeze = t * 0.075; ventSqueeze = -t * 0.02; avOpen = 0.95; slOpen = 0.0;
    } else if (phase < 0.46) {
      phaseName = "Ventricular systole"; dotColor = "#e86874";
      const t = Math.sin(((phase - 0.16) / 0.30) * Math.PI);
      ventSqueeze = t * 0.085; atrialSqueeze = -t * 0.018; vesselPulse = t * 0.032; avOpen = 0.04; slOpen = 0.92;
    } else {
      const t = Math.sin(((phase - 0.46) / 0.54) * Math.PI);
      avOpen = 0.45 + 0.25 * t; slOpen = 0.02;
    }
    if (phaseName !== lastPhaseName) {
      lastPhaseName = phaseName;
      $("phaseLabel").textContent = phaseName;
      $("phaseDot").style.background = dotColor;
      $("vrPhase").textContent = phaseName.toUpperCase();
    }
    const scaleMesh = (name, s) => {
      const m = heartParts[name];
      if (m && m.userData.baseScale) m.scale.set(m.userData.baseScale.x * (1 - s), m.userData.baseScale.y * (1 - s * 0.55), m.userData.baseScale.z * (1 - s));
    };
    scaleMesh("right-atrium", atrialSqueeze);
    scaleMesh("left-atrium", atrialSqueeze);
    scaleMesh("right-ventricle", ventSqueeze);
    scaleMesh("left-ventricle", ventSqueeze);
    scaleMesh("ventricular-wall", ventSqueeze * 0.85);
    scaleMesh("ascending-aorta", -vesselPulse);
    scaleMesh("pulmonary-trunk", -vesselPulse);
    if (valveGroup && valveGroup.visible) {
      const avAng = avOpen * 0.95, slAng = slOpen * 0.95;
      if (valveIndicators.tricuspid) { valveIndicators.tricuspid.l1.rotation.y = avAng; valveIndicators.tricuspid.l2.rotation.y = -avAng; }
      if (valveIndicators.mitral) { valveIndicators.mitral.l1.rotation.y = avAng; valveIndicators.mitral.l2.rotation.y = -avAng; }
      if (valveIndicators.pulmonary) { valveIndicators.pulmonary.l1.rotation.y = slAng; valveIndicators.pulmonary.l2.rotation.y = -slAng; }
      if (valveIndicators.aortic) { valveIndicators.aortic.l1.rotation.y = slAng; valveIndicators.aortic.l2.rotation.y = -slAng; }
    }
  }

  function showViewerError(msg) {
    $("viewerOverlay").classList.remove("hidden");
    $("viewerSpinner").classList.add("hide");
    $("viewerOverlayTitle").textContent = "3D view unavailable";
    $("viewerOverlaySub").textContent = msg;
    $("viewerRetryBtn").classList.remove("hide");
  }

  function loadHeartModel() {
    $("viewerOverlay").classList.remove("hidden");
    $("viewerSpinner").classList.remove("hide");
    $("viewerRetryBtn").classList.add("hide");
    $("viewerOverlayTitle").textContent = "Loading heart anatomy…";
    $("viewerOverlaySub").textContent = "Preparing 11-part BodyParts3D mesh locally.";

    const modelUrl = window.location.hostname === "appassets.androidplatform.net"
      ? "https://appassets.androidplatform.net/assets/heart.glb"
      : "heart.glb";

    const loader = new THREE.GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      const raw = gltf.scene;
      const box = new THREE.Box3().setFromObject(raw);
      const sz = box.getSize(new THREE.Vector3());
      const ctr = box.getCenter(new THREE.Vector3());
      const normScale = 2.15 / Math.max(sz.x, sz.y, sz.z);

      heartRoot = new THREE.Group();
      raw.position.sub(ctr);
      raw.scale.setScalar(normScale);
      heartRoot.add(raw);
      scene.add(heartRoot);
      heartRoot.updateMatrixWorld(true);

      raw.traverse((o) => {
        if (!o.isMesh || !o.name) return;
        if (o.material) {
          o.material = o.material.clone();
          o.material.side = THREE.DoubleSide;
          if (typeof o.material.roughness === "number") o.material.roughness = 0.52;
          if (typeof o.material.metalness === "number") o.material.metalness = 0.04;
        }
        o.userData.baseScale = o.scale.clone();
        heartParts[o.name] = o;
        const mb = new THREE.Box3().setFromObject(o);
        partBounds[o.name] = { center: mb.getCenter(new THREE.Vector3()), size: mb.getSize(new THREE.Vector3()) };
      });

      modelLoaded = true;
      buildLabelsAndIndicators();
      applyLessonState();
      $("viewerOverlay").classList.add("hidden");
    }, undefined, (e) => {
      console.error("Failed to load heart.glb", e);
      showViewerError("Could not load heart.glb. Try Retry or switch to Reading Study mode.");
    });
  }
  $("viewerRetryBtn").addEventListener("click", () => { feedback("tap", "tap"); if (renderer) loadHeartModel(); else setupLab(); });

  function setupLab() {
    if (renderer) { resize3D(); return; }
    const host = $("viewer");
    if (!window.THREE || !THREE.GLTFLoader) {
      showViewerError("3D engine failed to load. You can still use Reading Study mode.");
      return;
    }
    try {
      const isLight = prefs.labBackdrop === "light";
      scene = new THREE.Scene();
      scene.background = new THREE.Color(isLight ? 0xe5edf3 : 0x1a2735);
      scene.fog = new THREE.Fog(isLight ? 0xe5edf3 : 0x1a2735, 14, 32);

      cameraRig = new THREE.Group();
      cameraRig.position.set(0, 0.08, 4.95);
      scene.add(cameraRig);
      camera = new THREE.PerspectiveCamera(46, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.1, 80);
      cameraRig.add(camera);
      cameraTargetCur.set(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(host.clientWidth || 360, host.clientHeight || 360);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      host.insertBefore(renderer.domElement, host.firstChild);

      scene.add(new THREE.HemisphereLight(0xf8fbff, 0x7b93aa, 1.15));
      const key = new THREE.DirectionalLight(0xfff5ec, 1.65); key.position.set(3.5, 5.0, 5.2); scene.add(key);
      const fill = new THREE.DirectionalLight(0xd2e6fb, 0.90); fill.position.set(-4.5, 1.2, 3.4); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffdfd4, 0.85); rim.position.set(0.2, 3.0, -4.8); scene.add(rim);

      studioDomeMat = new THREE.MeshBasicMaterial({ map: makeStudioTexture(isLight), side: THREE.BackSide, depthWrite: false });
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(28, 24, 16), studioDomeMat));
      floorRing = createFloorRing();
      thoraxGroup = createThoraxReference();
      thoraxGroup.visible = lessonIndex === 0;

      clock = new THREE.Clock();
      stereo = new THREE.StereoCamera();
      stereo.eyeSep = 0.064;

      applyLabBackdrop();
      loadHeartModel();

      let down = false, lastX = 0, lastY = 0;
      renderer.domElement.addEventListener("pointerdown", (e) => {
        if (vrMode) return;
        down = true; userInteracting = true; autoRotate = false; lastX = e.clientX; lastY = e.clientY;
        renderer.domElement.setPointerCapture(e.pointerId);
        syncToolButtons();
      });
      const endDrag = () => { down = false; userInteracting = false; };
      renderer.domElement.addEventListener("pointerup", endDrag);
      renderer.domElement.addEventListener("pointercancel", endDrag);
      renderer.domElement.addEventListener("pointermove", (e) => {
        if (!down || vrMode) return;
        targetRotY += (e.clientX - lastX) * 0.0085;
        targetRotX = Math.max(-1.1, Math.min(1.1, targetRotX + (e.clientY - lastY) * 0.0075));
        lastX = e.clientX; lastY = e.clientY;
      });
      renderer.domElement.addEventListener("wheel", (e) => {
        if (vrMode) return;
        e.preventDefault();
        cameraGoal.z = Math.max(2.2, Math.min(7.5, cameraGoal.z + e.deltaY * 0.0025));
      }, { passive: false });
      let lastTouchDist = 0;
      renderer.domElement.addEventListener("touchmove", (e) => {
        if (vrMode || e.touches.length !== 2) return;
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (lastTouchDist) cameraGoal.z = Math.max(2.2, Math.min(7.5, cameraGoal.z + (lastTouchDist - d) * 0.01));
        lastTouchDist = d;
      }, { passive: true });
      renderer.domElement.addEventListener("touchend", () => { lastTouchDist = 0; });

      function rafLoop() {
        requestAnimationFrame(rafLoop);
        if (currentView !== "lab" && !vrMode) return; // pause 3D work when hidden
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        const damp = 1 - Math.exp(-dt * 4.5);

        if (modelLoaded) {
          if (autoRotate && !vrMode && !userInteracting) targetRotY += dt * 0.24;
          curRotY += (targetRotY - curRotY) * damp;
          curRotX += (targetRotX - curRotX) * damp;
          heartRoot.rotation.y = curRotY;
          heartRoot.rotation.x = curRotX;
          if (thoraxGroup && thoraxGroup.visible) { thoraxGroup.rotation.y = curRotY; thoraxGroup.rotation.x = curRotX; }
          if (beatEnabled) updateCardiacCycle(elapsed);
        }

        if (flowGroup && flowGroup.visible) {
          for (let i = 0; i < flowParticles.length; i++) {
            const p = flowParticles[i];
            p.curve.getPointAt((elapsed * p.speed + p.offset) % 1, tmpPt);
            p.mesh.position.copy(tmpPt);
          }
        }

        cameraRig.position.lerp(cameraGoal, damp);
        cameraTargetCur.lerp(cameraTargetGoal, damp);
        tmpLookMat.lookAt(cameraRig.position, cameraTargetCur, tmpWorldUp);
        tmpTargetQ.setFromRotationMatrix(tmpLookMat);
        cameraRig.quaternion.slerp(tmpTargetQ, damp);

        if (vrMode) {
          camera.quaternion.copy(headDeltaQuaternion);
          const w = host.clientWidth || 1, h = host.clientHeight || 1, half = Math.floor(w / 2);
          camera.aspect = (w / 2) / h;
          camera.updateProjectionMatrix();
          stereo.update(camera);
          renderer.setScissorTest(true);
          renderer.setViewport(0, 0, half, h); renderer.setScissor(0, 0, half, h);
          renderer.render(scene, stereo.cameraL);
          renderer.setViewport(half, 0, w - half, h); renderer.setScissor(half, 0, w - half, h);
          renderer.render(scene, stereo.cameraR);
          renderer.setScissorTest(false);
        } else {
          camera.quaternion.identity();
          renderer.render(scene, camera);
        }
      }
      rafLoop();
      window.addEventListener("resize", resize3D);
    } catch (e) {
      console.error(e);
      showViewerError("WebGL renderer is unavailable on this device.");
    }
  }

  function resize3D() {
    if (!renderer) return;
    const host = $("viewer");
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    camera.aspect = vrMode ? (w / 2) / h : w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  /* ---------------------- Stereoscopic VR Mode ---------------------- */
  function setVr(on) {
    vrMode = !!on;
    document.body.classList.toggle("vr-active", vrMode);
    $("viewer").classList.toggle("vr", vrMode);
    $("vrHud").classList.toggle("active", vrMode);
    const b = bridge();
    if (b && typeof b.setVrImmersive === "function") b.setVrImmersive(vrMode);

    if (vrMode) {
      if (labStudyOnly) setLabMode("3d", true);
      if (!renderer) setupLab();
      autoRotate = false;
      baseHeadQuaternion = null;
      headDeltaQuaternion.identity();
      if (cameraRig) {
        cameraRig.position.copy(cameraGoal);
        cameraTargetCur.copy(cameraTargetGoal);
      }
      if (b && typeof b.startHeadTracking === "function") b.startHeadTracking();
      if (ns) {
        ns.observe({
          conceptId: primaryConceptForLesson(lessonIndex) || "heart.overview",
          activityId: "vr-lesson-" + lessonIndex,
          type: "vr.session-entered",
          context: { mode: "vr" }
        });
      }
      $("vrCaption").textContent = lessons[lessonIndex].title;
      $("vrCaption").classList.add("show");
      feedback("open", "confirm");
      if (prefs.vrAutoNarrate) speakVrText("Welcome to the human heart. Look around naturally. " + lessons[lessonIndex].voice);
    } else {
      if (b && typeof b.stopHeadTracking === "function") b.stopHeadTracking();
      if (ns) {
        ns.observe({
          conceptId: primaryConceptForLesson(lessonIndex) || "heart.overview",
          activityId: "vr-lesson-" + lessonIndex,
          type: "vr.session-completed",
          context: { mode: "vr" }
        });
      }
      stopVoice();
      baseHeadQuaternion = null;
      headDeltaQuaternion.identity();
      if (camera) camera.quaternion.identity();
      applyLessonState();
    }
    syncToolButtons();
    resize3D();
  }

  function startVrCaptions(text) {
    clearInterval(captionTimer);
    captionText = text; captionFallback = true;
    const words = text.trim().split(/\s+/);
    let i = 0; const el = $("vrCaption"); el.classList.add("show");
    const tick = () => {
      el.textContent = words.slice(Math.max(0, i - 4), i + 1).join(" ");
      i++;
      if (i >= words.length) { clearInterval(captionTimer); captionTimer = 0; setTimeout(() => { if (vrMode) el.classList.remove("show"); }, 1300); }
    };
    tick();
    captionTimer = setInterval(tick, Math.round(330 / Math.max(0.7, prefs.voiceRate)));
  }

  function speakVrText(text) {
    if (!vrMode) return;
    startVrCaptions(text);
    speakText(text);
  }

  function changeVrLesson(delta) {
    lessonIndex = Math.max(0, Math.min(lessons.length - 1, lessonIndex + delta));
    stopVoice();
    renderLesson();
    feedback("nav", "select");
    if (vrMode && prefs.vrAutoNarrate) speakVrText(lessons[lessonIndex].voice);
  }

  $("enterVr").addEventListener("click", () => { if (!renderer) setupLab(); setVr(true); });
  $("exitVr").addEventListener("click", () => { setVr(false); feedback("toggleOff", "tap"); });
  $("vrPrevious").addEventListener("click", () => changeVrLesson(-1));
  $("vrNext").addEventListener("click", () => changeVrLesson(1));
  $("vrRecenter").addEventListener("click", () => {
    baseHeadQuaternion = null;
    if (headDeltaQuaternion) headDeltaQuaternion.identity();
    feedback("confirm", "confirm");
  });

  window.onHeadPose = (w, x, y, z) => {
    if (!vrMode || !camera || !tmpSensorQ || !headDeltaQuaternion) return;
    tmpSensorQ.set(x, y, z, w).normalize();
    if (!baseHeadQuaternion) { baseHeadQuaternion = tmpSensorQ.clone(); return; }
    tmpBaseInvQ.copy(baseHeadQuaternion).invert();
    tmpDeltaQ.copy(tmpBaseInvQ).multiply(tmpSensorQ).invert();
    headDeltaQuaternion.slerp(tmpDeltaQ, 0.22);
  };

  /* ---------------------- Lifecycle & Scroll Polish ---------------------- */
  window.addEventListener("scroll", () => {
    const tb = $("topbar");
    if (tb) tb.classList.toggle("scrolled", window.scrollY > 12);
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopVoice();
      sound.suspend();
    } else {
      refreshDeviceState();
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
