export const PRESET_ART_MAP = {
  keychain_pin: { base: "pin_blank", art: "cat", shape: "pin" },
  fox_pin: { base: "pin_blank", art: "fox", shape: "pin" },
  sticker_pack: { base: "card", art: "froggy", shape: "print" },
  print_book: { base: "card", art: "mountain", shape: "print" },
  boxed_merch: { base: "bottle", art: "pinpuff", shape: "bottle" },
  tote_bag: { base: "tote", art: "monogram", shape: "tote" },
};

export const FINISH_LABELS = {
  matte: "Matte Lamination",
  gloss: "High-Gloss UV",
  kraft: "Natural Kraft",
  powder_coat: "Matte Powder Coat",
};

const finishPatternCache = {};

export function getFinishPattern(ctx, kind) {
  if (kind !== "kraft" && kind !== "powder_coat") return null;
  if (finishPatternCache[kind]) return finishPatternCache[kind];
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext("2d");
  let seed = kind === "kraft" ? 1337 : 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (kind === "kraft") {
    for (let i = 0; i < 110; i++) {
      tctx.fillStyle = rand() > 0.5 ? "rgba(120,72,28,0.12)" : "rgba(255,244,224,0.14)";
      tctx.fillRect(rand() * 64, rand() * 64, 2 + rand() * 5, 1);
    }
  } else {
    for (let i = 0; i < 180; i++) {
      tctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
      tctx.fillRect(rand() * 64, rand() * 64, 1.5, 1.5);
    }
  }
  finishPatternCache[kind] = ctx.createPattern(tile, "repeat");
  return finishPatternCache[kind];
}

