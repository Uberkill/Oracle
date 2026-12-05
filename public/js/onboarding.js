import { playSfx } from "/js/sfx.js?v=1";

const LYRIC_WORDS = [
  "Speak", "your", "idea", "in", "plain", "English,",
  "preview", "your", "3D", "box,", "check", "landed", "cost,",
  "and", "export", "a", "factory", "RFQ", "in", "seconds."
];

export function createOnboarding({ el, storageKeys, state, syncCreatorUi, setStage, applyStarter }) {
  let slideIndex = 0;
  let lyricsTimer = null;
  let splashTimer = null;
  let decisionAbort = null;
  let decisionSeq = 0;
  let recommendedPreset = null;
  let selectedGoal = null;
  let ttsAbort = null;
  let ttsAudio = null;
  let ttsObjectUrl = null;

  function stopLyrics() {
    if (lyricsTimer) {
      clearInterval(lyricsTimer);
      lyricsTimer = null;
    }
    if (ttsAbort) {
      ttsAbort.abort();
      ttsAbort = null;
    }
    if (ttsAudio) {
      try { ttsAudio.pause(); } catch {}
      ttsAudio = null;
    }
    if (ttsObjectUrl) {
      URL.revokeObjectURL(ttsObjectUrl);
      ttsObjectUrl = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    renderLyricTokens(-1);
  }

  function renderLyricTokens(activeIdx) {
    const box = el("lyricsBox");
    if (!box) return;
    box.innerHTML = LYRIC_WORDS.map(
      (word, idx) =>
        `<span class="rounded px-1.5 py-0.5 transition-colors ${
          idx === activeIdx ? "bg-[#ffe373] border border-zinc-900" : ""
        }">${word}</span>`
    ).join("");
  }

  function pickNaturalVoice() {
    if (!window.speechSynthesis?.getVoices) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => /natural|aria|jenny|samantha|google us english|google uk/i.test(v.name)) ||
      voices.find((v) => v.lang?.startsWith("en") && !/robot|espeak/i.test(v.name)) ||
      null
    );
  }

  function playFallbackSpeech(transcript) {
    let idx = 0;
    renderLyricTokens(0);
    if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
      try {
        const utter = new SpeechSynthesisUtterance(transcript);
        const preferred = pickNaturalVoice();
        if (preferred) utter.voice = preferred;
        utter.rate = 0.98;
        utter.pitch = 1.04;
        utter.onend = () => stopLyrics();
        window.speechSynthesis.speak(utter);
      } catch {}
    }
    lyricsTimer = setInterval(() => {
      idx += 1;
      if (idx >= LYRIC_WORDS.length) {
        stopLyrics();
        return;
      }
      renderLyricTokens(idx);
    }, 280);
  }

  async function playLyrics() {
    stopLyrics();
    playSfx("tap");
    const transcript = LYRIC_WORDS.join(" ");
    const btn = el("playLyricsBtn");
    if (btn) btn.textContent = "Loading Voice...";
    renderLyricTokens(0);

    if (!el("demoToggle")?.checked) {
      ttsAbort = new AbortController();
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ttsAbort.signal,
          body: JSON.stringify({ text: transcript }),
        });
        if (res.ok) {
          const blob = await res.blob();
          ttsObjectUrl = URL.createObjectURL(blob);
          ttsAudio = new Audio(ttsObjectUrl);
          if (btn) btn.textContent = "Play Voice Walkthrough";
          await ttsAudio.play();
          lyricsTimer = setInterval(() => {
            if (!ttsAudio) return;
            const dur = ttsAudio.duration;
            if (Number.isFinite(dur) && dur > 0) {
              const idx = Math.min(
                LYRIC_WORDS.length - 1,
                Math.floor((ttsAudio.currentTime / dur) * LYRIC_WORDS.length)
              );
              renderLyricTokens(idx);
            }
          }, 90);
          ttsAudio.onended = () => stopLyrics();
          return;
        }
      } catch (err) {
        if (err?.name === "AbortError") {
          if (btn) btn.textContent = "Play Voice Walkthrough";
          return;
        }
      }
    }

    if (btn) btn.textContent = "Play Voice Walkthrough";
    playFallbackSpeech(transcript);
  }

  function runSplashIntro() {
    if (splashTimer) {
      clearTimeout(splashTimer);
      splashTimer = null;
    }
    const splashWord = el("splashWord");
    const welcome = el("welcomeReveal");
    if (!splashWord || !welcome) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      splashWord.classList.add("hidden");
      welcome.classList.remove("opacity-0", "translate-y-3");
      return;
    }
    splashWord.classList.remove("hidden", "opacity-0");
    welcome.classList.add("opacity-0", "translate-y-3");
    splashTimer = setTimeout(() => {
      splashWord.classList.add("opacity-0");
      welcome.classList.remove("opacity-0", "translate-y-3");
      setTimeout(() => splashWord.classList.add("hidden"), 280);
    }, 900);
  }

  function renderSlide() {
    const dots = document.querySelectorAll(".onboardDot");
    dots.forEach((dot, idx) => {
      const active = idx === slideIndex;
      dot.classList.toggle("w-7", active);
      dot.classList.toggle("w-2.5", !active);
      dot.classList.toggle("border-2", active);
      dot.classList.toggle("border-zinc-900", active);
      dot.classList.toggle("border", !active);
      dot.classList.toggle("border-zinc-900/40", !active);
    });
    for (const slide of document.querySelectorAll(".onboardSlide")) {
      slide.classList.toggle("hidden", Number(slide.dataset.slide) !== slideIndex);
    }
    el("onboardBackBtn").disabled = slideIndex === 0;
    el("onboardNextBtn").classList.toggle("hidden", slideIndex === 3);
    el("saveSetupBtn").classList.toggle("hidden", slideIndex !== 3);
    if (slideIndex !== 2) stopLyrics();
  }

  function open() {
    el("onboardingOverlay").classList.remove("hidden");
    renderSlide();
    if (slideIndex === 0) runSplashIntro();
  }

  function close() {
    if (splashTimer) {
      clearTimeout(splashTimer);
      splashTimer = null;
    }
    stopLyrics();
    if (decisionAbort) decisionAbort.abort();
    el("onboardingOverlay").classList.add("hidden");
  }

  async function requestDecision(goal) {
    playSfx("tap");
    if (decisionAbort) decisionAbort.abort();
    decisionAbort = new AbortController();
    const seq = ++decisionSeq;
    const timeoutId = setTimeout(() => decisionAbort?.abort(), 4000);
    el("decisionResultBox").textContent = "Checking best setup...";
    try {
      const headers = { "Content-Type": "application/json" };
      if (state.accessCode.trim()) headers["x-demo-access"] = state.accessCode.trim();
      const res = await fetch(`/api/onboard-recommend${el("demoToggle").checked ? "?demo=1" : ""}`, {
        method: "POST",
        headers,
        signal: decisionAbort.signal,
        body: JSON.stringify({ goal, demo: el("demoToggle").checked }),
      });
      if (!res.ok) throw new Error("Fallback");
      const data = await res.json();
      if (seq !== decisionSeq) return;
      state.builderMode = data.recommendedMode || "guided";
      recommendedPreset = data.recommendedPreset || "keychain_pin";
      syncCreatorUi();
      el("decisionResultBox").textContent = `Recommended: ${
        state.builderMode === "pro" ? "Technical Builder" : "New to Making"
      } (${recommendedPreset}) — ${data.reason}`;
    } catch (err) {
      if (err?.name === "AbortError" || seq !== decisionSeq) return;
      el("decisionResultBox").textContent = "Recommended: Guided Mode (keychain_pin).";
    } finally {
      clearTimeout(timeoutId);
    }
  }

  el("playLyricsBtn").addEventListener("click", playLyrics);
  for (const btn of document.querySelectorAll(".goalDecisionBtn")) {
    btn.addEventListener("click", () => {
      for (const other of document.querySelectorAll(".goalDecisionBtn")) {
        const selected = other === btn;
        other.setAttribute("aria-pressed", selected ? "true" : "false");
        other.classList.toggle("bg-[#ffe373]", selected);
        other.classList.toggle("ring-2", selected);
        other.classList.toggle("ring-zinc-900", selected);
        other.classList.toggle("bg-white", !selected);
      }
      requestDecision(btn.dataset.goal);
      selectedGoal = btn.dataset.goal;
    });
  }
  el("onboardBackBtn").addEventListener("click", () => {
    if (slideIndex > 0) {
      slideIndex -= 1;
      playSfx("tap");
      renderSlide();
    }
  });
  el("onboardNextBtn").addEventListener("click", () => {
    if (slideIndex < 3) {
      slideIndex += 1;
      playSfx("next");
      renderSlide();
    }
  });
  el("closeSetupBtn").addEventListener("click", () => {
    localStorage.setItem(storageKeys.onboarded, "1");
    state.onboarded = true;
    close();
  });
  el("saveSetupBtn").addEventListener("click", async () => {
    playSfx("chime");
    state.creatorName = el("creatorNameInput").value.trim();
    state.accessCode = el("accessCodeInput").value.trim();
    state.onboarded = true;
    localStorage.setItem(storageKeys.creator, state.creatorName);
    localStorage.setItem(storageKeys.accessCode, state.accessCode);
    localStorage.setItem(storageKeys.builderMode, state.builderMode);
    localStorage.setItem(storageKeys.onboarded, "1");
    syncCreatorUi();
    close();
    if (recommendedPreset || selectedGoal) {
      const presetToRun = recommendedPreset || "boxed_merch";
      const goalToRun = selectedGoal || "";
      recommendedPreset = null;
      selectedGoal = null;
      await applyStarter(goalToRun, presetToRun);
    }
  });
  function restart() {
    stopLyrics();
    if (decisionAbort) decisionAbort.abort();
    recommendedPreset = null;
    selectedGoal = null;
    slideIndex = 0;
    localStorage.removeItem(storageKeys.onboarded);
    localStorage.removeItem(storageKeys.builderMode);
    localStorage.removeItem(storageKeys.creator);
    localStorage.removeItem(storageKeys.accessCode);
    state.onboarded = false;
    state.builderMode = "guided";
    state.creatorName = "";
    state.accessCode = "";
    el("decisionResultBox").textContent = "Pick any project type above or tap Next to choose your workspace.";
    syncCreatorUi();
    setStage("idea");
    open();
  }

  el("resetOnboardingBtn").addEventListener("click", restart);

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !el("onboardingOverlay").classList.contains("hidden")) {
      localStorage.setItem(storageKeys.onboarded, "1");
      state.onboarded = true;
      close();
    }
  });

  renderLyricTokens(-1);
  return { open, close, restart };
}
