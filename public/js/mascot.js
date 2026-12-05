const MASCOT_CSS = `
  .pinpuff-patrol {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    animation: pinpuffPatrol 7.5s ease-in-out infinite;
  }
  .pinpuff-patrol.is-jumping,
  .pinpuff-roamer-btn.is-jumping {
    animation: pinpuffJump 0.55s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .pinpuff-svg { overflow: visible; display: block; }
  .pinpuff-eye { transform-origin: center; transform-box: fill-box; }
  @keyframes pinpuffBlink {
    0%, 92%, 100% { transform: scaleY(1); }
    96% { transform: scaleY(0.12); }
  }
  @keyframes pinpuffIdleFloat {
    0%, 100% { transform: translateY(0) rotate(0deg) scale(1); }
    25% { transform: translateY(-4px) rotate(-3deg) scale(1.02, 0.99); }
    50% { transform: translateY(-1px) rotate(0deg) scale(1); }
    75% { transform: translateY(-5px) rotate(3deg) scale(0.99, 1.02); }
  }
  @keyframes pinpuffBob {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-6px) scale(1.04); }
  }
  @keyframes pinpuffPatrol {
    0%, 100% { transform: translateX(-10px) translateY(0); }
    25% { transform: translateX(-3px) translateY(-4px); }
    50% { transform: translateX(10px) translateY(0); }
    75% { transform: translateX(3px) translateY(-4px); }
  }
  @keyframes pinpuffJump {
    0% { transform: translateY(0) scale(1, 1); }
    20% { transform: translateY(2px) scale(1.08, 0.9); }
    50% { transform: translateY(-16px) scale(0.95, 1.08) rotate(-8deg); }
    75% { transform: translateY(-5px) scale(1.04, 0.97) rotate(5deg); }
    100% { transform: translateY(0) scale(1, 1); }
  }
  .pinpuff-idle { animation: pinpuffIdleFloat 2.8s ease-in-out infinite; }
  .pinpuff-idle .pinpuff-eye { animation: pinpuffBlink 3.6s ease-in-out infinite; }
  .pinpuff-bob { animation: pinpuffBob 0.55s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
  .pinpuff-onboard-wrap {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 124%;
    height: 124%;
    margin-top: -14%;
    pointer-events: none;
  }
  .pinpuff-onboard-wrap.is-jumping {
    animation: pinpuffJump 0.65s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .pinpuff-roamer {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 35;
    pointer-events: none;
    will-change: transform;
  }
  .pinpuff-roamer-btn {
    pointer-events: auto;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    background: transparent;
    border: 0;
    padding: 0;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
  }
  .pinpuff-roamer-btn:active {
    cursor: grabbing;
  }
  .pinpuff-bubble {
    margin-bottom: 4px;
    padding: 3px 8px;
    border-radius: 999px;
    border: 2px solid #18181b;
    background: #fffbf2;
    color: #18181b;
    font-size: 10px;
    font-weight: 800;
    white-space: nowrap;
    box-shadow: 2px 2px 0 #18181b;
  }
  @media (prefers-reduced-motion: reduce) {
    .pinpuff-patrol, .pinpuff-patrol.is-jumping, .pinpuff-onboard-wrap.is-jumping,
    .pinpuff-roamer-btn.is-jumping, .pinpuff-idle, .pinpuff-idle .pinpuff-eye, .pinpuff-bob {
      animation: none !important;
    }
    .pinpuff-roamer { transition: none !important; }
  }
`;

let cssInjected = false;
function ensureMascotStyles() {
  if (cssInjected) return;
  const style = document.createElement("style");
  style.textContent = MASCOT_CSS;
  document.head.appendChild(style);
  cssInjected = true;
}