export function isLightHex(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

export function drawSampleCanvas(kind) {
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 480;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 480, 480);

  if (kind === "bottle") {
    ctx.fillStyle = "#fffbf2";
    ctx.fillRect(0, 0, 480, 480);
    ctx.fillStyle = "#18181b";
    ctx.fillRect(195, 48, 90, 42);
    ctx.fillStyle = "#7ce8b5";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(156, 98, 168, 326, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#18181b";
    ctx.font = "800 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("500ML BOTTLE", 240, 270);
  } else if (kind === "pin_blank") {
    ctx.fillStyle = "#fffbf2";
    ctx.fillRect(0, 0, 480, 480);
    ctx.fillStyle = "#d4af37";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(240, 240, 156, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(240, 240, 134, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "tote") {
    ctx.fillStyle = "#fffbf2";
    ctx.fillRect(0, 0, 480, 480);
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(240, 145, 58, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#e7e5e4";
    ctx.beginPath();
    ctx.roundRect(118, 145, 244, 265, 16);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "card") {
    ctx.fillStyle = "#fffbf2";
    ctx.fillRect(0, 0, 480, 480);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(115, 68, 250, 344, 14);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "fox") {
    ctx.fillStyle = "#fb923c";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(120, 195);
    ctx.lineTo(136, 86);
    ctx.lineTo(208, 152);
    ctx.lineTo(272, 152);
    ctx.lineTo(344, 86);
    ctx.lineTo(360, 195);
    ctx.lineTo(340, 315);
    ctx.lineTo(240, 380);
    ctx.lineTo(140, 315);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff7ed";
    ctx.beginPath();
    ctx.moveTo(148, 260);
    ctx.lineTo(240, 372);
    ctx.lineTo(332, 260);
    ctx.lineTo(278, 286);
    ctx.lineTo(240, 258);
    ctx.lineTo(202, 286);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(196, 224, 14, 0, Math.PI * 2);
    ctx.arc(284, 224, 14, 0, Math.PI * 2);
    ctx.arc(240, 302, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "froggy") {
    ctx.fillStyle = "#4ade80";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(170, 155, 48, 0, Math.PI * 2);
    ctx.arc(310, 155, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(240, 265, 148, 110, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(170, 155, 22, 0, Math.PI * 2);
    ctx.arc(310, 155, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(170, 155, 10, 0, Math.PI * 2);
    ctx.arc(310, 155, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(240, 275, 46, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (kind === "mountain") {
    ctx.fillStyle = "#ff9f89";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(70, 370);
    ctx.lineTo(200, 140);
    ctx.lineTo(310, 290);
    ctx.lineTo(360, 210);
    ctx.lineTo(420, 370);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(340, 118, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe373";
    ctx.fill();
    ctx.stroke();
  } else if (kind === "cat") {
    ctx.fillStyle = "#ff9f89";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(130, 190);
    ctx.lineTo(150, 90);
    ctx.lineTo(215, 145);
    ctx.lineTo(265, 145);
    ctx.lineTo(330, 90);
    ctx.lineTo(350, 190);
    ctx.arc(240, 250, 115, -0.5, Math.PI + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(200, 245, 14, 0, Math.PI * 2);
    ctx.arc(280, 245, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(240, 280, 18, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (kind === "monogram") {
    ctx.fillStyle = "#7ce8b5";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.roundRect(56, 56, 368, 368, 40);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#18181b";
    ctx.font = "900 108px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ORCL", 240, 275);
  } else {
    ctx.fillStyle = "#ffe373";
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(240, 250, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff9f89";
    ctx.beginPath();
    ctx.ellipse(145, 265, 26, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(335, 265, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(190, 225, 16, 0, Math.PI * 2);
    ctx.arc(290, 225, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  return c.toDataURL("image/png");
}

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildDielineSvg(shape, spec, creatorName) {
  const rawD = spec?.dimensionsMm || {};
  const d = {
    w: Number.isFinite(Number(rawD.w)) ? Math.max(10, Math.min(1000, Math.round(Number(rawD.w)))) : 60,
    h: Number.isFinite(Number(rawD.h)) ? Math.max(10, Math.min(1000, Math.round(Number(rawD.h)))) : 60,
    d: Number.isFinite(Number(rawD.d)) ? Math.max(1, Math.min(500, Math.round(Number(rawD.d)))) : 20,
  };
  const prefix = creatorName?.trim() ? `${escapeXml(creatorName.trim())} — ` : "";
  const title = escapeXml(spec?.productName || "Oracle Merch");

  if (shape === "bottle") {
    const wrapMm = Math.round(Math.PI * Math.min(d.w || 75, d.d || 75));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="240" viewBox="0 0 420 240">
  <rect x="20" y="30" width="350" height="170" fill="none" stroke="#18181b" stroke-width="2"/>
  <rect x="370" y="30" width="26" height="170" fill="none" stroke="#18181b" stroke-dasharray="4 3" stroke-width="1.5"/>
  <rect x="36" y="46" width="318" height="138" fill="none" stroke="#dc2626" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="195" y="110" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">${prefix}${title} Cylindrical Wrap</text>
  <text x="195" y="130" font-family="sans-serif" font-size="11" text-anchor="middle">Wrap: ${wrapMm} x ${d.h} mm (+ 10mm seam overlap)</text>
</svg>`;
  }

  if (shape === "pin") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="280" viewBox="0 0 280 280">
  <circle cx="140" cy="140" r="108" fill="none" stroke="#18181b" stroke-width="2"/>
  <circle cx="140" cy="140" r="92" fill="none" stroke="#dc2626" stroke-dasharray="6 4" stroke-width="1.5"/>
  <circle cx="140" cy="64" r="5" fill="none" stroke="#18181b" stroke-width="1.5"/>
  <text x="140" y="138" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">${prefix}${title}</text>
  <text x="140" y="156" font-family="sans-serif" font-size="11" text-anchor="middle">${d.w} x ${d.h} x ${d.d} mm Cut + Bleed</text>
</svg>`;
  }

  if (shape === "box") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280" viewBox="0 0 440 280">
  <path d="M90 20 H180 V70 H410 V210 H180 V260 H90 V210 H30 V70 H90 Z" fill="none" stroke="#18181b" stroke-width="2"/>
  <path d="M25 85 L30 70 M25 195 L30 210 M90 70 H410 M90 210 H410 M180 70 V210 M270 70 V210 M360 70 V210" fill="none" stroke="#dc2626" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="225" y="138" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${prefix}${title} Carton Net</text>
  <text x="225" y="156" font-family="sans-serif" font-size="10" text-anchor="middle">${d.w} x ${d.h} x ${d.d} mm (Solid=Cut, Dashed=Crease)</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
  <rect x="20" y="20" width="280" height="200" fill="none" stroke="#18181b" stroke-width="2"/>
  <rect x="36" y="36" width="248" height="168" fill="none" stroke="#dc2626" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="160" y="116" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">${prefix}${title}</text>
  <text x="160" y="134" font-family="sans-serif" font-size="11" text-anchor="middle">${d.w} x ${d.h} x ${d.d} mm Trim + Bleed</text>
</svg>`;
}
