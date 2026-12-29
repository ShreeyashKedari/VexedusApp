/* ==========================================================================
   VEXEDUS Provider-Independent Narration & Subtitle Synchronization Manager
   Supports:
     1. Android native Text-to-Speech (via window.Vexedus bridge)
     2. Web Speech API (window.speechSynthesis)
     3. Timed silent caption fallback when TTS is absent or muted
   Features sentence-level queueing, pause/resume, sentence replay/step,
   speed adjustment, voice choice, and VR subtitle sync.
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(root);
  } else {
    root.VexedusNarration = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function (global) {
  "use strict";

  function splitSentences(text) {
    const clean = String(text || "").trim();
    if (!clean) return [];
    const parts = clean.match(/[^.!?]+(?:[.!?]+|$)/g) || [clean];
    return parts.map((s) => s.trim()).filter(Boolean);
  }

  function createManager(options) {
    const opts = options || {};
    const getBridge = typeof opts.getBridge === "function" ? opts.getBridge : () => (global.Vexedus || null);
    const getAudio = typeof opts.getAudio === "function" ? opts.getAudio : () => (global.VexedusAudio || null);

    let sentences = [];
    let index = 0;
    let status = "idle"; // "idle" | "playing" | "paused"
    let rate = 0.95;
    let volume = 1.0;
    let selectedVoice = "";
    let fallbackTimer = 0;
    let wordTimer = 0;
    let currentWords = [];
    let wordCursor = 0;
    let activeToken = 0;
    let onStateCb = typeof opts.onState === "function" ? opts.onState : () => {};
    let onCaptionCb = typeof opts.onCaption === "function" ? opts.onCaption : () => {};

    function clearTimers() {
      if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = 0; }
      if (wordTimer) { clearInterval(wordTimer); wordTimer = 0; }
    }

    function emitState(msg) {
      const audio = getAudio();
      if (audio && typeof audio.setNarrationActive === "function") {
        audio.setNarrationActive(status === "playing");
      }
      onStateCb({
        status,
        sentenceIndex: index,
        totalSentences: sentences.length,
        currentSentence: sentences[index] || "",
        rate,
        volume,
        voice: selectedVoice,
        message: msg || ""
      });
    }

    function startWordFallback(sentenceText) {
      clearTimers();
      currentWords = sentenceText.split(/\s+/).filter(Boolean);
      wordCursor = 0;
      if (currentWords.length === 0) return;
      const msPerWord = Math.max(180, Math.round(330 / Math.max(0.65, rate)));
      const emitWindow = () => {
        const end = Math.min(currentWords.length, wordCursor + 1);
        const slice = currentWords.slice(Math.max(0, end - 6), end).join(" ");
        onCaptionCb({ text: slice, fullSentence: sentenceText, sentenceIndex: index, total: sentences.length, active: true });
        wordCursor++;
        if (wordCursor >= currentWords.length) {
          clearInterval(wordTimer);
          wordTimer = 0;
        }
      };
      emitWindow();
      wordTimer = setInterval(emitWindow, msPerWord);
    }

    function speakCurrentSentence() {
      if (index < 0 || index >= sentences.length) {
        status = "idle";
        clearTimers();
        onCaptionCb({ text: "", active: false });
        emitState("Completed");
        return;
      }

      const token = ++activeToken;
      const text = sentences[index];
      status = "playing";
      emitState("Speaking sentence " + (index + 1) + " of " + sentences.length);
      startWordFallback(text);

      const b = getBridge();
      if (b && typeof b.speak === "function") {
        if (typeof b.setSpeechRate === "function") b.setSpeechRate(rate);
        if (typeof b.setNarrationVolume === "function") b.setNarrationVolume(volume);
        b.speak(text);
        return;
      }

      if (global.speechSynthesis && typeof global.SpeechSynthesisUtterance === "function") {
        try {
          global.speechSynthesis.cancel();
          const u = new global.SpeechSynthesisUtterance(text);
          u.rate = rate;
          u.volume = volume;
          if (selectedVoice && typeof global.speechSynthesis.getVoices === "function") {
            const match = global.speechSynthesis.getVoices().find((v) => v.name === selectedVoice);
            if (match) u.voice = match;
          }
          u.onend = () => {
            if (token !== activeToken || status !== "playing") return;
            advanceSentence();
          };
          u.onerror = () => {
            if (token !== activeToken || status !== "playing") return;
            scheduleSilentAdvance(text, token);
          };
          global.speechSynthesis.speak(u);
          return;
        } catch (_e) {
          // fall through to silent timed captions
        }
      }

      scheduleSilentAdvance(text, token);
    }

    function scheduleSilentAdvance(text, token) {
      const words = text.split(/\s+/).length;
      const durationMs = Math.max(1800, Math.round((words * 340) / Math.max(0.65, rate)));
      fallbackTimer = setTimeout(() => {
        if (token !== activeToken || status !== "playing") return;
        advanceSentence();
      }, durationMs);
    }

    function advanceSentence() {
      clearTimers();
      if (index + 1 < sentences.length) {
        index += 1;
        speakCurrentSentence();
      } else {
        status = "idle";
        index = 0;
        onCaptionCb({ text: "", active: false });
        emitState("Audio guide ready");
      }
    }

    function load(scriptText, startAt) {
      stop(true);
      sentences = splitSentences(scriptText);
      index = Math.max(0, Math.min(sentences.length - 1, Number(startAt) || 0));
      emitState("Audio guide ready");
      return sentences.length;
    }

    function play(scriptText) {
      if (typeof scriptText === "string" && scriptText.trim()) {
        load(scriptText, 0);
      }
      if (sentences.length === 0) return;
      speakCurrentSentence();
    }

    function pause() {
      if (status !== "playing") return;
      activeToken++;
      status = "paused";
      clearTimers();
      const b = getBridge();
      if (b && typeof b.stop === "function") b.stop();
      if (global.speechSynthesis) global.speechSynthesis.cancel();
      emitState("Paused at sentence " + (index + 1) + "/" + sentences.length);
    }

    function resume() {
      if (sentences.length === 0) return;
      if (status === "paused" || status === "idle") {
        speakCurrentSentence();
      }
    }

    function stop(silent) {
      activeToken++;
      status = "idle";
      clearTimers();
      const b = getBridge();
      if (b && typeof b.stop === "function") b.stop();
      if (global.speechSynthesis) global.speechSynthesis.cancel();
      onCaptionCb({ text: "", active: false });
      if (!silent) emitState("Audio guide ready");
    }

    function replaySentence() {
      if (sentences.length === 0) return;
      speakCurrentSentence();
    }

    function nextSentence() {
      if (sentences.length === 0) return;
      index = Math.min(sentences.length - 1, index + 1);
      if (status === "playing") speakCurrentSentence();
      else {
        onCaptionCb({ text: sentences[index], fullSentence: sentences[index], sentenceIndex: index, total: sentences.length, active: true });
        emitState("Sentence " + (index + 1) + " of " + sentences.length);
      }
    }

    function prevSentence() {
      if (sentences.length === 0) return;
      index = Math.max(0, index - 1);
      if (status === "playing") speakCurrentSentence();
      else {
        onCaptionCb({ text: sentences[index], fullSentence: sentences[index], sentenceIndex: index, total: sentences.length, active: true });
        emitState("Sentence " + (index + 1) + " of " + sentences.length);
      }
    }

    function setSpeed(r) {
      rate = Math.max(0.65, Math.min(1.5, Number(r) || 0.95));
      const b = getBridge();
      if (b && typeof b.setSpeechRate === "function") b.setSpeechRate(rate);
      emitState();
    }

    function setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v) || 1));
      const b = getBridge();
      if (b && typeof b.setNarrationVolume === "function") b.setNarrationVolume(volume);
      emitState();
    }

    function getAvailableVoices() {
      const b = getBridge();
      if (b && typeof b.getVoices === "function") {
        try {
          const parsed = JSON.parse(b.getVoices());
          if (Array.isArray(parsed)) return parsed;
        } catch (_e) {}
      }
      if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === "function") {
        return global.speechSynthesis.getVoices()
          .filter((v) => String(v.lang || "").startsWith("en"))
          .slice(0, 12)
          .map((v) => ({ name: v.name, locale: v.lang, quality: 300 }));
      }
      return [];
    }

    function setVoice(name) {
      selectedVoice = String(name || "");
      const b = getBridge();
      if (b && typeof b.setVoice === "function" && selectedVoice) {
        b.setVoice(selectedVoice);
      }
    }

    // Native Android utterance progress hooks
    function handleNativeRange(start, end) {
      if (status !== "playing") return;
      const text = sentences[index] || "";
      if (!text) return;
      if (wordTimer) { clearInterval(wordTimer); wordTimer = 0; }
      const words = text.slice(0, end).trim().split(/\s+/).filter(Boolean);
      onCaptionCb({ text: words.slice(-6).join(" "), fullSentence: text, sentenceIndex: index, total: sentences.length, active: true });
    }

    function handleNativeDone(interrupted) {
      if (interrupted || status !== "playing") return;
      advanceSentence();
    }

    return {
      splitSentences,
      load,
      play,
      pause,
      resume,
      stop,
      replaySentence,
      nextSentence,
      prevSentence,
      setSpeed,
      setVolume,
      getAvailableVoices,
      setVoice,
      handleNativeRange,
      handleNativeDone,
      setCallbacks(cbs) {
        if (cbs && typeof cbs.onState === "function") onStateCb = cbs.onState;
        if (cbs && typeof cbs.onCaption === "function") onCaptionCb = cbs.onCaption;
      },
      getState() {
        return { status, sentenceIndex: index, totalSentences: sentences.length, currentSentence: sentences[index] || "", rate, volume, voice: selectedVoice };
      }
    };
  }

  return { createManager, splitSentences };
});