const EXPRESSIONS = {
  idle: {
    eyeL: '<ellipse class="pinpuff-eye" cx="35" cy="45" rx="3.2" ry="4.2" fill="#18181b"/>',
    eyeR: '<ellipse class="pinpuff-eye" cx="61" cy="45" rx="3.2" ry="4.2" fill="#18181b"/>',
    mouth: '<path d="M43 54 Q48 58 53 54" fill="none" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>',
    extra: "",
  },
  celebrate: {
    eyeL: '<path d="M31 46 Q35 41 39 46" fill="none" stroke="#18181b" stroke-width="3.2" stroke-linecap="round"/>',
    eyeR: '<path d="M57 46 Q61 41 65 46" fill="none" stroke="#18181b" stroke-width="3.2" stroke-linecap="round"/>',
    mouth: '<path d="M42 54 Q48 61 54 54" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>',
    extra: '<polygon points="18,22 20,27 25,28 21,31 22,36 18,33 14,36 15,31 11,28 16,27" fill="#ffe373" stroke="#18181b" stroke-width="1.5"/>',
  },
  wink: {
    eyeL: '<path d="M31 46 Q35 41 39 46" fill="none" stroke="#18181b" stroke-width="3.2" stroke-linecap="round"/>',
    eyeR: '<ellipse cx="61" cy="45" rx="3.4" ry="4.4" fill="#18181b"/>',
    mouth: '<path d="M43 54 Q48 58 53 54" fill="none" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/><path d="M48 56 Q50 62 52 56" fill="#ff9f89" stroke="#18181b" stroke-width="2"/>',
    extra: "",
  },
  surprised: {
    eyeL: '<circle cx="35" cy="45" r="4.6" fill="#ffffff" stroke="#18181b" stroke-width="2.5"/><circle cx="35" cy="45" r="2" fill="#18181b"/>',
    eyeR: '<circle cx="61" cy="45" r="4.6" fill="#ffffff" stroke="#18181b" stroke-width="2.5"/><circle cx="61" cy="45" r="2" fill="#18181b"/>',
    mouth: '<ellipse cx="48" cy="57" rx="3.6" ry="4.4" fill="#ff9f89" stroke="#18181b" stroke-width="2.4"/>',
    extra: "",
  },
  mischief: {
    eyeL: '<path d="M31 43 L39 46 L31 49" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    eyeR: '<path d="M65 43 L57 46 L65 49" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    mouth: '<path d="M41 55 Q48 61 55 53" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>',
    extra: "",
  },
  dizzy: {
    eyeL: '<path d="M32 42 L38 48 M38 42 L32 48" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>',
    eyeR: '<path d="M58 42 L64 48 M64 42 L58 48" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>',
    mouth: '<path d="M42 56 Q45 53 48 56 T54 56" fill="none" stroke="#18181b" stroke-width="2.6" stroke-linecap="round"/>',
    extra: "",
  },
  listening: {
    eyeL: '<ellipse class="pinpuff-eye" cx="35" cy="45" rx="3.6" ry="4.6" fill="#18181b"/>',
    eyeR: '<ellipse class="pinpuff-eye" cx="61" cy="45" rx="3.6" ry="4.6" fill="#18181b"/>',
    mouth: '<circle cx="48" cy="56" r="3.2" fill="#ff9f89" stroke="#18181b" stroke-width="2.5"/>',
    extra: "",
  },
  building: {
    eyeL: '<ellipse class="pinpuff-eye" cx="35" cy="45" rx="3.4" ry="4" fill="#18181b"/>',
    eyeR: '<ellipse class="pinpuff-eye" cx="61" cy="45" rx="3.4" ry="4" fill="#18181b"/>',
    mouth: '<path d="M43 55 Q48 59 53 55" fill="none" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>',
    extra: "",
  },
};

