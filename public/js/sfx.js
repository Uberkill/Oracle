const SFX_KEY = "oracle_sfx";
let audioCtx = null;

export function isSfxEnabled() {
  return localStorage.getItem(SFX_KEY) !== "off";
}

export function setSfxEnabled(enabled) {
  localStorage.setItem(SFX_KEY, enabled ? "on" : "off");
}

function ensureAudioCtx() {
  if (!isSfxEnabled()) return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playSfx(kind = "tap") {
  try {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "chime") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      osc.frequency.setValueAtTime(783.99, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.29);
      return;
    }

    const freqMap = { tap: 440, next: 540, pop: 620, note: 587.33 };
    osc.type = kind === "pop" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freqMap[kind] || 440, now);
    if (kind === "pop") osc.frequency.exponentialRampToValueAtTime(840, now + 0.09);
    gain.gain.setValueAtTime(kind === "note" ? 0.04 : 0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch {}
}
