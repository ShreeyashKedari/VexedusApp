/* ==========================================================================
   VEXEDUS Sound Design Engine (Web Audio API Procedural Synthesis)
   - Subtle, calm, harmonic UI acoustics (zero external audio files or licenses).
   - Ducks automatically while lesson narration is speaking.
   - Respects enabled toggle, volume slider, Android ringer state & cooldowns.
   ========================================================================== */
(function (global) {
  "use strict";

  const MIN_GAP_MS = {
    tap: 60,
    select: 75,
    toggle: 80,
    nav: 95,
    confirm: 120,
    open: 180,
    success: 220,
    lessonDone: 350,
    error: 180
  };

  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let volume = 0.55;
  let narrationActive = false;
  let ringerNormal = true;
  const lastPlayed = {};

  function ensureContext() {
    if (!enabled || !ringerNormal || volume <= 0.001) return null;
    try {
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch (_e) {
      return null;
    }
  }

  function tone(c, opts) {
    const start = c.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.08;
    const osc = c.createOscillator();
    const g = c.createGain();
    const filter = c.createBiquadFilter();

    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq, start);
    if (opts.toFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.toFreq), start + dur);
    }

    filter.type = opts.filterType || "lowpass";
    filter.frequency.setValueAtTime(opts.cutoff || 2800, start);

    const peak = (opts.gain || 0.14) * (narrationActive ? 0.25 : 1.0);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + (opts.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(masterGain);

    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function play(name) {
    if (!enabled || !ringerNormal || volume <= 0.001) return;
    // Do not play trivial tap/nav clicks over active lesson narration
    if (narrationActive && (name === "tap" || name === "nav" || name === "select")) return;

    const now = performance.now ? performance.now() : Date.now();
    const gap = MIN_GAP_MS[name] || 70;
    if (lastPlayed[name] && now - lastPlayed[name] < gap) return;
    lastPlayed[name] = now;

    const c = ensureContext();
    if (!c || !masterGain) return;
    masterGain.gain.setTargetAtTime(volume, c.currentTime, 0.015);

    switch (name) {
      case "tap":
        tone(c, { freq: 420, toFreq: 290, duration: 0.042, gain: 0.08, cutoff: 1800, type: "sine" });
        break;
      case "select":
        tone(c, { freq: 523.25, duration: 0.095, gain: 0.09, cutoff: 2600, type: "triangle" });
        tone(c, { freq: 1046.5, duration: 0.075, gain: 0.028, cutoff: 3200, type: "sine" });
        break;
      case "nav":
        tone(c, { freq: 392, toFreq: 440, duration: 0.07, gain: 0.07, cutoff: 1900, type: "sine" });
        break;
      case "toggleOn":
        tone(c, { freq: 440, duration: 0.07, gain: 0.08, cutoff: 2400, type: "sine" });
        tone(c, { freq: 659.25, delay: 0.032, duration: 0.09, gain: 0.075, cutoff: 2800, type: "sine" });
        break;
      case "toggleOff":
        tone(c, { freq: 523.25, duration: 0.06, gain: 0.07, cutoff: 1800, type: "sine" });
        tone(c, { freq: 392, delay: 0.032, duration: 0.08, gain: 0.06, cutoff: 1500, type: "sine" });
        break;
      case "confirm":
        tone(c, { freq: 587.33, duration: 0.09, gain: 0.10, cutoff: 2600, type: "sine" });
        tone(c, { freq: 880, delay: 0.04, duration: 0.12, gain: 0.07, cutoff: 3200, type: "triangle" });
        break;
      case "open":
        // Calm airy harmonic swell (C5 + G5)
        tone(c, { freq: 392, toFreq: 523.25, duration: 0.22, attack: 0.025, gain: 0.09, cutoff: 2200, type: "sine" });
        tone(c, { freq: 587.33, delay: 0.055, toFreq: 783.99, duration: 0.24, attack: 0.025, gain: 0.055, cutoff: 2600, type: "sine" });
        break;
      case "success":
        tone(c, { freq: 523.25, duration: 0.14, gain: 0.10, cutoff: 2800, type: "sine" });
        tone(c, { freq: 659.25, delay: 0.055, duration: 0.18, gain: 0.095, cutoff: 3000, type: "sine" });
        tone(c, { freq: 783.99, delay: 0.11, duration: 0.24, gain: 0.08, cutoff: 3200, type: "sine" });
        break;
      case "lessonDone":
        // Warm scientific triad arpeggio
        tone(c, { freq: 440, duration: 0.18, gain: 0.09, cutoff: 2400, type: "sine" });
        tone(c, { freq: 554.37, delay: 0.07, duration: 0.20, gain: 0.085, cutoff: 2600, type: "sine" });
        tone(c, { freq: 659.25, delay: 0.14, duration: 0.28, gain: 0.085, cutoff: 2800, type: "sine" });
        tone(c, { freq: 880, delay: 0.21, duration: 0.34, gain: 0.06, cutoff: 3000, type: "triangle" });
        break;
      case "error":
        tone(c, { freq: 246.94, toFreq: 210, duration: 0.11, gain: 0.10, cutoff: 950, type: "triangle" });
        tone(c, { freq: 196, toFreq: 165, delay: 0.08, duration: 0.14, gain: 0.09, cutoff: 800, type: "triangle" });
        break;
    }
  }

  function suspend() {
    if (ctx && ctx.state === "running") {
      ctx.suspend().catch(() => {});
    }
  }

  global.VexedusSound = {
    play,
    unlock() { ensureContext(); },
    setEnabled(flag) { enabled = !!flag; },
    setVolume(v) { volume = Math.max(0, Math.min(1, Number(v) || 0)); if (masterGain && ctx) masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.02); },
    setNarrationActive(flag) { narrationActive = !!flag; },
    setRingerNormal(flag) { ringerNormal = !!flag; },
    suspend,
    isEnabled() { return enabled; },
    getVolume() { return volume; }
  };
})(window);
