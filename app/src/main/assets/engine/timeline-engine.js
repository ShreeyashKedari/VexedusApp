/* ==========================================================================
   VEXEDUS Reusable Lesson & Animation Timeline Engine (v1.5)
   Coordinates stage progression, animation time scaling, camera cues,
   highlight/cutaway directives, narration playback, and SFX cues.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VexedusTimelineEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function createTimeline(options) {
    const opts = options || {};
    let stages = [];
    let stageIndex = 0;
    let playing = true;
    let speed = 1.0;
    let simTime = 0;
    let stageElapsed = 0;
    let firedCues = new Set();
    let onStageChange = typeof opts.onStageChange === "function" ? opts.onStageChange : () => {};
    let onCue = typeof opts.onCue === "function" ? opts.onCue : () => {};
    let onPlaybackChange = typeof opts.onPlaybackChange === "function" ? opts.onPlaybackChange : () => {};

    function loadStages(list, initialIndex) {
      stages = Array.isArray(list) ? list : [];
      stageIndex = Math.max(0, Math.min(Math.max(0, stages.length - 1), Number(initialIndex) || 0));
      simTime = 0;
      stageElapsed = 0;
      firedCues.clear();
      playing = true;
      emitStage();
      emitPlayback();
    }

    function emitStage() {
      const st = stages[stageIndex] || null;
      if (st) onStageChange(st, stageIndex, stages.length);
    }

    function emitPlayback() {
      onPlaybackChange({ playing, speed, stageIndex, totalStages: stages.length, simTime, stageElapsed });
    }

    function goToStage(idx) {
      if (stages.length === 0) return null;
      stageIndex = Math.max(0, Math.min(stages.length - 1, idx));
      stageElapsed = 0;
      firedCues.clear();
      emitStage();
      emitPlayback();
      return stages[stageIndex];
    }

    function replayStage() {
      stageElapsed = 0;
      firedCues.clear();
      playing = true;
      emitStage();
      emitPlayback();
    }

    function play() { playing = true; emitPlayback(); }
    function pause() { playing = false; emitPlayback(); }
    function togglePlay() { playing = !playing; emitPlayback(); return playing; }
    function setSpeed(s) {
      speed = Math.max(0.25, Math.min(2.5, Number(s) || 1.0));
      emitPlayback();
    }

    function step(rawDt) {
      if (!playing) return 0;
      const scaledDt = Math.min(rawDt, 0.05) * speed;
      simTime += scaledDt;
      stageElapsed += scaledDt;

      const st = stages[stageIndex];
      if (st && Array.isArray(st.cues)) {
        for (let i = 0; i < st.cues.length; i++) {
          const cue = st.cues[i];
          const cueAt = typeof cue.atSec === "number" ? cue.atSec : (typeof cue.timeSec === "number" ? cue.timeSec : 0);
          if (!firedCues.has(i) && stageElapsed >= cueAt) {
            firedCues.add(i);
            onCue(cue, st);
          }
        }
      }
      return scaledDt;
    }

    return {
      loadStages,
      goToStage,
      replayStage,
      play,
      pause,
      togglePlay,
      togglePause() { return !togglePlay(); },
      setSpeed,
      step,
      setCallbacks(cbs) {
        if (cbs && typeof cbs.onStageChange === "function") onStageChange = cbs.onStageChange;
        if (cbs && typeof cbs.onCue === "function") onCue = cbs.onCue;
        if (cbs && typeof cbs.onPlaybackChange === "function") onPlaybackChange = cbs.onPlaybackChange;
      },
      getCurrentStage() { return stages[stageIndex] || null; },
      getStageIndex() { return stageIndex; },
      getStageTime() { return stageElapsed; },
      getSimTime() { return simTime; },
      isPlaying() { return playing; },
      getSpeed() { return speed; }
    };
  }

  return { createTimeline };
});
