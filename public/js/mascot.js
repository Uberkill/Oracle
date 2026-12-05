const MASCOT_CSS = `
  .pinpuff-patrol {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    animation: pinpuffPatrol 7.5s ease-in-out infinite;
  }
  .pinpuff-patrol.is-jumping {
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
  @media (prefers-reduced-motion: reduce) {
    .pinpuff-patrol, .pinpuff-patrol.is-jumping, .pinpuff-onboard-wrap.is-jumping, .pinpuff-idle, .pinpuff-idle .pinpuff-eye, .pinpuff-bob { animation: none !important; }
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

export function renderPinpuffSvg({ size = 80, mood = "idle", accentHex = "#7CE8B5" } = {}) {
  const happy = mood === "celebrate";
  const listening = mood === "listening";
  const bobClass = mood === "building" || mood === "listening" || happy ? "pinpuff-bob" : "pinpuff-idle";
  const eyeLeft = happy
    ? `<path d="M31 46 Q35 41 39 46" fill="none" stroke="#18181b" stroke-width="3.2" stroke-linecap="round"/>`
    : `<ellipse class="pinpuff-eye" cx="35" cy="45" rx="3.2" ry="4.2" fill="#18181b"/>`;
  const eyeRight = happy
    ? `<path d="M57 46 Q61 41 65 46" fill="none" stroke="#18181b" stroke-width="3.2" stroke-linecap="round"/>`
    : `<ellipse class="pinpuff-eye" cx="61" cy="45" rx="3.2" ry="4.2" fill="#18181b"/>`;
  const mouth = happy
    ? `<path d="M42 54 Q48 61 54 54" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/>`
    : listening
      ? `<circle cx="48" cy="56" r="3.2" fill="#ff9f89" stroke="#18181b" stroke-width="2.5"/>`
      : `<path d="M43 54 Q48 58 53 54" fill="none" stroke="#18181b" stroke-width="2.8" stroke-linecap="round"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" class="pinpuff-svg ${bobClass}" xmlns="http://www.w3.org/2000/svg" aria-label="Pinpuff mascot">
    <line x1="48" y1="12" x2="48" y2="22" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="48" cy="11" r="6" fill="${accentHex}" stroke="#18181b" stroke-width="3"/>
    <ellipse cx="38" cy="79" rx="7" ry="4.5" fill="#9bb7ff" stroke="#18181b" stroke-width="3"/>
    <ellipse cx="58" cy="79" rx="7" ry="4.5" fill="#9bb7ff" stroke="#18181b" stroke-width="3"/>
    <circle cx="48" cy="50" r="28" fill="#ffe373" stroke="#18181b" stroke-width="3.8"/>
    <ellipse cx="29" cy="53" rx="5" ry="3.2" fill="#ff9f89"/>
    <ellipse cx="67" cy="53" rx="5" ry="3.2" fill="#ff9f89"/>
    ${eyeLeft}
    ${eyeRight}
    ${mouth}
  </svg>`;
}

export function createMascotController(el) {
  ensureMascotStyles();
  let currentMood = "idle";
  let currentAccent = "#7CE8B5";

  function update(mood = currentMood, tip = null, accentHex = currentAccent) {
    currentMood = mood;
    currentAccent = accentHex || "#7CE8B5";
    const slot = el("mascotStageSlot");
    if (slot) {
      slot.innerHTML = `<span class="pinpuff-patrol">${renderPinpuffSvg({ size: "100%", mood: currentMood, accentHex: currentAccent })}</span>`;
    }
    const tipEl = el("mascotTipText");
    if (tipEl && tip) tipEl.textContent = tip;
    const onboardSlot = el("mascotOnboardSlot");
    if (onboardSlot) {
      onboardSlot.innerHTML = `<span class="pinpuff-onboard-wrap">${renderPinpuffSvg({ size: "100%", mood: currentMood, accentHex: currentAccent })}</span>`;
    }
  }

  function jump(tip) {
    update("celebrate", tip);
    for (const sel of [
      el("mascotStageSlot")?.querySelector(".pinpuff-patrol"),
      el("mascotOnboardSlot")?.querySelector(".pinpuff-onboard-wrap"),
    ]) {
      if (!sel) continue;
      sel.classList.add("is-jumping");
      setTimeout(() => sel.classList.remove("is-jumping"), 680);
    }
  }

  update("idle", "Ready to turn your idea into factory specs.");
  return { update, jump };
}
