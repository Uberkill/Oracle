import { playSfx } from "/js/sfx.js?v=1";
import { drawSampleCanvas } from "/js/sample-art.js?v=1";
import { createStudio3D } from "/js/studio-3d.js?v=1";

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
  let previewSeq = 0;
  let previewShape = "bottle";
  let previewArt = "mountain";
  let previewColor = "#1E4D3B";
  let previewScale = 75;
  const onboard3d = el("onboardThreeMount") && el("onboardTexCanvas")
    ? createStudio3D({
        mount: el("onboardThreeMount"),
        canvas: el("onboardTexCanvas"),
        getSpec: () => ({ boxColorHex: previewColor, finish: "matte", dimensionsMm: { w: 78, h: 215, d: 78 } }),
        getFinish: () => "matte",
        getShapeOverride: () => previewShape,
        isActive: () => slideIndex === 2 && !el("onboardingOverlay").classList.contains("hidden"),
      })
    : null;

  function renderOnboardTexture() {
    const texCanvas = el("onboardTexCanvas");
    if (!texCanvas) return;
    const ctx = texCanvas.getContext("2d");
    const seq = ++previewSeq;
    ctx.fillStyle = previewColor;
    ctx.fillRect(0, 0, texCanvas.width, texCanvas.height);
    const img = new Image();
    img.onload = () => {
      if (seq !== previewSeq) return;
      ctx.fillStyle = previewColor;
      ctx.fillRect(0, 0, texCanvas.width, texCanvas.height);
      const targetBox = Math.round(220 * (previewScale / 100));
      const maxW = previewShape === "bottle" ? Math.min(targetBox, texCanvas.width * 0.46) : targetBox;
      const scale = Math.min(maxW / img.width, targetBox / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (texCanvas.width - w) / 2, (texCanvas.height - h) / 2, w, h);
      onboard3d?.refreshTexture();
    };
    img.src = drawSampleCanvas(previewArt);
  }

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
    const mascotSlot = el("mascotOnboardSlot");
    if (mascotSlot) {
      mascotSlot.classList.remove("stagger-1");
      void mascotSlot.offsetWidth;
      mascotSlot.classList.add("stagger-1");
    }
  }

  function renderSlide(dir = 1) {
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
    const enterClass = dir >= 0 ? "slide-enter-right" : "slide-enter-left";
    for (const slide of document.querySelectorAll(".onboardSlide")) {
      const active = Number(slide.dataset.slide) === slideIndex;
      slide.classList.toggle("hidden", !active);
      slide.classList.remove("slide-enter-right", "slide-enter-left");
      slide.inert = !active;
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      if (active) {
        void slide.offsetWidth;
        slide.classList.add(enterClass);
      }
    }
    el("onboardBackBtn").disabled = slideIndex === 0;
    el("onboardNextBtn").classList.toggle("hidden", slideIndex === 3);
    el("saveSetupBtn").classList.toggle("hidden", slideIndex !== 3);
    if (slideIndex === 2) {
      requestAnimationFrame(() => {
        onboard3d?.ensure();
        renderOnboardTexture();
      });
    } else {
      stopLyrics();
    }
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

  const SANDBOX_ITEMS = {
    bottle: {
      meta: "3. 500ml Bottle · 78x215mm",
      svg: '<svg class="h-14 w-14" viewBox="0 0 64 64" fill="none"><rect x="25" y="6" width="14" height="7" rx="2" fill="#18181b"/><path d="M23 13 L41 13 L45 21 L45 55 Q45 57 43 57 L21 57 Q19 57 19 55 L19 21 Z" fill="#1E4D3B" stroke="#18181b" stroke-width="3"/><circle cx="32" cy="36" r="9" fill="#ffe373" stroke="#18181b" stroke-width="2.5"/></svg>',
    },
    pin: {
      meta: "3. Enamel Pin · 42x45mm",
      svg: '<svg class="h-14 w-14" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="22" fill="#d4af37" stroke="#18181b" stroke-width="3"/><circle cx="32" cy="32" r="16" fill="#ff9f89" stroke="#18181b" stroke-width="2"/><circle cx="27" cy="30" r="2" fill="#18181b"/><circle cx="37" cy="30" r="2" fill="#18181b"/></svg>',
    },
    tote: {
      meta: "3. Canvas Tote · 340x380mm",
      svg: '<svg class="h-14 w-14" viewBox="0 0 64 64" fill="none"><path d="M22 20 A10 10 0 0 1 42 20" stroke="#18181b" stroke-width="3" fill="none"/><rect x="14" y="20" width="36" height="36" rx="4" fill="#e7e5e4" stroke="#18181b" stroke-width="3"/><rect x="23" y="29" width="18" height="18" rx="3" fill="#7ce8b5" stroke="#18181b" stroke-width="2"/></svg>',
    },
  };
  for (const btn of document.querySelectorAll(".sandboxPickBtn")) {
    btn.addEventListener("click", () => {
      playSfx("tap");
      const pick = SANDBOX_ITEMS[btn.dataset.sandbox];
      if (!pick) return;
      for (const b of document.querySelectorAll(".sandboxPickBtn")) {
        const active = b === btn;
        b.classList.toggle("bg-[#ffe373]", active);
        b.classList.toggle("bg-white", !active);
      }
      if (el("onboardSandboxSvg")) el("onboardSandboxSvg").innerHTML = pick.svg;
      if (el("onboardSandboxMeta")) el("onboardSandboxMeta").textContent = pick.meta;
    });
  }

  el("onboardScaleRange")?.addEventListener("input", () => {
    previewScale = Number(el("onboardScaleRange").value) || 75;
    if (el("onboardScaleVal")) el("onboardScaleVal").textContent = `${previewScale}%`;
    state.artSizePct = previewScale;
    if (el("artSizeRange")) el("artSizeRange").value = String(previewScale);
    if (el("artSizeVal")) el("artSizeVal").textContent = `${previewScale}%`;
    renderOnboardTexture();
  });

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
      previewShape = btn.dataset.shape || "bottle";
      previewArt = btn.dataset.art || "pinpuff";
      previewColor = btn.dataset.color || "#1E4D3B";
      if (el("onboardModelLabel")) {
        el("onboardModelLabel").textContent = btn.dataset.flexible
          ? "Flexible Starter · Change Anytime"
          : `${btn.textContent.trim()} · Drag to rotate`;
      }
      onboard3d?.rebuild();
      renderOnboardTexture();

      if (btn.dataset.flexible) {
        selectedGoal = "flexible";
        recommendedPreset = null;
        if (el("shapeSelect")) el("shapeSelect").value = "auto";
        el("decisionResultBox").textContent =
          "Flexible mode: you can pick or change any item shape anytime in Stage 1 or Stage 2.";
        return;
      }
      requestDecision(btn.dataset.goal);
      selectedGoal = btn.dataset.goal;
    });
  }
  el("onboardBackBtn").addEventListener("click", () => {
    if (slideIndex > 0) {
      slideIndex -= 1;
      playSfx("tap");
      renderSlide(-1);
    }
  });
  el("onboardNextBtn").addEventListener("click", () => {
    if (slideIndex < 3) {
      slideIndex += 1;
      playSfx("next");
      renderSlide(1);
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
    if (selectedGoal === "flexible") {
      recommendedPreset = null;
      selectedGoal = null;
      if (el("shapeSelect")) el("shapeSelect").value = "auto";
      setStage("idea");
      return;
    }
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
