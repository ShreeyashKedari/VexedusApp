/* ==========================================================================
   VEXEDUS Unified Audio Mixer, Scientific SFX & Ambience Engine (v1.5)
   - Zero external copyrighted audio files; 100% Web Audio procedural synthesis.
   - Separate mix buses: Master, SFX, Ambience, Music (plus Narration sync).
   - Ducks music & ambience cleanly while narration is speaking.
   - Spatial stereo panning via StereoPannerNode where supported.
   - Clean scene teardown via stopSceneAudio().
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(root);
  } else {
    const api = factory(root);
    root.VexedusAudio = api;
    root.VexedusSound = api; // Backward-compatible alias
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (global) {
  "use strict";

  const MIN_GAP_MS = {
    tap: 60,
    select: 75,
    raySelect: 65,
    toggle: 80,
    nav: 95,
    confirm: 120,
    open: 180,
    success: 220,
    lessonDone: 350,
    error: 180,
    heartbeatLub: 200,
    heartbeatDub: 200,
    orbitLaunch: 220,
    horizonCross: 250,
    bondBreak: 120,
    bondForm: 140
  };

  let ctx = null;
  let compNode = null;
  let masterNode = null;
  let buses = { sfx: null, ambience: null, music: null };

  const state = {
    enabled: true,
    muted: false,
    masterVolume: 0.9,
    sfxVolume: 0.55,
    ambienceVolume: 0.35,
    musicVolume: 0.18,
    narrationVolume: 1.0,
    narrationActive: false,
    ringerNormal: true,
    ambienceKind: "none"
  };

  const lastPlayed = {};
  let activeAmbienceNodes = [];
  let activeMusicNodes = [];
  let musicPlaying = false;

  function canAudioPlay() {
    return state.enabled && !state.muted && state.ringerNormal && state.masterVolume > 0.001;
  }

  function ensureContext() {
    if (!canAudioPlay()) return null;
    try {
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        compNode = ctx.createDynamicsCompressor();
        masterNode = ctx.createGain();
        buses.sfx = ctx.createGain();
        buses.ambience = ctx.createGain();
        buses.music = ctx.createGain();

        buses.sfx.connect(compNode);
        buses.ambience.connect(compNode);
        buses.music.connect(compNode);
        compNode.connect(masterNode);
        masterNode.connect(ctx.destination);
        syncGains();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch (_e) {
      return null;
    }
  }

  function syncGains() {
    if (!ctx || !masterNode) return;
    const now = ctx.currentTime;
    const duck = state.narrationActive ? 0.28 : 1.0;
    const mVol = state.muted || !state.ringerNormal ? 0 : state.masterVolume;
    masterNode.gain.setTargetAtTime(mVol, now, 0.03);
    if (buses.sfx) buses.sfx.gain.setTargetAtTime(state.enabled ? state.sfxVolume : 0, now, 0.02);
    if (buses.ambience) buses.ambience.gain.setTargetAtTime(state.enabled ? state.ambienceVolume * duck : 0, now, 0.08);
    if (buses.music) buses.music.gain.setTargetAtTime(state.enabled ? state.musicVolume * (state.narrationActive ? 0.18 : 1.0) : 0, now, 0.1);
  }

  function connectWithOptionalPan(c, node, dest, panX) {
    if (typeof panX === "number" && Number.isFinite(panX) && typeof c.createStereoPanner === "function") {
      const panner = c.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panX)), c.currentTime);
      node.connect(panner);
      panner.connect(dest);
    } else {
      node.connect(dest);
    }
  }

  function tone(c, opts) {
    const start = c.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.08;
    const osc = c.createOscillator();
    const g = c.createGain();
    const filter = c.createBiquadFilter();

    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(Math.max(25, opts.freq), start);
    if (opts.toFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, opts.toFreq), start + dur);
    }

    filter.type = opts.filterType || "lowpass";
    filter.frequency.setValueAtTime(opts.cutoff || 2800, start);

    const duckSfx = state.narrationActive && opts.duckOnVoice !== false ? 0.42 : 1.0;
    const peak = (opts.gain || 0.14) * duckSfx;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + (opts.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(g);
    connectWithOptionalPan(c, g, buses.sfx, opts.pan);

    osc.start(start);
    osc.stop(start + dur + 0.025);
  }

  function play(name, panX) {
    if (!canAudioPlay() || state.sfxVolume <= 0.001) return;
    if (state.narrationActive && (name === "tap" || name === "nav" || name === "select")) return;

    const now = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    const gap = MIN_GAP_MS[name] || 70;
    if (lastPlayed[name] && now - lastPlayed[name] < gap) return;
    lastPlayed[name] = now;

    const c = ensureContext();
    if (!c || !buses.sfx) return;
    syncGains();

    switch (name) {
      /* --- UI Cues --- */
      case "tap":
        tone(c, { freq: 420, toFreq: 290, duration: 0.042, gain: 0.08, cutoff: 1800, pan: panX });
        break;
      case "select":
        tone(c, { freq: 523.25, duration: 0.09, gain: 0.085, cutoff: 2600, type: "triangle", pan: panX });
        tone(c, { freq: 1046.5, duration: 0.07, gain: 0.025, cutoff: 3200, pan: panX });
        break;
      case "raySelect":
        tone(c, { freq: 659.25, toFreq: 783.99, duration: 0.085, gain: 0.09, cutoff: 3200, pan: panX });
        break;
      case "nav":
        tone(c, { freq: 392, toFreq: 440, duration: 0.07, gain: 0.07, cutoff: 1900 });
        break;
      case "toggleOn":
        tone(c, { freq: 440, duration: 0.07, gain: 0.08, cutoff: 2400 });
        tone(c, { freq: 659.25, delay: 0.032, duration: 0.09, gain: 0.075, cutoff: 2800 });
        break;
      case "toggleOff":
        tone(c, { freq: 523.25, duration: 0.06, gain: 0.07, cutoff: 1800 });
        tone(c, { freq: 392, delay: 0.032, duration: 0.08, gain: 0.06, cutoff: 1500 });
        break;
      case "confirm":
        tone(c, { freq: 587.33, duration: 0.09, gain: 0.10, cutoff: 2600 });
        tone(c, { freq: 880, delay: 0.04, duration: 0.12, gain: 0.07, cutoff: 3200, type: "triangle" });
        break;
      case "open":
        tone(c, { freq: 392, toFreq: 523.25, duration: 0.22, attack: 0.025, gain: 0.09, cutoff: 2200 });
        tone(c, { freq: 587.33, delay: 0.055, toFreq: 783.99, duration: 0.24, attack: 0.025, gain: 0.055, cutoff: 2600 });
        break;
      case "success":
        tone(c, { freq: 523.25, duration: 0.14, gain: 0.10, cutoff: 2800 });
        tone(c, { freq: 659.25, delay: 0.055, duration: 0.18, gain: 0.095, cutoff: 3000 });
        tone(c, { freq: 783.99, delay: 0.11, duration: 0.24, gain: 0.08, cutoff: 3200 });
        break;
      case "lessonDone":
        tone(c, { freq: 440, duration: 0.18, gain: 0.09, cutoff: 2400 });
        tone(c, { freq: 554.37, delay: 0.07, duration: 0.20, gain: 0.085, cutoff: 2600 });
        tone(c, { freq: 659.25, delay: 0.14, duration: 0.28, gain: 0.085, cutoff: 2800 });
        tone(c, { freq: 880, delay: 0.21, duration: 0.34, gain: 0.06, cutoff: 3000, type: "triangle" });
        break;
      case "error":
        tone(c, { freq: 246.94, toFreq: 210, duration: 0.11, gain: 0.10, cutoff: 950, type: "triangle" });
        tone(c, { freq: 196, toFreq: 165, delay: 0.08, duration: 0.14, gain: 0.09, cutoff: 800, type: "triangle" });
        break;

      /* --- Scientific Experience Cues --- */
      case "heartbeatLub":
        tone(c, { freq: 74, toFreq: 42, duration: 0.11, attack: 0.008, gain: 0.18, cutoff: 180, type: "sine", pan: panX });
        break;
      case "heartbeatDub":
        tone(c, { freq: 92, toFreq: 54, duration: 0.085, attack: 0.006, gain: 0.14, cutoff: 220, type: "sine", pan: panX });
        break;
      case "orbitLaunch":
        tone(c, { freq: 293.66, toFreq: 587.33, duration: 0.22, attack: 0.015, gain: 0.11, cutoff: 2400, type: "sine", pan: panX });
        break;
      case "horizonCross":
        tone(c, { freq: 196, toFreq: 55, duration: 0.36, attack: 0.01, gain: 0.16, cutoff: 700, type: "triangle", pan: panX });
        break;
      case "bondBreak":
        tone(c, { freq: 680, toFreq: 310, duration: 0.065, attack: 0.004, gain: 0.085, cutoff: 2400, type: "triangle", pan: panX });
        break;
      case "bondForm":
        tone(c, { freq: 440, duration: 0.08, gain: 0.08, cutoff: 2600, pan: panX });
        tone(c, { freq: 659.25, delay: 0.03, duration: 0.12, gain: 0.075, cutoff: 2900, pan: panX });
        break;
    }
  }

  function stopAmbience() {
    activeAmbienceNodes.forEach((n) => {
      try { if (n.stop) n.stop(); n.disconnect(); } catch (_e) {}
    });
    activeAmbienceNodes = [];
    state.ambienceKind = "none";
  }

  function setAmbience(kind) {
    const next = kind || "none";
    if (next === state.ambienceKind && activeAmbienceNodes.length > 0) return;
    stopAmbience();
    state.ambienceKind = next;
    if (next === "none" || !canAudioPlay() || state.ambienceVolume <= 0.001) return;

    const c = ensureContext();
    if (!c || !buses.ambience) return;
    syncGains();

    // Gentle low-CPU procedural soundscapes (never loud; fade cleanly on exit)
    const specs = {
      heart: [
        { freq: 65.41, type: "sine", gain: 0.10, cutoff: 180 },
        { freq: 130.81, type: "sine", gain: 0.04, cutoff: 260 }
      ],
      space: [
        { freq: 55.0, type: "sine", gain: 0.12, cutoff: 190 },
        { freq: 82.41, type: "triangle", gain: 0.05, cutoff: 240 },
        { freq: 110.0, type: "sine", gain: 0.04, cutoff: 320 }
      ],
      chemistry: [
        { freq: 146.83, type: "sine", gain: 0.05, cutoff: 360 },
        { freq: 220.0, type: "sine", gain: 0.035, cutoff: 440 }
      ]
    }[next];
    if (!specs) return;

    specs.forEach((sp) => {
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = sp.type;
      osc.frequency.setValueAtTime(sp.freq, c.currentTime);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(sp.cutoff, c.currentTime);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.linearRampToValueAtTime(sp.gain, c.currentTime + 0.6);
      osc.connect(flt);
      flt.connect(g);
      g.connect(buses.ambience);
      osc.start();
      activeAmbienceNodes.push(osc, flt, g);
    });
  }

  function stopMusic() {
    activeMusicNodes.forEach((n) => {
      try { if (n.stop) n.stop(); n.disconnect(); } catch (_e) {}
    });
    activeMusicNodes = [];
    musicPlaying = false;
  }

  function setMusicActive(on) {
    if (!on) { stopMusic(); return; }
    if (musicPlaying || !canAudioPlay() || state.musicVolume <= 0.001) return;
    const c = ensureContext();
    if (!c || !buses.music) return;
    syncGains();
    musicPlaying = true;
    [196.0, 293.66, 392.0].forEach((hz, idx) => {
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, c.currentTime);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(520, c.currentTime);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.linearRampToValueAtTime(0.055 / (idx + 1), c.currentTime + 1.0);
      osc.connect(flt); flt.connect(g); g.connect(buses.music);
      osc.start();
      activeMusicNodes.push(osc, flt, g);
    });
  }

  function stopSceneAudio() {
    stopAmbience();
    stopMusic();
  }

  function suspend() {
    stopSceneAudio();
    if (ctx && ctx.state === "running") {
      ctx.suspend().catch(() => {});
    }
  }

  return {
    play,
    playSpatial(name, panX) { play(name, panX); },
    unlock() { return ensureContext(); },
    setEnabled(flag) { state.enabled = !!flag; if (!state.enabled) stopSceneAudio(); syncGains(); },
    setMuted(flag) { state.muted = !!flag; if (state.muted) stopSceneAudio(); syncGains(); },
    setMasterVolume(v) { state.masterVolume = Math.max(0, Math.min(1, Number(v) || 0)); syncGains(); },
    setVolume(v) { state.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0)); syncGains(); },
    setBusVolume(bus, v) {
      const val = Math.max(0, Math.min(1, Number(v) || 0));
      if (bus === "sfx") state.sfxVolume = val;
      else if (bus === "ambience") state.ambienceVolume = val;
      else if (bus === "music") state.musicVolume = val;
      else if (bus === "narration") state.narrationVolume = val;
      else if (bus === "master") state.masterVolume = val;
      syncGains();
    },
    setAmbience,
    setMusicActive,
    stopAmbience,
    stopMusic,
    stopSceneAudio,
    setNarrationActive(flag) { state.narrationActive = !!flag; syncGains(); },
    setRingerNormal(flag) { state.ringerNormal = !!flag; if (!state.ringerNormal) stopSceneAudio(); syncGains(); },
    suspend,
    isEnabled() { return state.enabled; },
    getVolume() { return state.sfxVolume; },
    getMixerState() { return Object.assign({}, state); }
  };
});