export function renderPinpuffSvg({ size = 80, mood = "idle", accentHex = "#7CE8B5" } = {}) {
  const expr = EXPRESSIONS[mood] || EXPRESSIONS.idle;
  const bobClass = mood === "building" || mood === "listening" || mood === "celebrate" ? "pinpuff-bob" : "pinpuff-idle";

  return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" class="pinpuff-svg ${bobClass}" xmlns="http://www.w3.org/2000/svg" aria-label="Merch Oracle mascot">
    ${expr.extra}
    <line x1="48" y1="12" x2="48" y2="22" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="48" cy="11" r="6" fill="${accentHex}" stroke="#18181b" stroke-width="3"/>
    <ellipse cx="38" cy="79" rx="7" ry="4.5" fill="#9bb7ff" stroke="#18181b" stroke-width="3"/>
    <ellipse cx="58" cy="79" rx="7" ry="4.5" fill="#9bb7ff" stroke="#18181b" stroke-width="3"/>
    <circle cx="48" cy="50" r="28" fill="#ffe373" stroke="#18181b" stroke-width="3.8"/>
    <ellipse cx="29" cy="53" rx="5" ry="3.2" fill="#ff9f89"/>
    <ellipse cx="67" cy="53" rx="5" ry="3.2" fill="#ff9f89"/>
    ${expr.eyeL}
    ${expr.eyeR}
    ${expr.mouth}
  </svg>`;
}

const CLICK_MOODS = ["wink", "celebrate", "mischief", "surprised", "dizzy"];
const ROAMER_QUIPS = [
  "Boing!",
  "Scroll faster!",
  "Spin the 3D model!",
  "Need a quote?",
  "Pokey pokey!",
];

export function createMascotController(el, { onInteract } = {}) {
  ensureMascotStyles();
  let currentMood = "idle";
  let currentAccent = "#7CE8B5";
  let moodCycleIdx = 0;
  let bubbleTimer = null;

  const roamer = document.createElement("div");
  roamer.id = "pinpuffRoamer";
  roamer.className = "pinpuff-roamer";
  roamer.innerHTML = `<button type="button" class="pinpuff-roamer-btn" aria-label="Tap or drag Merch Oracle" title="Tap or drag Merch Oracle!">
    <span id="pinpuffRoamBubble" class="pinpuff-bubble hidden"></span>
    <span id="pinpuffRoamSvg"></span>
  </button>`;
  document.body.appendChild(roamer);

  function update(mood = currentMood, tip = null, accentHex = currentAccent) {
    currentMood = mood;
    currentAccent = accentHex || "#7CE8B5";
    const tipEl = el("mascotTipText");
    if (tipEl && tip) tipEl.textContent = tip;
    const onboardSlot = el("mascotOnboardSlot");
    if (onboardSlot) {
      onboardSlot.innerHTML = `<span class="pinpuff-onboard-wrap">${renderPinpuffSvg({ size: "100%", mood: currentMood, accentHex: currentAccent })}</span>`;
    }
    const roamSvg = el("pinpuffRoamSvg");
    if (roamSvg) {
      roamSvg.innerHTML = renderPinpuffSvg({ size: 58, mood: currentMood, accentHex: currentAccent });
    }
  }

  function showRoamBubble(text) {
    const bubble = el("pinpuffRoamBubble");
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.remove("hidden");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.add("hidden"), 2000);
  }

  function jump(tip) {
    const nextMood = CLICK_MOODS[moodCycleIdx % CLICK_MOODS.length];
    moodCycleIdx += 1;
    update(nextMood, tip);
    for (const sel of [
      el("mascotOnboardSlot")?.querySelector(".pinpuff-onboard-wrap"),
      roamer.querySelector(".pinpuff-roamer-btn"),
    ]) {
      if (!sel) continue;
      sel.classList.remove("is-jumping");
      void sel.offsetWidth;
      sel.classList.add("is-jumping");
      setTimeout(() => sel.classList.remove("is-jumping"), 680);
    }
  }

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let roamX = Math.max(16, window.innerWidth - 96);
  let roamY = Math.max(88, window.innerHeight - 130);
  let vx = -0.55;
  let vy = -0.35;
  let dragging = false;
  let dragMoved = false;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let originX = roamX;
  let originY = roamY;
  let scrollBounceY = 0;
  let lastScrollY = window.scrollY;
  let scrollResetTimer = null;

  function clampBounds() {
    const maxX = Math.max(16, window.innerWidth - 76);
    const maxY = Math.max(16, window.innerHeight - 86);
    roamX = Math.min(maxX, Math.max(12, roamX));
    roamY = Math.min(maxY, Math.max(12, roamY));
    return { maxX, maxY };
  }

  function applyRoamerTransform() {
    const onboardOpen = !el("onboardingOverlay")?.classList.contains("hidden");
    roamer.classList.toggle("hidden", onboardOpen);
    clampBounds();
    roamer.style.transform = `translate3d(${Math.round(roamX)}px, ${Math.round(roamY + scrollBounceY)}px, 0)`;
  }

  const roamerBtn = roamer.querySelector(".pinpuff-roamer-btn");
  roamerBtn?.addEventListener("pointerdown", (e) => {
    dragging = true;
    dragMoved = false;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    originX = roamX;
    originY = roamY;
    try { roamerBtn.setPointerCapture(e.pointerId); } catch {}
    update("surprised");
  });
  roamerBtn?.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - pointerStartX;
    const dy = e.clientY - pointerStartY;
    if (Math.hypot(dx, dy) > 6) dragMoved = true;
    roamX = originX + dx;
    roamY = originY + dy;
    applyRoamerTransform();
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    try { roamerBtn.releasePointerCapture(e.pointerId); } catch {}
    if (!dragMoved) {
      const quip = ROAMER_QUIPS[moodCycleIdx % ROAMER_QUIPS.length];
      showRoamBubble(quip);
      onInteract?.(quip);
    } else {
      showRoamBubble("Comfy spot!");
      update("wink");
    }
  }
  roamerBtn?.addEventListener("pointerup", endDrag);
  roamerBtn?.addEventListener("pointercancel", endDrag);

  if (!reduced) {
    window.addEventListener("scroll", () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      scrollBounceY = Math.max(-28, Math.min(28, dy * 0.45));
      if (Math.abs(dy) > 25 && !dragging) update("surprised");
      applyRoamerTransform();
      clearTimeout(scrollResetTimer);
      scrollResetTimer = setTimeout(() => {
        scrollBounceY = 0;
        if (!dragging) update("idle");
        applyRoamerTransform();
      }, 220);
    }, { passive: true });

    function stepRoam() {
      const onboardOpen = !el("onboardingOverlay")?.classList.contains("hidden");
      if (!dragging && !onboardOpen && !document.hidden) {
        roamX += vx;
        roamY += vy;
        const maxX = Math.max(16, window.innerWidth - 76);
        const maxY = Math.max(16, window.innerHeight - 86);
        if (roamX <= 12 || roamX >= maxX) vx *= -1;
        if (roamY <= 12 || roamY >= maxY) vy *= -1;
        applyRoamerTransform();
      }
      requestAnimationFrame(stepRoam);
    }
    requestAnimationFrame(stepRoam);
  }

  const onboardOverlay = el("onboardingOverlay");
  if (onboardOverlay && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => applyRoamerTransform()).observe(onboardOverlay, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  window.addEventListener("resize", applyRoamerTransform);
  update("idle", "Ready to turn your idea into factory specs.");
  applyRoamerTransform();
  return { update, jump, syncVisibility: applyRoamerTransform };
}
