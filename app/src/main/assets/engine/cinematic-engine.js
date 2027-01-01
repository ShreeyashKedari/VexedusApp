/* ==========================================================================
   VEXEDUS Autonomous Cinematic Playback Engine (v2.1)
   Reusable, deterministic, event-driven orchestrator coordinating:
     - Playback state machine:
         INITIALIZING -> READY -> PLAYING <-> PAUSED
         PLAYING <-> TRANSITIONING -> PLAYING | COMPLETED | ERROR | STOPPED
     - Single active session token (runId) preventing overlapping timelines.
     - Single clock stepped via requestAnimationFrame (no chained setTimeouts).
     - Coordinated camera choreography, experience actions, narration
       completion/failure, animation events, audio SFX cues, timeouts,
       error recovery, cancellation, and full resource cleanup.
   Zero hardcoded experience identifiers or scene internals.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusCinematicEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const STATES = Object.freeze({
    INITIALIZING: "INITIALIZING",
    READY: "READY",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    TRANSITIONING: "TRANSITIONING",
    COMPLETED: "COMPLETED",
    ERROR: "ERROR",
    STOPPED: "STOPPED"
  });

  const VALID_TRANSITIONS = Object.freeze({
    INITIALIZING: new Set([STATES.READY, STATES.ERROR, STATES.STOPPED]),
    READY: new Set([STATES.INITIALIZING, STATES.PLAYING, STATES.ERROR, STATES.STOPPED]),
    PLAYING: new Set([STATES.PAUSED, STATES.TRANSITIONING, STATES.COMPLETED, STATES.ERROR, STATES.STOPPED]),
    PAUSED: new Set([STATES.PLAYING, STATES.TRANSITIONING, STATES.ERROR, STATES.STOPPED]),
    TRANSITIONING: new Set([STATES.PLAYING, STATES.PAUSED, STATES.COMPLETED, STATES.ERROR, STATES.STOPPED]),
    COMPLETED: new Set([STATES.INITIALIZING, STATES.READY, STATES.PLAYING, STATES.STOPPED]),
    ERROR: new Set([STATES.INITIALIZING, STATES.READY, STATES.STOPPED]),
    STOPPED: new Set([STATES.INITIALIZING, STATES.READY, STATES.PLAYING, STATES.ERROR])
  });

  const VALID_CAMERA_ACTIONS = new Set([
    "approach",
    "orbit",
    "trackTarget",
    "dolly",
    "zoom",
    "establishing",
    "closeUp",
    "flyThrough",
    "interpolate",
    "focus"
  ]);

  function validateSequence(sequence) {
    const errors = [];
    if (!Array.isArray(sequence) || sequence.length === 0) {
      return { valid: false, errors: ["Cinematic sequence must be a non-empty array"] };
    }
    const seenIds = new Set();
    sequence.forEach((cue, i) => {
      if (!cue || typeof cue !== "object") {
        errors.push(`Cue ${i} must be an object`);
        return;
      }
      if (!cue.id || typeof cue.id !== "string") {
        errors.push(`Cue ${i} missing string id`);
      } else if (seenIds.has(cue.id)) {
        errors.push(`Duplicate cue id: ${cue.id}`);
      } else {
        seenIds.add(cue.id);
      }
      if (cue.camera && (!cue.camera.action || !VALID_CAMERA_ACTIONS.has(cue.camera.action))) {
        errors.push(`Cue '${cue.id || i}' has unsupported camera action '${cue.camera && cue.camera.action}'`);
      }
      if (typeof cue.durationSec === "number" && (!Number.isFinite(cue.durationSec) || cue.durationSec < 0)) {
        errors.push(`Cue '${cue.id || i}' has invalid durationSec`);
      }
      if (typeof cue.timeoutSec === "number" && (!Number.isFinite(cue.timeoutSec) || cue.timeoutSec <= 0)) {
        errors.push(`Cue '${cue.id || i}' has invalid timeoutSec`);
      }
      if (cue.trigger === "event" && !cue.triggerEvent) {
        errors.push(`Cue '${cue.id || i}' uses event trigger without triggerEvent`);
      }
    });
    return { valid: errors.length === 0, errors };
  }

  function createEngine(adapters) {
    const deps = adapters || {};

    let state = STATES.STOPPED;
    let sequence = [];
    let experienceId = null;
    let runId = 0;
    let activeController = null;
    let cueIndex = -1;
    let totalElapsedSec = 0;
    let cueElapsedSec = 0;
    let pauseAfterTimer = 0;
    let waitingDelaySec = 0;
    let transitionTimer = 0;
    let lastError = null;
    let pausedFromState = null;

    // Active cue runtime state
    let cuePhase = "idle"; // "idle" | "await-trigger" | "delay" | "running" | "pause-after"
    let waitCamera = false;
    let waitNarration = false;
    let waitTime = false;
    let pendingEvents = new Set();
    let seenEvents = new Set();
    let activeCue = null;
    let cueHadRecoverableError = false;
    let narrationStartedForCue = false;
    let cameraStartedForCue = false;
    let minHoldSec = 0;
    let timeoutSec = 35;

    // Diagnostics / perf timing
    const metrics = {
      cuesExecuted: 0,
      cuesCompleted: 0,
      recoverableErrors: 0,
      timeouts: 0,
      lastCueStartAtSec: 0,
      schedulingDriftsMs: [],
      cueLog: []
    };

    const listeners = {
      onStateChange: typeof deps.onStateChange === "function" ? deps.onStateChange : () => {},
      onCueChange: typeof deps.onCueChange === "function" ? deps.onCueChange : () => {},
      onProgress: typeof deps.onProgress === "function" ? deps.onProgress : () => {},
      onComplete: typeof deps.onComplete === "function" ? deps.onComplete : () => {},
      onError: typeof deps.onError === "function" ? deps.onError : () => {}
    };

    function getCameraAdapter() { return typeof deps.getCamera === "function" ? deps.getCamera() : deps.camera || null; }
    function getNarrationAdapter() { return typeof deps.getNarration === "function" ? deps.getNarration() : deps.narration || null; }
    function getAudioAdapter() { return typeof deps.getAudio === "function" ? deps.getAudio() : deps.audio || null; }
    function getActionRunner() { return typeof deps.executeAction === "function" ? deps.executeAction : null; }
    function getStageApplier() { return typeof deps.applyStage === "function" ? deps.applyStage : null; }
    function getNarrationText() { return typeof deps.resolveNarrationText === "function" ? deps.resolveNarrationText : null; }
    function getTimeScale() {
      const s = typeof deps.getSpeed === "function" ? Number(deps.getSpeed()) : 1.0;
      return Number.isFinite(s) && s > 0 ? s : 1.0;
    }

    function snapshot() {
      const total = sequence.length;
      const clampedIdx = Math.max(0, Math.min(total - 1, cueIndex));
      const baseProg = total > 0 ? Math.max(0, cueIndex) / total : 0;
      const cueFrac = (total > 0 && activeCue && cuePhase === "running")
        ? Math.min(0.95, cueElapsedSec / Math.max(1.5, activeCue.durationSec || 6.0)) / total
        : 0;
      return {
        state,
        experienceId,
        runId,
        cueIndex,
        totalCues: total,
        cueId: activeCue ? activeCue.id : null,
        stageIndex: activeCue && typeof activeCue.stageIndex === "number" ? activeCue.stageIndex : null,
        cuePhase,
        elapsedSec: Number(totalElapsedSec.toFixed(3)),
        cueElapsedSec: Number(cueElapsedSec.toFixed(3)),
        progress: state === STATES.COMPLETED ? 1 : Math.min(0.99, Number((baseProg + cueFrac).toFixed(4))),
        error: lastError,
        metrics: {
          cuesExecuted: metrics.cuesExecuted,
          cuesCompleted: metrics.cuesCompleted,
          recoverableErrors: metrics.recoverableErrors,
          timeouts: metrics.timeouts,
          maxDriftMs: metrics.schedulingDriftsMs.length ? Math.max(...metrics.schedulingDriftsMs) : 0,
          cueLog: metrics.cueLog.slice()
        },
        activeCueIndex: total > 0 && cueIndex >= 0 ? clampedIdx : -1
      };
    }

    function transition(nextState, meta) {
      if (state === nextState) return { ok: true, state };
      const allowed = VALID_TRANSITIONS[state];
      if (!allowed || !allowed.has(nextState)) {
        return { ok: false, reason: `Invalid transition from ${state} to ${nextState}` };
      }
      const prev = state;
      state = nextState;
      const snap = snapshot();
      listeners.onStateChange(snap, prev, meta || {});
      return { ok: true, state, prev };
    }

    function cancelActiveSubsystems(reason) {
      const cam = getCameraAdapter();
      if (cam && typeof cam.cancelAction === "function") {
        cam.cancelAction(reason || "cinematic-stop");
      }
      if (cam && typeof cam.setActionPaused === "function") {
        cam.setActionPaused(false);
      }
      const nar = getNarrationAdapter();
      if (nar && typeof nar.stop === "function") {
        nar.stop(true);
      }
    }

    function resetCueFlags() {
      cuePhase = "idle";
      waitCamera = false;
      waitNarration = false;
      waitTime = false;
      pendingEvents.clear();
      pauseAfterTimer = 0;
      waitingDelaySec = 0;
      transitionTimer = 0;
      cueElapsedSec = 0;
      cueHadRecoverableError = false;
      narrationStartedForCue = false;
      cameraStartedForCue = false;
      minHoldSec = 0;
      timeoutSec = 35;
    }

    function load(expId, seq, opts) {
      const options = opts || {};
      // Cancel any existing run first to ensure exclusive control
      if (state === STATES.PLAYING || state === STATES.PAUSED || state === STATES.TRANSITIONING) {
        stop("reload");
      }
      lastError = null;
      const initRes = transition(STATES.INITIALIZING, { experienceId: expId });
      if (!initRes.ok) {
        state = STATES.INITIALIZING;
        listeners.onStateChange(snapshot(), "UNKNOWN", { forced: true });
      }

      const check = validateSequence(seq);
      if (!check.valid) {
        lastError = check.errors.join("; ");
        sequence = [];
        experienceId = expId || null;
        cueIndex = -1;
        activeCue = null;
        transition(STATES.ERROR, { error: lastError });
        listeners.onError({ code: "INVALID_TIMELINE", message: lastError, fatal: true, experienceId });
        return { ok: false, errors: check.errors };
      }

      experienceId = expId || null;
      sequence = seq.map((c) => Object.assign({}, c));
      cueIndex = -1;
      activeCue = null;
      totalElapsedSec = 0;
      seenEvents.clear();
      metrics.cuesExecuted = 0;
      metrics.cuesCompleted = 0;
      metrics.recoverableErrors = 0;
      metrics.timeouts = 0;
      metrics.schedulingDriftsMs = [];
      metrics.cueLog = [];
      resetCueFlags();

      const readyRes = transition(STATES.READY, { experienceId, totalCues: sequence.length });
      if (options.autoPlay) {
        return start();
      }
      return { ok: readyRes.ok, totalCues: sequence.length, state };
    }

    function handleFatalError(code, message) {
      cancelActiveSubsystems("error");
      resetCueFlags();
      activeController = null;
      lastError = message || code;
      transition(STATES.ERROR, { code, error: lastError });
      listeners.onError({ code, message: lastError, fatal: true, experienceId, cueId: activeCue ? activeCue.id : null });
    }

    function handleRecoverableIssue(code, message) {
      metrics.recoverableErrors += 1;
      cueHadRecoverableError = true;
      listeners.onError({
        code,
        message: message || code,
        fatal: false,
        experienceId,
        cueId: activeCue ? activeCue.id : null
      });
    }

    function start(options) {
      const opts = options || {};
      if (state === STATES.PLAYING || state === STATES.TRANSITIONING) {
        return { ok: false, reason: "Already playing", state };
      }
      if (state === STATES.PAUSED) {
        return resume();
      }
      if (!sequence.length) {
        return { ok: false, reason: "No cinematic sequence loaded", state };
      }
      if (state === STATES.ERROR) {
        return { ok: false, reason: "Engine in ERROR state; reload sequence first", state };
      }

      // Exclusivity guard: increment runId so all old async callbacks become no-ops
      runId += 1;
      activeController = runId;
      lastError = null;
      totalElapsedSec = 0;
      seenEvents.clear();
      metrics.cuesExecuted = 0;
      metrics.cuesCompleted = 0;
      metrics.recoverableErrors = 0;
      metrics.timeouts = 0;
      metrics.schedulingDriftsMs = [];
      metrics.cueLog = [];
      cueIndex = typeof opts.startIndex === "number" ? Math.max(0, Math.min(sequence.length - 1, opts.startIndex)) - 1 : -1;

      const tRes = transition(STATES.PLAYING, { runId, experienceId });
      if (!tRes.ok) return tRes;

      advanceToNextCue(runId);
      return { ok: true, runId, state };
    }

    function advanceToNextCue(token) {
      if (token !== activeController) return;
      if (state !== STATES.PLAYING && state !== STATES.TRANSITIONING) return;

      resetCueFlags();
      cueIndex += 1;

      if (cueIndex >= sequence.length) {
        activeCue = null;
        activeController = null;
        transition(STATES.COMPLETED, { elapsedSec: totalElapsedSec });
        listeners.onProgress(snapshot());
        listeners.onComplete(snapshot());
        return;
      }

      activeCue = sequence[cueIndex];
      metrics.cuesExecuted += 1;
      metrics.lastCueStartAtSec = totalElapsedSec;

      if (activeCue.trigger === "event" && activeCue.triggerEvent) {
        if (seenEvents.has(activeCue.triggerEvent)) {
          beginCueDelayOrRun(token);
        } else {
          cuePhase = "await-trigger";
          transition(STATES.TRANSITIONING, { waitingForEvent: activeCue.triggerEvent, cueId: activeCue.id });
          timeoutSec = typeof activeCue.timeoutSec === "number" ? activeCue.timeoutSec : 20.0;
          listeners.onCueChange(activeCue, cueIndex, sequence.length, snapshot());
          listeners.onProgress(snapshot());
        }
        return;
      }

      beginCueDelayOrRun(token);
    }

    function beginCueDelayOrRun(token) {
      if (token !== activeController || !activeCue) return;
      if (state === STATES.TRANSITIONING) transition(STATES.PLAYING, { cueId: activeCue.id });
      const delay = typeof activeCue.delaySec === "number" && activeCue.delaySec > 0 ? activeCue.delaySec : 0;
      if (delay > 0) {
        cuePhase = "delay";
        waitingDelaySec = delay;
        listeners.onCueChange(activeCue, cueIndex, sequence.length, snapshot());
        listeners.onProgress(snapshot());
      } else {
        executeCue(token);
      }
    }

    function executeCue(token) {
      if (token !== activeController || !activeCue) return;
      const cue = activeCue;
      cuePhase = "running";
      cueElapsedSec = 0;
      timeoutSec = typeof cue.timeoutSec === "number" ? cue.timeoutSec : 35.0;
      minHoldSec = typeof cue.durationSec === "number" ? cue.durationSec : 0;
      metrics.cueLog.push({ id: cue.id, startedAtSec: Number(totalElapsedSec.toFixed(3)) });

      // Parse wait requirements
      const waitList = Array.isArray(cue.waitFor)
        ? cue.waitFor.slice()
        : (cue.waitFor === "time" ? ["time"] : null);

      waitCamera = false;
      waitNarration = false;
      waitTime = false;
      pendingEvents.clear();

      if (waitList) {
        waitList.forEach((entry) => {
          if (entry === "camera") waitCamera = !!cue.camera;
          else if (entry === "narration") waitNarration = true;
          else if (entry === "time") waitTime = true;
          else if (typeof entry === "string" && entry.startsWith("event:")) {
            const evName = entry.slice(6);
            if (evName && !seenEvents.has(evName)) pendingEvents.add(evName);
          }
        });
      } else {
        waitCamera = !!cue.camera;
        waitNarration = !!(cue.narration && cue.narration.mode !== "none");
        waitTime = minHoldSec > 0 && !waitCamera && !waitNarration;
      }

      // Sync experience stage if specified
      if (typeof cue.stageIndex === "number") {
        const applyStageFn = getStageApplier();
        if (applyStageFn) {
          try {
            applyStageFn(cue.stageIndex, cue);
          } catch (err) {
            if (cue.onError === "fail") {
              handleFatalError("STAGE_ERROR", err ? err.message : "Stage apply failed");
              return;
            }
            handleRecoverableIssue("STAGE_ERROR", err ? err.message : "Stage apply error");
          }
        }
      }

      // Trigger audio SFX cue if configured
      if (cue.audio && cue.audio.sfx) {
        const audio = getAudioAdapter();
        if (audio) {
          try {
            if (typeof audio.playSpatial === "function") audio.playSpatial(cue.audio.sfx, cue.audio.panX || 0);
            else if (typeof audio.play === "function") audio.play(cue.audio.sfx);
          } catch (err) {
            handleRecoverableIssue("AUDIO_ERROR", err ? err.message : "Audio cue failed");
          }
        }
      }

      // Execute experience-specific animation/state actions
      if (Array.isArray(cue.actions) && cue.actions.length > 0) {
        const execFn = getActionRunner();
        if (execFn) {
          cue.actions.forEach((act) => {
            if (!act || !act.name) return;
            try {
              const res = execFn(act.name, act.params || {}, cue);
              if (res && typeof res.then === "function") {
                res.catch((err) => {
                  if (token !== activeController) return;
                  if (cue.onError === "fail") handleFatalError("ACTION_FAILED", err ? err.message : act.name + " failed");
                  else handleRecoverableIssue("ACTION_FAILED", err ? err.message : act.name + " failed");
                });
              }
            } catch (err) {
              if (cue.onError === "fail") {
                handleFatalError("ACTION_FAILED", err ? err.message : act.name + " threw");
                return;
              }
              handleRecoverableIssue("ACTION_FAILED", err ? err.message : act.name + " error");
            }
          });
        }
      }

      // Execute reusable camera choreography action
      if (cue.camera) {
        const cam = getCameraAdapter();
        if (cam && typeof cam.playAction === "function") {
          cameraStartedForCue = true;
          const started = cam.playAction(cue.camera, {
            token,
            onComplete: () => {
              if (token !== activeController || cuePhase !== "running") return;
              waitCamera = false;
              checkCueCompletion(token);
            },
            onCancel: (reason) => {
              if (token !== activeController || cuePhase !== "running") return;
              if (reason !== "user-input" && reason !== "cinematic-stop" && reason !== "unmount") {
                waitCamera = false;
                checkCueCompletion(token);
              }
            }
          });
          if (started === false) {
            waitCamera = false;
            handleRecoverableIssue("CAMERA_ACTION_REJECTED", `Camera action '${cue.camera.action}' rejected`);
          }
        } else {
          waitCamera = false;
          handleRecoverableIssue("CAMERA_UNAVAILABLE", "Camera controller does not support playAction");
        }
      }

      // Execute synchronized narration
      const wantNarration = cue.narration && cue.narration.mode !== "none";
      if (wantNarration) {
        const nar = getNarrationAdapter();
        const resolver = getNarrationText();
        const text = (cue.narration.text && String(cue.narration.text).trim())
          ? cue.narration.text
          : (resolver ? resolver(cue) : "");

        if (nar && typeof nar.play === "function" && text && String(text).trim()) {
          narrationStartedForCue = true;
          try {
            nar.play(text, {
              stageIndex: typeof cue.stageIndex === "number" ? cue.stageIndex : null,
              onComplete: () => {
                if (token !== activeController || cuePhase !== "running") return;
                waitNarration = false;
                checkCueCompletion(token);
              },
              onError: (errMsg) => {
                if (token !== activeController || cuePhase !== "running") return;
                waitNarration = false;
                handleRecoverableIssue("NARRATION_FAILED", errMsg || "Narration playback failed");
                if (cue.onError === "fail") {
                  handleFatalError("NARRATION_FAILED", errMsg || "Narration playback failed");
                  return;
                }
                checkCueCompletion(token);
              }
            });
          } catch (err) {
            waitNarration = false;
            handleRecoverableIssue("NARRATION_EXCEPTION", err ? err.message : "Narration threw");
          }
        } else {
          waitNarration = false;
          if (!text && cue.waitFor && cue.waitFor.includes("narration")) {
            handleRecoverableIssue("NARRATION_EMPTY", `No narration script resolved for cue '${cue.id}'`);
          }
        }
      } else {
        waitNarration = false;
      }

      listeners.onCueChange(cue, cueIndex, sequence.length, snapshot());
      listeners.onProgress(snapshot());
      checkCueCompletion(token);
    }

    function checkCueCompletion(token) {
      if (token !== activeController || cuePhase !== "running" || !activeCue) return;
      const timeReady = !waitTime || cueElapsedSec >= minHoldSec;
      const minDurReady = cueElapsedSec >= (typeof activeCue.minDurationSec === "number" ? activeCue.minDurationSec : 0);
      if (!waitCamera && !waitNarration && pendingEvents.size === 0 && timeReady && minDurReady) {
        const logEntry = metrics.cueLog[metrics.cueLog.length - 1];
        if (logEntry) {
          logEntry.endedAtSec = Number(totalElapsedSec.toFixed(3));
          logEntry.durationSec = Number(cueElapsedSec.toFixed(3));
          logEntry.hadError = cueHadRecoverableError;
        }
        metrics.cuesCompleted += 1;

        const pauseSec = activeCue.narration && typeof activeCue.narration.pauseAfterSec === "number"
          ? Math.max(0, activeCue.narration.pauseAfterSec)
          : (typeof activeCue.pauseAfterSec === "number" ? Math.max(0, activeCue.pauseAfterSec) : 0);

        if (pauseSec > 0 && cueIndex + 1 < sequence.length) {
          cuePhase = "pause-after";
          pauseAfterTimer = pauseSec;
          transitionTimer = 0;
          transition(STATES.TRANSITIONING, { nextCueIndex: cueIndex + 1, pauseSec });
        } else {
          advanceToNextCue(token);
        }
      }
    }

    function notifyEvent(eventName, payload) {
      if (!eventName || typeof eventName !== "string") return false;
      seenEvents.add(eventName);

      if (state !== STATES.PLAYING && state !== STATES.TRANSITIONING) return false;
      const token = activeController;
      if (!token) return false;

      if (cuePhase === "await-trigger" && activeCue && activeCue.triggerEvent === eventName) {
        beginCueDelayOrRun(token);
        return true;
      }

      if (cuePhase === "running" && pendingEvents.has(eventName)) {
        pendingEvents.delete(eventName);
        if (metrics.cueLog.length > 0) {
          const entry = metrics.cueLog[metrics.cueLog.length - 1];
          entry.events = entry.events || [];
          entry.events.push({ name: eventName, atSec: Number(totalElapsedSec.toFixed(3)), payload: payload || null });
        }
        checkCueCompletion(token);
        return true;
      }
      return false;
    }

    function pause(reason) {
      if (state !== STATES.PLAYING && state !== STATES.TRANSITIONING) {
        return { ok: false, reason: `Cannot pause from state ${state}`, state };
      }
      pausedFromState = state;
      const cam = getCameraAdapter();
      if (cam && typeof cam.setActionPaused === "function") cam.setActionPaused(true);
      const nar = getNarrationAdapter();
      if (nar && typeof nar.pause === "function") nar.pause();
      return transition(STATES.PAUSED, { reason: reason || "manual" });
    }

    function resume() {
      if (state !== STATES.PAUSED) {
        return { ok: false, reason: `Cannot resume from state ${state}`, state };
      }
      const targetState = pausedFromState === STATES.TRANSITIONING ? STATES.TRANSITIONING : STATES.PLAYING;
      pausedFromState = null;
      const cam = getCameraAdapter();
      if (cam && typeof cam.setActionPaused === "function") cam.setActionPaused(false);
      const nar = getNarrationAdapter();
      if (nar && typeof nar.resume === "function" && narrationStartedForCue && waitNarration) {
        nar.resume();
      }
      return transition(targetState, { reason: "resume" });
    }

    function stop(reason) {
      activeController = null;
      pausedFromState = null;
      cancelActiveSubsystems(reason || "stop");
      resetCueFlags();
      activeCue = null;
      const prev = state;
      if (state === STATES.STOPPED) return { ok: true, state, prev };
      return transition(STATES.STOPPED, { reason: reason || "stop" });
    }

    function step(rawDt) {
      if (state !== STATES.PLAYING && state !== STATES.TRANSITIONING) return 0;
      const safeRaw = Math.max(0, Math.min(Number(rawDt) || 0, 0.2));
      const dt = safeRaw * getTimeScale();
      totalElapsedSec += dt;

      const token = activeController;
      if (!token) return 0;

      if (cuePhase === "await-trigger") {
        cueElapsedSec += dt;
        if (cueElapsedSec >= timeoutSec) {
          metrics.timeouts += 1;
          if (activeCue && activeCue.onTimeout === "error") {
            handleFatalError("TRIGGER_TIMEOUT", `Timed out waiting for event '${activeCue.triggerEvent}'`);
          } else {
            handleRecoverableIssue("TRIGGER_TIMEOUT", `Event '${activeCue && activeCue.triggerEvent}' timed out; advancing`);
            beginCueDelayOrRun(token);
          }
        }
        return dt;
      }

      if (cuePhase === "delay") {
        waitingDelaySec -= dt;
        if (waitingDelaySec <= 0) {
          const driftMs = Math.abs(waitingDelaySec) * 1000;
          metrics.schedulingDriftsMs.push(Number(driftMs.toFixed(2)));
          executeCue(token);
        }
        return dt;
      }

      if (cuePhase === "pause-after") {
        transitionTimer += dt;
        if (transitionTimer >= pauseAfterTimer) {
          const driftMs = Math.abs(transitionTimer - pauseAfterTimer) * 1000;
          metrics.schedulingDriftsMs.push(Number(driftMs.toFixed(2)));
          advanceToNextCue(token);
        }
        return dt;
      }

      if (cuePhase === "running") {
        cueElapsedSec += dt;
        if (waitTime && cueElapsedSec >= minHoldSec) {
          waitTime = false;
          checkCueCompletion(token);
          if (cuePhase !== "running") return dt;
        }
        if (cueElapsedSec >= timeoutSec) {
          metrics.timeouts += 1;
          if (activeCue && activeCue.onTimeout === "error") {
            handleFatalError("CUE_TIMEOUT", `Cue '${activeCue.id}' exceeded timeout (${timeoutSec}s)`);
          } else {
            handleRecoverableIssue("CUE_TIMEOUT", `Cue '${activeCue ? activeCue.id : "?"}' timed out; advancing`);
            // Cancel hung narration/camera so next cue starts clean
            cancelActiveSubsystems("timeout");
            waitCamera = false;
            waitNarration = false;
            pendingEvents.clear();
            waitTime = false;
            checkCueCompletion(token);
          }
          return dt;
        }
        listeners.onProgress(snapshot());
      }
      return dt;
    }

    function destroy() {
      stop("destroy");
      sequence = [];
      experienceId = null;
      seenEvents.clear();
    }

    return {
      STATES,
      VALID_TRANSITIONS,
      VALID_CAMERA_ACTIONS,
      validateSequence,
      load,
      start,
      pause,
      resume,
      stop,
      destroy,
      step,
      notifyEvent,
      getState() { return state; },
      isActive() { return state === STATES.PLAYING || state === STATES.TRANSITIONING || state === STATES.PAUSED; },
      isPlaying() { return state === STATES.PLAYING || state === STATES.TRANSITIONING; },
      isPaused() { return state === STATES.PAUSED; },
      getSnapshot: snapshot,
      getSequence() { return sequence.slice(); },
      setCallbacks(cbs) {
        if (!cbs) return;
        if (typeof cbs.onStateChange === "function") listeners.onStateChange = cbs.onStateChange;
        if (typeof cbs.onCueChange === "function") listeners.onCueChange = cbs.onCueChange;
        if (typeof cbs.onProgress === "function") listeners.onProgress = cbs.onProgress;
        if (typeof cbs.onComplete === "function") listeners.onComplete = cbs.onComplete;
        if (typeof cbs.onError === "function") listeners.onError = cbs.onError;
      }
    };
  }

  return {
    STATES,
    VALID_TRANSITIONS,
    VALID_CAMERA_ACTIONS,
    validateSequence,
    createEngine
  };
});
