const LYRIC_WORDS = [
  "Speak", "your", "idea", "in", "plain", "English,",
  "preview", "your", "3D", "box,", "check", "landed", "cost,",
  "and", "export", "a", "factory", "RFQ", "in", "seconds."
];

export function createOnboarding({ el, storageKeys, state, syncCreatorUi, setStage, runAnalyze }) {
  let slideIndex = 0;
  let sfxEnabled = localStorage.getItem(storageKeys.sfx) !== "off";
  let audioCtx = null;
  let lyricsTimer = null;
  let decisionAbort = null;
  let decisionSeq = 0;
  let recommendedPreset = null;

  function ensureAudioCtx() {
    if (!sfxEnabled) return null;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playSfx(kind = "tap") {
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      const freq = kind === "chime" ? 660 : kind === "next" ? 520 : 420;
      osc.type = kind === "chime" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (kind === "chime") osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {}
  }

  function stopLyrics() {
    if (lyricsTimer) {
      clearInterval(lyricsTimer);
      lyricsTimer = null;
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

  function playLyrics() {
    stopLyrics();
    playSfx("tap");
    let idx = 0;
    renderLyricTokens(0);
    if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
      try {
        const utter = new SpeechSynthesisUtterance(LYRIC_WORDS.join(" "));
        utter.rate = 1.05;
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
    }, 260);
  }

  function renderSlide() {
    el("onboardStepBadge").textContent = `Step ${slideIndex + 1} of 4`;
    el("onboardProgressBar").style.width = `${((slideIndex + 1) / 4) * 100}%`;
    el("sfxToggleBtn").textContent = `Sound: ${sfxEnabled ? "On" : "Off"}`;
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
  }

  function close() {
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

  el("sfxToggleBtn").addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    localStorage.setItem(storageKeys.sfx, sfxEnabled ? "on" : "off");
    renderSlide();
    if (sfxEnabled) playSfx("tap");
  });
  el("playLyricsBtn").addEventListener("click", playLyrics);
  for (const btn of document.querySelectorAll(".goalDecisionBtn")) {
    btn.addEventListener("click", () => requestDecision(btn.dataset.goal));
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
    if (recommendedPreset) {
      const presetToRun = recommendedPreset;
      recommendedPreset = null;
      await runAnalyze(presetToRun, "design");
    }
  });
  el("resetOnboardingBtn").addEventListener("click", () => {
    stopLyrics();
    if (decisionAbort) decisionAbort.abort();
    recommendedPreset = null;
    slideIndex = 0;
    localStorage.removeItem(storageKeys.onboarded);
    localStorage.removeItem(storageKeys.builderMode);
    localStorage.removeItem(storageKeys.creator);
    localStorage.removeItem(storageKeys.accessCode);
    state.onboarded = false;
    state.builderMode = "guided";
    state.creatorName = "";
    state.accessCode = "";
    el("decisionResultBox").textContent = "Select a goal above to test the Decision recommender.";
    syncCreatorUi();
    setStage("idea");
    open();
  });

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !el("onboardingOverlay").classList.contains("hidden")) {
      localStorage.setItem(storageKeys.onboarded, "1");
      state.onboarded = true;
      close();
    }
  });

  renderLyricTokens(-1);
  return { open, close };
}
