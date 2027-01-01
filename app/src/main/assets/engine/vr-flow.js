/* ==========================================================================
   VEXEDUS Autonomous VR Preparation & Countdown Flow (Milestone B)
   State machine: IDLE -> PREPARING -> COUNTDOWN -> ACTIVE -> IDLE
   Enforces bounded headset-insertion countdown (5–10s, default 6s), safe
   cancellation on Back/pause/exit, and clear distinction between autonomous
   cinematic VR playback and manual VR inspection.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusVrFlow = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const STATES = Object.freeze({
    IDLE: "IDLE",
    PREPARING: "PREPARING",
    COUNTDOWN: "COUNTDOWN",
    ACTIVE: "ACTIVE"
  });

  const MIN_COUNTDOWN_SEC = 5;
  const MAX_COUNTDOWN_SEC = 15;
  const DEFAULT_COUNTDOWN_SEC = 12;

  function clampCountdownSec(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return DEFAULT_COUNTDOWN_SEC;
    return Math.max(MIN_COUNTDOWN_SEC, Math.min(MAX_COUNTDOWN_SEC, n));
  }

  function createController(options) {
    const opts = options || {};
    const onState = opts.onState || (() => {});
    const onTick = opts.onTick || (() => {});
    const onReadyToEnter = opts.onReadyToEnter || (() => {});
    const onCancel = opts.onCancel || (() => {});
    const onExit = opts.onExit || (() => {});
    const setTimer = opts.setIntervalFn || ((fn, ms) => setInterval(fn, ms));
    const clearTimer = opts.clearIntervalFn || ((id) => clearInterval(id));

    let state = STATES.IDLE;
    let totalSec = clampCountdownSec(opts.countdownSec);
    let remainingSec = 0;
    let timerId = null;
    let experienceId = null;
    let autonomous = false;
    let sessionId = 0;

    function snapshot() {
      return {
        state,
        experienceId,
        autonomous,
        totalSec,
        remainingSec,
        progress: totalSec > 0 && state === STATES.COUNTDOWN
          ? Math.max(0, Math.min(1, (totalSec - remainingSec) / totalSec))
          : (state === STATES.ACTIVE ? 1 : 0)
      };
    }

    function stopTimer() {
      if (timerId !== null) {
        clearTimer(timerId);
        timerId = null;
      }
    }

    function emitState(reason) {
      onState(snapshot(), reason || "");
    }

    function enterActiveNow(reason) {
      if (state !== STATES.PREPARING && state !== STATES.COUNTDOWN) return false;
      stopTimer();
      const currentSession = sessionId;
      remainingSec = 0;
      state = STATES.ACTIVE;
      emitState(reason || "enter");
      onReadyToEnter(snapshot(), currentSession);
      return true;
    }

    function begin(expId, cfg) {
      const c = cfg || {};
      stopTimer();
      sessionId += 1;
      experienceId = expId || null;
      autonomous = !!c.autonomous;
      totalSec = clampCountdownSec(c.countdownSec !== undefined ? c.countdownSec : totalSec);
      remainingSec = totalSec;
      state = STATES.PREPARING;
      emitState("prepare");

      // Caller may pass startCountdownImmediately: false to wait for async asset prep.
      if (c.startCountdownImmediately !== false) {
        startCountdown();
      }
      return snapshot();
    }

    function startCountdown() {
      if (state !== STATES.PREPARING) return false;
      stopTimer();
      const mySession = sessionId;
      state = STATES.COUNTDOWN;
      remainingSec = totalSec;
      emitState("countdown-start");
      onTick(snapshot());

      timerId = setTimer(() => {
        if (mySession !== sessionId || state !== STATES.COUNTDOWN) {
          stopTimer();
          return;
        }
        remainingSec = Math.max(0, remainingSec - 1);
        onTick(snapshot());
        if (remainingSec <= 0) {
          enterActiveNow("countdown-complete");
        }
      }, 1000);
      return true;
    }

    function startNow() {
      return enterActiveNow("skip-countdown");
    }

    function cancel(reason) {
      if (state === STATES.IDLE || state === STATES.ACTIVE) return false;
      stopTimer();
      sessionId += 1;
      const prev = snapshot();
      state = STATES.IDLE;
      remainingSec = 0;
      experienceId = null;
      autonomous = false;
      emitState(reason || "cancelled");
      onCancel(prev, reason || "cancelled");
      return true;
    }

    function exit(reason) {
      if (state === STATES.IDLE) return false;
      stopTimer();
      sessionId += 1;
      const prev = snapshot();
      const wasActive = state === STATES.ACTIVE;
      state = STATES.IDLE;
      remainingSec = 0;
      experienceId = null;
      autonomous = false;
      emitState(reason || "exit");
      if (wasActive) onExit(prev, reason || "exit");
      else onCancel(prev, reason || "exit");
      return true;
    }

    function setCountdownSec(sec) {
      totalSec = clampCountdownSec(sec);
      return totalSec;
    }

    return {
      begin,
      startCountdown,
      startNow,
      cancel,
      exit,
      setCountdownSec,
      getState() { return state; },
      getSnapshot: snapshot,
      isPending() { return state === STATES.PREPARING || state === STATES.COUNTDOWN; },
      isActive() { return state === STATES.ACTIVE; }
    };
  }

  return {
    STATES,
    MIN_COUNTDOWN_SEC,
    MAX_COUNTDOWN_SEC,
    DEFAULT_COUNTDOWN_SEC,
    clampCountdownSec,
    createController
  };
});
