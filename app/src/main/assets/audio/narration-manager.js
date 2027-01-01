/* ==========================================================================
   VEXEDUS Bilingual Narration & Subtitle Synchronization Manager (v2.0)
   Supports English ("en") & Hindi ("hi") across:
     1. Optional local pre-generated audio clips (when supplied via clipResolver)
     2. Android native Text-to-Speech (with explicit hi-IN / en-* locale routing)
     3. Web Speech API (window.speechSynthesis with en-* / hi-IN voice selection)
     4. Graceful synchronized timed caption fallback when TTS is unavailable
   Note: Kokoro-82M is not bundled inside the offline APK; Hindi & English
   rely cleanly on Android TTS / Web SpeechSynthesis / synced captions.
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
    // Support English (.!?) and Devanagari Hindi (। ॥) sentence boundaries
    const parts = clean.match(/[^.!?।॥]+(?:[.!?।॥]+|$)/g) || [clean];
    return parts.map((s) => s.trim()).filter(Boolean);
  }

  function normalizeLang(lang) {
    return String(lang || "").toLowerCase().startsWith("hi") ? "hi" : "en";
  }

  function createManager(options) {
    const opts = options || {};
    const getBridge = typeof opts.getBridge === "function" ? opts.getBridge : () => (global.Vexedus || null);
    const getAudio = typeof opts.getAudio === "function" ? opts.getAudio : () => (global.VexedusAudio || null);
    const resolveClipUrl = typeof opts.resolveClipUrl === "function" ? opts.resolveClipUrl : null;
    const resolveStageClip = typeof opts.resolveStageClip === "function" ? opts.resolveStageClip : null;

    let sentences = [];
    let index = 0;
    let status = "idle"; // "idle" | "playing" | "paused"
    let language = normalizeLang(opts.language || "en"); // "en" | "hi"
    let rate = 1.0;
    let volume = 1.0;
    let selectedVoice = "";
    let providerMode = "idle";
    let activeClipEl = null;
    let activeClipUrl = "";
    let activeClipText = "";
    let fallbackTimer = 0;
    let wordTimer = 0;
    let currentWords = [];
    let wordCursor = 0;
    let activeToken = 0;
    let watchdogTimer = 0;
    let activeRunCallbacks = null;
    let onStateCb = typeof opts.onState === "function" ? opts.onState : () => {};
    let onCaptionCb = typeof opts.onCaption === "function" ? opts.onCaption : () => {};
    let onCompleteCb = typeof opts.onComplete === "function" ? opts.onComplete : () => {};
    let onErrorCb = typeof opts.onError === "function" ? opts.onError : () => {};

    function clearTimers(preserveClip) {
      if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = 0; }
      if (wordTimer) { clearInterval(wordTimer); wordTimer = 0; }
      if (watchdogTimer) { clearTimeout(watchdogTimer); watchdogTimer = 0; }
      if (activeClipEl && !preserveClip) {
        try {
          activeClipEl.pause();
          activeClipEl.onended = null;
          activeClipEl.onerror = null;
          activeClipEl.removeAttribute && activeClipEl.removeAttribute("src");
          activeClipEl.src = "";
          activeClipEl.load && activeClipEl.load();
        } catch (_e) {}
        activeClipEl = null;
      }
    }

    function finishClip(token) {
      if (token !== activeToken || status !== "playing") return;
      status = "idle";
      clearTimers();
      onCaptionCb({ text: "", active: false, language });
      emitState("Completed");
      fireComplete();
    }

    function failClip(message, token) {
      if (token !== activeToken || status !== "playing") return;
      clearTimers();
      onCaptionCb({ text: "", active: false, language });
      // Keep narration functional when a packaged recording is absent or cannot decode.
      // The exact same approved stage script is retained for the native/Web Speech fallback.
      providerMode = "tts-fallback";
      status = "idle";
      emitState("Recording unavailable — using device voice");
      speakCurrentSentence();
    }

    function bindClipEvents(audioEl, token) {
      audioEl.onended = () => finishClip(token);
      audioEl.onerror = () => failClip("Hydaspes narration audio failed to load. Check the local MP3 asset.", token);
    }

    function playClip(url, captionText, playOpts) {
      const clipUrl = String(url || "").trim();
      const clipCaption = String(captionText || "").trim();
      stop(true);
      activeClipUrl = clipUrl;
      activeClipText = clipCaption;
      sentences = clipCaption ? [clipCaption] : [];
      index = 0;
      activeRunCallbacks = playOpts && (typeof playOpts.onComplete === "function" || typeof playOpts.onError === "function")
        ? { onComplete: playOpts.onComplete, onError: playOpts.onError }
        : null;
      if (!clipUrl || typeof global.Audio !== "function") {
        status = "idle";
        emitState("Audio unavailable");
        fireError("Hydaspes narration audio is unavailable on this device.", false);
        return;
      }
      const token = ++activeToken;
      try {
        const audioEl = new global.Audio(clipUrl);
        audioEl.preload = "auto";
        audioEl.volume = volume;
        audioEl.playbackRate = rate;
        activeClipEl = audioEl;
        providerMode = "audio-clip";
        status = "playing";
        bindClipEvents(audioEl, token);
        onCaptionCb({ text: clipCaption, fullSentence: clipCaption, sentenceIndex: 0, total: 1, language: "hinglish", active: true });
        emitState("ElevenLabs narration playing");
        const p = audioEl.play();
        if (p && typeof p.catch === "function") p.catch(() => failClip("Hydaspes narration playback was blocked or failed.", token));
      } catch (_e) {
        failClip("Hydaspes narration audio could not be started.", token);
      }
    }

    function fireComplete() {
      const runCbs = activeRunCallbacks;
      activeRunCallbacks = null;
      if (runCbs && typeof runCbs.onComplete === "function") runCbs.onComplete({ language, totalSentences: sentences.length });
      onCompleteCb({ language, totalSentences: sentences.length });
    }

    function fireError(msg, recoverable) {
      const runCbs = activeRunCallbacks;
      if (!recoverable) activeRunCallbacks = null;
      if (runCbs && typeof runCbs.onError === "function" && !recoverable) runCbs.onError(msg);
      onErrorCb({ message: msg, recoverable: !!recoverable, language, sentenceIndex: index });
    }

    function emitState(msg) {
      const audio = getAudio();
      if (audio && typeof audio.setNarrationActive === "function") {
        audio.setNarrationActive(status === "playing");
      }
      onStateCb({
        status,
        language,
        provider: providerMode,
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
      const msPerWord = Math.max(170, Math.round(335 / Math.max(0.65, rate)));
      const emitWindow = () => {
        const end = Math.min(currentWords.length, wordCursor + 1);
        const slice = currentWords.slice(Math.max(0, end - 7), end).join(" ");
        onCaptionCb({ text: slice, fullSentence: sentenceText, sentenceIndex: index, total: sentences.length, language, active: true });
        wordCursor++;
        if (wordCursor >= currentWords.length) {
          clearInterval(wordTimer);
          wordTimer = 0;
        }
      };
      emitWindow();
      wordTimer = setInterval(emitWindow, msPerWord);
    }

    function pickWebVoice(lang) {
      if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== "function") return null;
      const all = global.speechSynthesis.getVoices() || [];
      if (selectedVoice) {
        const forced = all.find((v) => v.name === selectedVoice && normalizeLang(v.lang) === lang);
        if (forced) return forced;
      }
      if (lang === "hi") {
        return all.find((v) => /^hi[-_]?in/i.test(v.lang)) || all.find((v) => String(v.lang || "").toLowerCase().startsWith("hi")) || null;
      }
      return all.find((v) => /^en[-_]?in/i.test(v.lang)) || all.find((v) => /^en[-_]?(gb|us)/i.test(v.lang)) || all.find((v) => String(v.lang || "").toLowerCase().startsWith("en")) || null;
    }

    function speakWithTtsFallback(text, token) {
      const langTag = language === "hi" ? "hi-IN" : "en-GB";
      const words = text.split(/\s+/).filter(Boolean).length;
      const estimatedMs = Math.max(2400, Math.round((words * 390) / Math.max(0.65, rate)));
      // Safety watchdog prevents stalled TTS callbacks from permanently blocking cinematic progression
      const armWatchdog = () => {
        if (watchdogTimer) clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          if (token !== activeToken || status !== "playing") return;
          fireError("TTS callback delayed; advancing with captions", true);
          advanceSentence();
        }, Math.min(28000, estimatedMs + 6500));
      };

      const b = getBridge();
      if (b && typeof b.speak === "function") {
        providerMode = "android-tts";
        armWatchdog();
        if (typeof b.setSpeechRate === "function") b.setSpeechRate(rate);
        if (typeof b.setNarrationVolume === "function") b.setNarrationVolume(volume);
        if (typeof b.speakInLanguage === "function") {
          b.speakInLanguage(text, langTag);
        } else {
          if (typeof b.setSpeechLanguage === "function") b.setSpeechLanguage(langTag);
          b.speak(text);
        }
        return;
      }

      if (global.speechSynthesis && typeof global.SpeechSynthesisUtterance === "function") {
        try {
          providerMode = "web-speech";
          armWatchdog();
          global.speechSynthesis.cancel();
          const u = new global.SpeechSynthesisUtterance(text);
          u.lang = langTag;
          u.rate = rate;
          u.pitch = language === "hi" ? 1.02 : 1.0;
          u.volume = volume;
          const match = pickWebVoice(language);
          if (match) u.voice = match;
          u.onend = () => {
            if (token !== activeToken || status !== "playing") return;
            advanceSentence();
          };
          u.onerror = () => {
            if (token !== activeToken || status !== "playing") return;
            fireError("Web Speech unavailable; falling back to captions", true);
            scheduleSilentAdvance(text, token);
          };
          global.speechSynthesis.speak(u);
          return;
        } catch (_e) {
          fireError("Web Speech threw; falling back to captions", true);
        }
      }

      scheduleSilentAdvance(text, token);
    }

    function speakCurrentSentence() {
      if (index < 0 || index >= sentences.length) {
        status = "idle";
        clearTimers();
        onCaptionCb({ text: "", active: false, language });
        emitState(language === "hi" ? "पूर्ण हुआ" : "Completed");
        fireComplete();
        return;
      }

      const token = ++activeToken;
      const text = sentences[index];
      status = "playing";
      const statusLabel = language === "hi"
        ? "वाक्य " + (index + 1) + " / " + sentences.length
        : "Speaking sentence " + (index + 1) + " of " + sentences.length;
      emitState(statusLabel);
      startWordFallback(text);

      // Provider 1: Optional pre-generated local audio file (only if available & playable)
      if (resolveClipUrl && typeof global.Audio === "function") {
        const clipUrl = resolveClipUrl({ sentence: text, index, language });
        if (clipUrl) {
          try {
            const audioEl = new global.Audio(clipUrl);
            audioEl.volume = volume;
            audioEl.playbackRate = rate;
            activeClipEl = audioEl;
            providerMode = "audio-clip";
            audioEl.onended = () => {
              if (token !== activeToken || status !== "playing") return;
              advanceSentence();
            };
            audioEl.onerror = () => {
              if (token !== activeToken || status !== "playing") return;
              activeClipEl = null;
              speakWithTtsFallback(text, token);
            };
            const playPromise = audioEl.play();
            if (playPromise && typeof playPromise.catch === "function") {
              playPromise.catch(() => {
                if (token !== activeToken || status !== "playing") return;
                activeClipEl = null;
                speakWithTtsFallback(text, token);
              });
            }
            return;
          } catch (_e) {
            activeClipEl = null;
          }
        }
      }

      speakWithTtsFallback(text, token);
    }

    function scheduleSilentAdvance(text, token) {
      providerMode = "timed-captions";
      const words = text.split(/\s+/).length;
      const durationMs = Math.max(1800, Math.round((words * 340) / Math.max(0.65, rate)));
      if (watchdogTimer) { clearTimeout(watchdogTimer); watchdogTimer = 0; }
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
        onCaptionCb({ text: "", active: false, language });
        emitState(language === "hi" ? "ऑडियो गाइड तैयार" : "Audio guide ready");
        fireComplete();
      }
    }

    function load(scriptText, startAt) {
      stop(true);
      sentences = splitSentences(scriptText);
      index = Math.max(0, Math.min(sentences.length - 1, Number(startAt) || 0));
      emitState(language === "hi" ? "ऑडियो गाइड तैयार" : "Audio guide ready");
      return sentences.length;
    }

    function play(scriptText, playOpts) {
      if (typeof scriptText === "string" && scriptText.trim()) {
        const stageClip = resolveStageClip ? resolveStageClip(scriptText, playOpts || null) : null;
        if (stageClip) {
          playClip(stageClip, scriptText, playOpts);
          return;
        }
        load(scriptText, 0);
      }
      activeRunCallbacks = playOpts && (typeof playOpts.onComplete === "function" || typeof playOpts.onError === "function")
        ? { onComplete: playOpts.onComplete, onError: playOpts.onError }
        : null;
      if (sentences.length === 0) {
        fireComplete();
        return;
      }
      speakCurrentSentence();
    }

    function pause() {
      if (status !== "playing") return;
      activeToken++;
      status = "paused";
      if (providerMode === "audio-clip" && activeClipEl) {
        try { activeClipEl.pause(); } catch (_e) {}
      } else {
        clearTimers();
        const b = getBridge();
        if (b && typeof b.stop === "function") b.stop();
        if (global.speechSynthesis) global.speechSynthesis.cancel();
      }
      emitState(providerMode === "audio-clip" ? "Paused" : ((language === "hi" ? "विराम: वाक्य " : "Paused at sentence ") + (index + 1) + "/" + sentences.length));
    }

    function resume() {
      if (providerMode === "audio-clip" && activeClipEl && status === "paused") {
        const token = ++activeToken;
        status = "playing";
        bindClipEvents(activeClipEl, token);
        emitState("ElevenLabs narration playing");
        const p = activeClipEl.play();
        if (p && typeof p.catch === "function") p.catch(() => failClip("Hydaspes narration could not resume.", token));
        return;
      }
      if (sentences.length === 0) return;
      if (status === "paused" || status === "idle") speakCurrentSentence();
    }

    function stop(silent) {
      activeToken++;
      activeRunCallbacks = null;
      status = "idle";
      clearTimers();
      activeClipUrl = "";
      activeClipText = "";
      const b = getBridge();
      if (b && typeof b.stop === "function") b.stop();
      if (global.speechSynthesis) global.speechSynthesis.cancel();
      onCaptionCb({ text: "", active: false, language });
      if (!silent) emitState(language === "hi" ? "ऑडियो गाइड तैयार" : "Audio guide ready");
    }

    function replaySentence() {
      if (providerMode === "audio-clip" && activeClipUrl) {
        playClip(activeClipUrl, activeClipText);
        return;
      }
      if (sentences.length === 0) return;
      speakCurrentSentence();
    }

    function nextSentence() {
      if (sentences.length === 0) return;
      index = Math.min(sentences.length - 1, index + 1);
      if (status === "playing") speakCurrentSentence();
      else {
        onCaptionCb({ text: sentences[index], fullSentence: sentences[index], sentenceIndex: index, total: sentences.length, language, active: true });
        emitState((language === "hi" ? "वाक्य " : "Sentence ") + (index + 1) + " / " + sentences.length);
      }
    }

    function prevSentence() {
      if (sentences.length === 0) return;
      index = Math.max(0, index - 1);
      if (status === "playing") speakCurrentSentence();
      else {
        onCaptionCb({ text: sentences[index], fullSentence: sentences[index], sentenceIndex: index, total: sentences.length, language, active: true });
        emitState((language === "hi" ? "वाक्य " : "Sentence ") + (index + 1) + " / " + sentences.length);
      }
    }

    function setSpeed(r) {
      rate = Math.max(0.65, Math.min(1.5, Number(r) || 1.0));
      if (activeClipEl) activeClipEl.playbackRate = rate;
      const b = getBridge();
      if (b && typeof b.setSpeechRate === "function") b.setSpeechRate(rate);
      emitState();
    }

    function setVolume(v) {
      const nextVolume = Number(v);
      volume = Number.isFinite(nextVolume) ? Math.max(0, Math.min(1, nextVolume)) : 1;
      const b = getBridge();
      if (b && typeof b.setNarrationVolume === "function") b.setNarrationVolume(volume);
      if (activeClipEl) activeClipEl.volume = volume;
      emitState();
    }

    function setLanguage(nextLang) {
      const target = normalizeLang(nextLang);
      language = target;
      const b = getBridge();
      if (b && typeof b.setSpeechLanguage === "function") {
        b.setSpeechLanguage(target === "hi" ? "hi-IN" : "en-GB");
      }
      emitState(target === "hi" ? "हिन्दी वर्णन सक्रिय" : "English narration active");
    }

    function getAvailableVoices(filterLang) {
      const matchLang = filterLang ? normalizeLang(filterLang) : null;
      const b = getBridge();
      if (b && typeof b.getVoices === "function") {
        try {
          const parsed = JSON.parse(b.getVoices());
          if (Array.isArray(parsed)) {
            return matchLang ? parsed.filter((v) => normalizeLang(v.language || v.locale) === matchLang) : parsed;
          }
        } catch (_e) {}
      }
      if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === "function") {
        return global.speechSynthesis.getVoices()
          .filter((v) => {
            const l = normalizeLang(v.lang);
            const isSupported = /^en|^hi/i.test(String(v.lang || ""));
            return isSupported && (!matchLang || l === matchLang);
          })
          .slice(0, 24)
          .map((v) => ({ name: v.name, locale: v.lang, language: normalizeLang(v.lang), quality: 300 }));
      }
      return [];
    }

    function hasHindiVoice() {
      return getAvailableVoices("hi").length > 0;
    }

    function setVoice(name) {
      selectedVoice = String(name || "");
      const b = getBridge();
      if (b && typeof b.setVoice === "function" && selectedVoice) {
        b.setVoice(selectedVoice);
      }
    }

    function handleNativeRange(start, end) {
      if (status !== "playing") return;
      const text = sentences[index] || "";
      if (!text) return;
      if (wordTimer) { clearInterval(wordTimer); wordTimer = 0; }
      const words = text.slice(0, end).trim().split(/\s+/).filter(Boolean);
      onCaptionCb({ text: words.slice(-7).join(" "), fullSentence: text, sentenceIndex: index, total: sentences.length, language, active: true });
    }

    function handleNativeDone(interrupted) {
      if (interrupted || status !== "playing") return;
      advanceSentence();
    }

    function handleNativeError(msg) {
      if (status !== "playing") return;
      const text = sentences[index] || "";
      fireError(msg || "Native TTS error; switching to synced captions", true);
      if (text) scheduleSilentAdvance(text, activeToken);
      else advanceSentence();
    }

    return {
      splitSentences,
      load,
      play,
      playClip,
      pause,
      resume,
      stop,
      replaySentence,
      nextSentence,
      prevSentence,
      setSpeed,
      setVolume,
      setLanguage,
      getLanguage() { return language; },
      getAvailableVoices,
      hasHindiVoice,
      setVoice,
      handleNativeRange,
      handleNativeDone,
      handleNativeError,
      isPlaying() { return status === "playing"; },
      isPaused() { return status === "paused"; },
      setCallbacks(cbs) {
        if (cbs && typeof cbs.onState === "function") onStateCb = cbs.onState;
        if (cbs && typeof cbs.onCaption === "function") onCaptionCb = cbs.onCaption;
        if (cbs && typeof cbs.onComplete === "function") onCompleteCb = cbs.onComplete;
        if (cbs && typeof cbs.onError === "function") onErrorCb = cbs.onError;
      },
      getState() {
        return { status, language, provider: providerMode, sentenceIndex: index, totalSentences: sentences.length, currentSentence: sentences[index] || "", rate, volume, voice: selectedVoice };
      }
    };
  }

  return { createManager, splitSentences };
});
