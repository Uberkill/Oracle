import { createMascotController } from "/js/mascot.js?v=6";
import { createOnboarding } from "/js/onboarding.js?v=8";
import {
  PRESET_ART_MAP,
  FINISH_LABELS,
  getFinishPattern,
  isLightHex,
  drawSampleCanvas,
  buildDielineSvg,
} from "/js/sample-art.js?v=1";
import { createStudio3D, getShapeUvAspect, inferShapeFromSpec } from "/js/studio-3d.js?v=2";
import { isSfxEnabled, playSfx, setSfxEnabled } from "/js/sfx.js?v=1";

const STORAGE_KEYS = {
  creator: "oracle_creator_name",
  accessCode: "oracle_access_code",
  onboarded: "oracle_onboarded",
  builderMode: "oracle_builder_mode",
  sfx: "oracle_sfx",
};

const state = {
  stage: "idea",
  spec: null,
  cost: null,
  mode: "demo",
  images: [null, null],
  imageWidthPx: null,
  audioBase64: null,
  audioMimeType: null,
  artImg: null,
  artLayers: [],
  activeLayerId: null,
  baseShape: "auto",
  artSizePct: 75,
  artOffsetX: 0,
  artOffsetY: 0,
  printDpi: 300,
  inFlight: false,
  creatorName: localStorage.getItem(STORAGE_KEYS.creator) || "",
  accessCode: localStorage.getItem(STORAGE_KEYS.accessCode) || "",
  builderMode: localStorage.getItem(STORAGE_KEYS.builderMode) || "guided",
  onboarded: localStorage.getItem(STORAGE_KEYS.onboarded) === "1",
};

const el = (id) => document.getElementById(id);
const mascot = createMascotController(el, {
  onInteract: (quip) => {
    playSfx("pop");
    mascot.jump(quip);
  },
});
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("demo") === "1") el("demoToggle").checked = true;

let artLoadSeq = 0;

const studio3d = createStudio3D({
  mount: el("threeMount"),
  canvas: el("packCanvas"),
  getSpec: () => state.spec,
  getFinish: () => el("finishSelect")?.value || "matte",
  getShapeOverride: () => el("shapeSelect")?.value || "auto",
  isActive: () => state.stage === "design",
});

function rebuildThreeItem() {
  studio3d.rebuild();
}

function ensureThree() {
  studio3d.ensure();
}

function drawPackagingCanvas() {
  const canvas = el("packCanvas");
  const ctx = canvas.getContext("2d");
  const color = state.spec?.boxColorHex || el("colorPicker").value || "#1E4D3B";
  const finish = state.spec?.finish || el("finishSelect")?.value || "matte";
  const lightBg = isLightHex(color);
  const inkColor = lightBg ? "#18181B" : "#FFFFFF";

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pattern = getFinishPattern(ctx, finish);
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const shape = inferShapeFromSpec(state.spec, el("shapeSelect")?.value);
  const uvAspect = getShapeUvAspect(shape, state.spec);
  const uvScaleX = uvAspect >= 1 ? 1 / uvAspect : 1;
  const uvScaleY = uvAspect < 1 ? uvAspect : 1;

  const layers = state.artLayers.length
    ? state.artLayers
    : state.artImg
      ? [{ img: state.artImg, x: state.artOffsetX || 0, y: state.artOffsetY || 0, sizePct: Number(state.artSizePct) || 75, rotDeg: 0 }]
      : [];

  if (layers.length) {
    for (const layer of layers) {
      const img = layer.img;
      const pct = Number(layer.sizePct) || 75;
      const targetBox = Math.round(230 * (pct / 100));
      const imgW = img.width || img.naturalWidth || 480;
      const imgH = img.height || img.naturalHeight || 480;
      const scale = Math.min(targetBox / imgW, targetBox / imgH);
      const w = imgW * scale;
      const h = imgH * scale;
      const cx = canvas.width / 2 + (layer.x || 0);
      const cy = canvas.height / 2 + (layer.y || 0);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(uvScaleX, uvScaleY);
      ctx.rotate(((layer.rotDeg || 0) * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = inkColor;
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.spec?.productName || "Creator Artwork", canvas.width / 2, canvas.height / 2);
  }

  const sheen = el("packSheenOverlay");
  const finishPill = el("packFinishPill");
  if (sheen) {
    if (finish === "gloss") {
      sheen.style.background =
        "linear-gradient(125deg, rgba(255,255,255,0.0) 25%, rgba(255,255,255,0.34) 45%, rgba(255,255,255,0.05) 56%, rgba(255,255,255,0.0) 100%)";
    } else if (finish === "matte") {
      sheen.style.background =
        "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.12), rgba(0,0,0,0.08))";
    } else if (finish === "powder_coat") {
      sheen.style.background =
        "linear-gradient(160deg, rgba(255,255,255,0.06), rgba(0,0,0,0.1))";
    } else {
      sheen.style.background =
        "radial-gradient(circle at 50% 50%, rgba(217,119,6,0.06), rgba(120,53,15,0.1))";
    }
  }
  if (finishPill) {
    finishPill.textContent = state.cost?.materialSpec?.finishLabel || FINISH_LABELS[finish] || "Matte Lamination";
  }

  studio3d.refreshTexture();
}

function updateDpiBadge() {
  const badge = el("dpiMetaBadge");
  if (!badge) return;
  const dpi = Number(el("dpiSelect")?.value || state.printDpi || 300);
  state.printDpi = dpi;
  const d = state.spec?.dimensionsMm || { w: 60, h: 60 };
  const pxW = Math.round(((d.w || 60) / 25.4) * dpi);
  const pxH = Math.round(((d.h || 60) / 25.4) * dpi);
  badge.textContent = `Target: ${pxW}x${pxH}px @ ${dpi} DPI`;
}

function detectDeviceLayout() {
  const isMobile = window.innerWidth < 768;
  const isLandscape = window.innerWidth > window.innerHeight;
  const orientation = isLandscape ? "landscape" : "portrait";
  document.body.dataset.device = isMobile ? "mobile" : "desktop";
  document.body.dataset.orientation = orientation;
  el("deviceBadge").textContent = isMobile
    ? `Mobile · ${isLandscape ? "Landscape" : "Portrait"}`
    : "Desktop Studio";
  studio3d.setMobileCamera(isMobile);
}

function syncCreatorUi() {
  const badge = el("creatorBadge");
  if (state.creatorName.trim()) {
    badge.textContent = state.creatorName.trim();
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }
  el("creatorNameInput").value = state.creatorName;
  el("accessCodeInput").value = state.accessCode;
  for (const btn of document.querySelectorAll(".profileBtn")) {
    const active = btn.dataset.profile === state.builderMode;
    const isPro = btn.dataset.profile === "pro";
    btn.classList.toggle("bg-[#7ce8b5]", active && !isPro);
    btn.classList.toggle("bg-[#9bb7ff]", active && isPro);
    btn.classList.toggle("bg-white", !active);
  }
  const isProMode = state.builderMode === "pro";
  const stageNav = el("stageNav");
  if (stageNav) {
    stageNav.classList.toggle("bg-[#eef2ff]", isProMode);
    stageNav.classList.toggle("bg-[#fffbf2]", !isProMode);
  }
  const profileBadge = el("profileBadge");
  if (profileBadge) {
    profileBadge.textContent = isProMode ? "Tech Spec" : "Guided";
    profileBadge.classList.toggle("bg-[#9bb7ff]", isProMode);
    profileBadge.classList.toggle("bg-[#e8f8f0]", !isProMode);
  }
  if (el("settingsModeBtn")) {
    el("settingsModeBtn").textContent = `Mode: ${isProMode ? "Technical Builder" : "New to Making"}`;
  }
  if (el("settingsDemoBtn")) {
    el("settingsDemoBtn").textContent = `Demo: ${el("demoToggle")?.checked ? "On" : "Off"}`;
  }
  el("guidedSizeRow")?.classList.toggle("hidden", isProMode);
  el("techDimsCard")?.classList.toggle("hidden", !isProMode);
  const dpiRow = el("techDpiRow");
  if (dpiRow) {
    dpiRow.classList.toggle("hidden", !isProMode);
    dpiRow.classList.toggle("flex", isProMode);
  }
  const dimsBadge = el("techDimsBadge");
  if (isProMode && state.spec?.dimensionsMm) {
    const d = state.spec.dimensionsMm;
    dimsBadge.textContent = `Spec: ${d.w} x ${d.h} x ${d.d} mm · ${state.spec.manufacturingProcess}`;
    dimsBadge.classList.remove("hidden");
  } else {
    dimsBadge.classList.add("hidden");
  }
}

function formatRfq(rawRfq) {
  if (!state.creatorName.trim()) return rawRfq;
  return `Studio / Creator: ${state.creatorName.trim()}\n${rawRfq}`;
}

function renderResult(data) {
  state.spec = data.spec;
  state.cost = data.cost;
  state.mode = data.mode === "live" ? "live" : "demo";

  if (el("modeBadge")) {
    el("modeBadge").textContent = state.mode === "live" ? "Live Gemini" : "Demo Fixture";
  }
  el("activeProductPill").textContent = data.spec.productName;
  const detectedEl = el("detectedObjectBadge");
  if (detectedEl) {
    const obj = data.spec.detectedObject || data.spec.productName;
    const zone = data.spec.printZone || "Front wrap";
    detectedEl.textContent = `Detected: ${obj} · Print Zone: ${zone}`;
    detectedEl.classList.remove("hidden");
  }
  el("summaryText").textContent = data.spec.plainEnglishSummary;
  el("qtySelect").value = String(data.spec.quantity);
  el("regionSelect").value = data.spec.region;
  el("finishSelect").value = data.spec.finish;
  el("colorPicker").value = data.spec.boxColorHex;
  el("langSelect").value = data.spec.rfqLanguage;
  if (el("dimWInput") && data.spec.dimensionsMm) {
    el("dimWInput").value = String(data.spec.dimensionsMm.w ?? 60);
    el("dimHInput").value = String(data.spec.dimensionsMm.h ?? 60);
    el("dimDInput").value = String(data.spec.dimensionsMm.d ?? 20);
  }

  el("unitCostVal").textContent = `S$${data.cost.selected.landedUnitSgd.toFixed(2)}`;
  el("toolingVal").textContent = `S$${data.cost.toolingSgd}`;
  el("totalCostVal").textContent = `S$${data.cost.selected.totalLandedSgd.toFixed(0)}`;

  el("moqTableBody").innerHTML = data.cost.moqComparison
    .map(
      (r) => `<tr class="border-b border-zinc-200 ${r.quantity === data.spec.quantity ? "bg-[#ffe373]/60 font-extrabold text-zinc-900" : ""}">
        <td class="px-3 py-2">${r.quantity}</td>
        <td class="px-3 py-2">S$${r.unitMaterialSgd.toFixed(2)}</td>
        <td class="px-3 py-2">S$${r.setupPerUnitSgd.toFixed(2)}</td>
        <td class="px-3 py-2">S$${r.shippingPerUnitSgd.toFixed(2)}</td>
        <td class="px-3 py-2">S$${r.landedUnitSgd.toFixed(2)}</td>
      </tr>`
    )
    .join("");

  el("preflightList").innerHTML = "";
  for (const w of data.cost.preflightWarnings) {
    const li = document.createElement("li");
    li.textContent = `- ${w}`;
    el("preflightList").appendChild(li);
  }

  const matEl = el("materialSpecSummary");
  if (matEl && data.cost.materialSpec) {
    const m = data.cost.materialSpec;
    matEl.textContent = `Material & Print Spec: ${m.substrate} | ${m.printMethod} | ${m.surfaceSpec} | Bleed ${m.bleedMm}mm / Safe ${m.safeZoneMm}mm`;
    matEl.classList.remove("hidden");
  }
  el("rfqBox").textContent = formatRfq(data.rfq);
  renderSourcingLinks(data.spec);
  if (el("marketLeadsBox")) el("marketLeadsBox").classList.add("hidden");
  updateDpiBadge();
  syncCreatorUi();
  mascot.update("design", `Styled ${data.spec.productName}`, data.spec.boxColorHex);
  drawPackagingCanvas();
  rebuildThreeItem();
}

async function setStage(nextStage) {
  if (!["idea", "design", "factory"].includes(nextStage)) return;
  if (nextStage !== "idea" && !state.spec && !state.inFlight) {
    await runAnalyze(inferFallbackPreset(), nextStage);
    return;
  }

  state.stage = nextStage;
  const applyStageDom = () => {
    for (const name of ["idea", "design", "factory"]) {
      el(`stage-${name}`).classList.toggle("hidden", name !== nextStage);
    }
    for (const tab of document.querySelectorAll(".stageTab")) {
      const active = tab.dataset.stage === nextStage;
      tab.classList.toggle("step-pill-active", active);
      tab.classList.toggle("bg-white", !active);
    }
  };
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (!reducedMotion && !document.hidden && typeof document.startViewTransition === "function") {
    try {
      const vt = document.startViewTransition(applyStageDom);
      vt.finished.catch(() => {});
    } catch {
      applyStageDom();
    }
  } else {
    applyStageDom();
  }
  if (nextStage === "design") {
    requestAnimationFrame(() => {
      ensureThree();
      drawPackagingCanvas();
    });
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

let recalcSeq = 0;

function safeHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

el("fetchLeadsBtn")?.addEventListener("click", async () => {
  if (!state.spec) return;
  const btn = el("fetchLeadsBtn");
  const box = el("marketLeadsBox");
  btn.disabled = true;
  btn.textContent = "Searching Market...";
  playSfx("tap");
  try {
    const isDemo = el("demoToggle")?.checked;
    const res = await fetch(`/api/market-leads${isDemo ? "?demo=1" : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productName: state.spec.productName,
        category: state.spec.category,
        quantity: state.spec.quantity,
        region: state.spec.region,
        finish: state.spec.finish,
        demo: isDemo,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Lead search failed");
    box.innerHTML = "";

    const summary = document.createElement("div");
    summary.className = "flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2";
    const rangeText = document.createElement("span");
    rangeText.className = "font-extrabold text-zinc-900";
    rangeText.textContent = `Market Range: S$${data.marketRangeSgd.min.toFixed(2)} - S$${data.marketRangeSgd.max.toFixed(2)} / pc (${data.marketRangeSgd.note})`;
    const badge = document.createElement("span");
    badge.className = "rounded-full border border-zinc-900 bg-[#7ce8b5] px-2 py-0.5 text-[10px] font-extrabold";
    badge.textContent = data.source === "gemini_search" ? "Live Google Search" : "Indexed Directory";
    summary.append(rangeText, badge);
    box.appendChild(summary);

    const leadGrid = document.createElement("div");
    leadGrid.className = "grid gap-2 sm:grid-cols-2";
    for (const lead of data.leads || []) {
      const card = document.createElement("a");
      const href = safeHttpsUrl(lead.url) || "https://www.alibaba.com/";
      card.href = href;
      card.target = "_blank";
      card.rel = "noopener noreferrer";
      card.className = "block rounded-lg border border-zinc-900 bg-[#fffbf2] p-2 hover:bg-[#ffe373]";
      const title = document.createElement("div");
      title.className = "font-extrabold text-zinc-900";
      title.textContent = lead.name || "Supplier Lead";
      const meta = document.createElement("div");
      meta.className = "text-[11px] font-semibold text-zinc-700";
      meta.textContent = `${lead.region || "SEA/CN"} · MOQ ${lead.moq || "100+"} · ${lead.estUnitSgd || "Quote"}`;
      card.append(title, meta);
      leadGrid.appendChild(card);
    }
    box.appendChild(leadGrid);

    if (data.citations?.length) {
      const citeRow = document.createElement("div");
      citeRow.className = "flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-bold text-zinc-600";
      citeRow.textContent = "Sources: ";
      for (const c of data.citations) {
        const href = safeHttpsUrl(c.url);
        if (!href) continue;
        const a = document.createElement("a");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = "underline hover:text-zinc-900";
        a.textContent = c.title || "Link";
        citeRow.appendChild(a);
      }
      box.appendChild(citeRow);
    }

    box.classList.remove("hidden");
    playSfx("chime");
  } catch (err) {
    box.textContent = err.message;
    box.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = "Fetch Live Market & Leads";
  }
});

function renderSourcingLinks(spec) {
  const box = el("sourcingLinksBox");
  if (!box) return;
  const query = encodeURIComponent(spec?.productName || "custom merchandise");
  const links = [
    { label: "Alibaba Supplier Search", href: `https://www.alibaba.com/trade/search?SearchText=${query}`, bg: "bg-[#ffe373]" },
    { label: "Post on Alibaba RFQ", href: "https://rfq.alibaba.com/", bg: "bg-[#7ce8b5]" },
    { label: "Made-in-China Search", href: `https://www.made-in-china.com/productdirectory.do?word=${query}`, bg: "bg-white" },
    { label: "Local SG/MY Merch Printers", href: `https://www.google.com/search?q=${query}+custom+printing+manufacturer+Singapore+Malaysia`, bg: "bg-white" },
  ];
  box.innerHTML = "";
  for (const item of links) {
    const a = document.createElement("a");
    a.href = item.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = `pop-btn inline-flex items-center rounded-lg ${item.bg} px-3 py-1.5 text-xs font-bold text-zinc-900`;
    a.textContent = item.label;
    box.appendChild(a);
  }
}

async function recalcCost() {
  if (!state.spec) return;
  const seq = ++recalcSeq;
  state.spec.quantity = Number(el("qtySelect").value);
  state.spec.region = el("regionSelect").value;
  state.spec.finish = el("finishSelect").value;
  state.spec.boxColorHex = el("colorPicker").value;
  state.spec.rfqLanguage = el("langSelect").value;

  // Optimistic visual update before network response returns.
  playSfx("tap");
  drawPackagingCanvas();
  mascot.update("design", `Styled ${state.spec.productName}`, state.spec.boxColorHex);
  el("costSyncBadge").classList.remove("hidden");

  try {
    const res = await fetch("/api/cost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.spec),
    });
    const data = await res.json();
    if (seq !== recalcSeq) return;
    if (!res.ok) throw new Error(data.error || "Cost recalculation failed");
    renderResult({ mode: state.mode, ...data });
  } catch (err) {
    if (seq === recalcSeq) el("statusLine").textContent = err.message;
  } finally {
    if (seq === recalcSeq) el("costSyncBadge").classList.add("hidden");
  }
}

function inferFallbackPreset() {
  const text = (el("constraintsInput")?.value || "").toLowerCase();
  if (state.baseShape === "bottle" || /bottle|flask|tumbler|thermos|mug/.test(text)) return "boxed_merch";
  if (state.baseShape === "tote" || /tote|bag|canvas/.test(text)) return "tote_bag";
  if (state.baseShape === "pin" || /pin|keychain|charm|badge/.test(text)) return "keychain_pin";
  if (state.baseShape === "print") return /sticker/.test(text) ? "sticker_pack" : "print_book";
  if (/sticker/.test(text)) return "sticker_pack";
  if (/print|poster|card/.test(text)) return "print_book";
  return "keychain_pin";
}

async function runAnalyze(preset = null, targetStage = "design") {
  if (state.inFlight) return;
  state.baseDimensionsMm = null;
  if (preset && PRESET_ART_MAP[preset]) {
    const artCfg = PRESET_ART_MAP[preset];
    state.baseShape = artCfg.shape || "auto";
    state.artOffsetX = 0;
    state.artOffsetY = 0;
    state.artLayers = [];
    state.activeLayerId = null;
    if (!artCfg.art) state.artImg = null;
    if (artCfg.base) buildSampleGraphic(artCfg.base, 0);
    if (artCfg.art) buildSampleGraphic(artCfg.art, 1);
    if (el("shapeSelect") && artCfg.shape) {
      el("shapeSelect").value = artCfg.shape;
      rebuildThreeItem();
    }
  } else if (el("shapeSelect")) {
    el("shapeSelect").value = state.baseShape || "auto";
  }
  state.inFlight = true;
  playSfx("tap");
  el("analyzeBtn").disabled = true;
  el("analyzeSpinner").classList.remove("hidden");
  el("analyzeBtnText").textContent = "Generating...";
  el("analyzeProgressWrap").classList.remove("hidden");

  let pct = 15;
  const startedAt = Date.now();
  el("analyzeProgressBar").style.width = `${pct}%`;
  el("analyzePct").textContent = `${pct}%`;
  el("analyzeProgressLabel").textContent = "Reading your idea...";
  const progressTimer = setInterval(() => {
    pct = Math.min(92, pct + (pct < 60 ? 12 : 5));
    el("analyzeProgressBar").style.width = `${pct}%`;
    el("analyzePct").textContent = `${pct}%`;
    if (Date.now() - startedAt > 2400) {
      el("analyzeProgressLabel").textContent = "Still working — Gemini is analyzing artwork & specs...";
    }
  }, 320);

  el("statusLine").textContent = "Generating specification...";
  mascot.update("building", "Merch Oracle is building your spec...");
  try {
    const isDemo = el("demoToggle").checked || Boolean(preset);
    const headers = { "Content-Type": "application/json" };
    if (state.accessCode.trim()) headers["x-demo-access"] = state.accessCode.trim();

    const activeImages = state.images
      .filter(Boolean)
      .map((item) => ({ base64: item.base64, mimeType: item.mimeType }));

    const res = await fetch(`/api/analyze${isDemo ? "?demo=1" : ""}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        preset,
        fallbackPreset: inferFallbackPreset(),
        demo: isDemo,
        images: activeImages,
        imageBase64: activeImages[0]?.base64 || null,
        imageMimeType: activeImages[0]?.mimeType || null,
        imageWidthPx: state.imageWidthPx,
        audioBase64: state.audioBase64,
        audioMimeType: state.audioMimeType,
        constraints: el("constraintsInput").value,
        generateImage: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    el("analyzeProgressBar").style.width = "100%";
    el("analyzePct").textContent = "100%";
    el("analyzeProgressLabel").textContent = "Done!";
    playSfx("chime");

    if (data.generatedImageBase64) {
      const genUrl = `data:${data.generatedImageMimeType || "image/jpeg"};base64,${data.generatedImageBase64}`;
      el("generatedMockupImg").src = genUrl;
      el("generatedMockupBox").classList.remove("hidden");
      if (!state.images[1]) {
        const genImg = new Image();
        genImg.onload = () => {
          state.artImg = genImg;
          drawPackagingCanvas();
        };
        genImg.src = genUrl;
      }
    } else {
      el("generatedMockupBox").classList.add("hidden");
    }

    renderResult(data);
    el("statusLine").textContent = data.notice || "Specification ready.";
    await setStage(targetStage);
  } catch (err) {
    el("statusLine").textContent = err.message;
  } finally {
    clearInterval(progressTimer);
    state.inFlight = false;
    el("analyzeBtn").disabled = false;
    el("analyzeSpinner").classList.add("hidden");
    el("analyzeBtnText").textContent = "Build Design & Spec";
    setTimeout(() => el("analyzeProgressWrap").classList.add("hidden"), 450);
  }
}

let layerIdSeq = 0;

function getActiveLayer() {
  return state.artLayers.find((l) => l.id === state.activeLayerId) || state.artLayers[0] || null;
}

function syncActiveLayerUi() {
  const layer = getActiveLayer();
  const size = layer ? layer.sizePct : Number(state.artSizePct) || 75;
  const rot = layer ? layer.rotDeg : 0;
  if (el("artSizeRange")) el("artSizeRange").value = String(size);
  if (el("artSizeVal")) el("artSizeVal").textContent = `${size}%`;
  if (el("artRotRange")) el("artRotRange").value = String(rot);
  if (el("artRotVal")) el("artRotVal").textContent = `${rot}°`;
  const bar = el("artLayersBar");
  if (!bar) return;
  bar.innerHTML = "";
  if (!state.artLayers.length) {
    bar.innerHTML = '<span class="text-[10px] font-bold text-zinc-500">No artwork layers yet. Upload or pick Demo Art above.</span>';
    return;
  }
  for (const item of state.artLayers) {
    const wrap = document.createElement("div");
    const active = item.id === (layer?.id);
    wrap.className = `inline-flex items-center gap-1 rounded-md border border-zinc-900 px-1.5 py-0.5 text-[10px] font-extrabold ${
      active ? "bg-[#ffe373]" : "bg-white"
    }`;
    const selBtn = document.createElement("button");
    selBtn.type = "button";
    selBtn.textContent = item.label.replace(/^sample-|\.(png|svg|jpe?g)$/gi, "").slice(0, 14);
    selBtn.addEventListener("click", () => {
      playSfx("tap");
      state.activeLayerId = item.id;
      syncActiveLayerUi();
    });
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.setAttribute("aria-label", `Delete ${item.label}`);
    delBtn.textContent = "x";
    delBtn.className = "ml-0.5 rounded px-1 font-black text-zinc-700 hover:bg-zinc-900 hover:text-white";
    delBtn.addEventListener("click", () => {
      playSfx("tap");
      state.artLayers = state.artLayers.filter((l) => l.id !== item.id);
      if (state.activeLayerId === item.id) {
        state.activeLayerId = state.artLayers[state.artLayers.length - 1]?.id || null;
      }
      if (!state.artLayers.length) {
        state.artImg = null;
        if (!state.images[0]) el("clearArtBtn").classList.add("hidden");
      }
      syncActiveLayerUi();
      drawPackagingCanvas();
    });
    wrap.append(selBtn, delBtn);
    bar.appendChild(wrap);
  }
}

function applyArtworkSlot(slotIdx, img, label) {
  const rawW = img.width || img.naturalWidth || 480;
  const rawH = img.height || img.naturalHeight || 480;
  if (slotIdx === 0) state.imageWidthPx = rawW;
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(rawW * scale));
  c.height = Math.max(1, Math.round(rawH * scale));
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const mimeType = slotIdx === 1 ? "image/png" : "image/jpeg";
  const dataUrl = slotIdx === 1 ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
  state.images[slotIdx] = {
    base64: dataUrl.split(",")[1],
    mimeType,
    label,
    dims: `${rawW}x${rawH}px -> ${c.width}x${c.height}px`,
  };
  if (slotIdx === 1) {
    state.artImg = img;
    const layer = {
      id: ++layerIdSeq,
      label,
      img,
      x: 0,
      y: 0,
      sizePct: Number(state.artSizePct) || 75,
      rotDeg: 0,
    };
    if (state.artLayers.length >= 6) state.artLayers.shift();
    state.artLayers.push(layer);
    state.activeLayerId = layer.id;
  } else if (!state.artImg && state.artLayers.length === 0) {
    state.artImg = img;
  }
  el(slotIdx === 0 ? "artPreview" : "artPreview2").src = dataUrl;
  el(slotIdx === 0 ? "previewBox" : "previewBox2").classList.remove("hidden");
  el("clearArtBtn").classList.remove("hidden");
  el("artMetaLine").textContent = state.images
    .filter(Boolean)
    .map((item, i) => `${i === 0 ? "Base" : "Overlay"}: ${item.label}`)
    .join("  +  ");
  playSfx("pop");
  syncActiveLayerUi();
  drawPackagingCanvas();
}

function bindImageInput(inputId, slotIdx) {
  const input = el(inputId);
  if (!input) return;
  input.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!img.width || !img.height) {
        img.width = 480;
        img.height = 480;
      }
      applyArtworkSlot(slotIdx, img, file.name);
      e.target.value = "";
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      el("statusLine").textContent = "Could not load selected image.";
      e.target.value = "";
    };
    img.src = objectUrl;
  });
}

bindImageInput("cameraInput", 0);
bindImageInput("fileInput", 0);
bindImageInput("fileInput2", 1);
bindImageInput("studioUploadArtInput", 1);

function buildSampleGraphic(kind, slotIdx) {
  const reqSeq = slotIdx === 1 ? ++artLoadSeq : artLoadSeq;
  const img = new Image();
  img.onload = () => {
    if (slotIdx === 1 && reqSeq !== artLoadSeq) return;
    applyArtworkSlot(slotIdx, img, `sample-${kind}.png`);
  };
  img.src = drawSampleCanvas(kind);
}

const BASE_SHAPE_MAP = {
  bottle: "bottle",
  pin_blank: "pin",
  tote: "tote",
  card: "print",
};

for (const btn of document.querySelectorAll(".sampleBaseBtn")) {
  btn.addEventListener("click", () => {
    const kind = btn.dataset.sampleBase;
    state.baseShape = BASE_SHAPE_MAP[kind] || "auto";
    if (el("shapeSelect")) {
      el("shapeSelect").value = state.baseShape;
      rebuildThreeItem();
    }
    for (const b of document.querySelectorAll(".sampleBaseBtn")) {
      const active = b === btn;
      b.classList.toggle("bg-[#ffe373]", active);
      b.classList.toggle("bg-white", !active);
    }
    buildSampleGraphic(kind, 0);
  });
}
for (const btn of document.querySelectorAll(".sampleOverlayBtn")) {
  btn.addEventListener("click", () => buildSampleGraphic(btn.dataset.sampleArt, 1));
}

el("clearArtBtn").addEventListener("click", () => {
  state.images = [null, null];
  state.imageWidthPx = null;
  state.artImg = null;
  state.artLayers = [];
  state.activeLayerId = null;
  state.baseShape = "auto";
  for (const b of document.querySelectorAll(".sampleBaseBtn")) {
    b.classList.remove("bg-[#ffe373]");
    b.classList.add("bg-white");
  }
  state.artOffsetX = 0;
  state.artOffsetY = 0;
  syncActiveLayerUi();
  el("cameraInput").value = "";
  el("fileInput").value = "";
  el("fileInput2").value = "";
  if (el("studioUploadArtInput")) el("studioUploadArtInput").value = "";
  el("artMetaLine").textContent = "";
  el("previewBox").classList.add("hidden");
  el("previewBox2").classList.add("hidden");
  el("generatedMockupBox").classList.add("hidden");
  el("clearArtBtn").classList.add("hidden");
  drawPackagingCanvas();
});

let recorder = null;
let speechRec = null;
let chunks = [];

function pickAudioMime() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

el("micBtn").addEventListener("click", async () => {
  if (recorder && recorder.state === "recording") {
    recorder.stop();
    if (speechRec) {
      try { speechRec.stop(); } catch {}
    }
    el("micBtn").textContent = "Record Voice";
    return;
  }

  const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechCtor) {
    try {
      const baseText = el("constraintsInput").value.trim();
      speechRec = new SpeechCtor();
      speechRec.continuous = true;
      speechRec.interimResults = true;
      speechRec.lang = "en-US";
      speechRec.onresult = (ev) => {
        let transcript = "";
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0].transcript;
        }
        el("constraintsInput").value = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
      };
      speechRec.onerror = () => {};
      speechRec.start();
    } catch {
      speechRec = null;
    }
  }

  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    if (speechRec) {
      el("micStatus").textContent = "Dictating live text...";
      return;
    }
    el("micStatus").textContent = "Voice recording unavailable in this browser.";
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = pickAudioMime();
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const rawType = mime || recorder.mimeType || "audio/webm";
      const cleanType = rawType.split(";")[0].replace(/^video\//, "audio/");
      const blob = new Blob(chunks, { type: cleanType });
      stream.getTracks().forEach((t) => t.stop());
      if (blob.size === 0) {
        el("micStatus").textContent = "No audio captured — speak for at least 1 second.";
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        state.audioBase64 = String(reader.result).split(",")[1];
        state.audioMimeType = cleanType;
        const demoHint = el("demoToggle").checked ? " (uncheck Demo Mode for live AI)" : "";
        el("micStatus").textContent = `Audio ready (${Math.round(blob.size / 1024)} KB)${demoHint}`;
      };
      reader.readAsDataURL(blob);
    };
    recorder.start(250);
    el("micBtn").textContent = "Stop Recording";
    el("micStatus").textContent = speechRec ? "Listening & dictating..." : "Listening...";
    mascot.update("listening", "Merch Oracle is listening...");
  } catch {
    if (speechRec) {
      try { speechRec.stop(); } catch {}
    }
    el("micStatus").textContent = "Microphone access denied or unavailable.";
  }
});

for (const btn of document.querySelectorAll(".presetBtn")) {
  btn.addEventListener("click", () => {
    const preset = btn.dataset.preset;
    const artCfg = PRESET_ART_MAP[preset];
    if (artCfg) {
      if (artCfg.base) buildSampleGraphic(artCfg.base, 0);
      if (artCfg.art) buildSampleGraphic(artCfg.art, 1);
      if (el("shapeSelect") && artCfg.shape) {
        el("shapeSelect").value = artCfg.shape;
        rebuildThreeItem();
      }
    }
    runAnalyze(preset, "design");
  });
}

function toggleTwistText(twist, active) {
  const input = el("constraintsInput");
  const parts = input.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => s.toLowerCase() !== twist.toLowerCase());
  if (active) parts.push(twist);
  input.value = parts.join(", ");
}

for (const btn of document.querySelectorAll(".twistBtn")) {
  btn.addEventListener("click", () => {
    playSfx("tap");
    const next = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(next));
    btn.classList.toggle("bg-[#ffe373]", next);
    btn.classList.toggle("bg-white", !next);
    toggleTwistText(btn.dataset.twist, next);
  });
}

el("surpriseTwistBtn")?.addEventListener("click", () => {
  playSfx("pop");
  const btns = [...document.querySelectorAll(".twistBtn")];
  const inactive = btns.filter((b) => b.getAttribute("aria-pressed") !== "true");
  const pool = inactive.length ? inactive : btns;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick) {
    pick.setAttribute("aria-pressed", "true");
    pick.classList.add("bg-[#ffe373]");
    pick.classList.remove("bg-white");
    toggleTwistText(pick.dataset.twist, true);
  }
});
for (const tab of document.querySelectorAll(".stageTab, .stageJump")) {
  tab.addEventListener("click", () => {
    playSfx("tap");
    setStage(tab.dataset.stage);
  });
}
for (const id of ["qtySelect", "regionSelect", "finishSelect", "colorPicker", "langSelect"]) {
  el(id).addEventListener("change", recalcCost);
}
for (const btn of document.querySelectorAll(".guidedSizeBtn")) {
  btn.addEventListener("click", () => {
    if (!state.spec?.dimensionsMm) return;
    playSfx("tap");
    const mult = Number(btn.dataset.sizeMult) || 1;
    if (!state.baseDimensionsMm) state.baseDimensionsMm = { ...state.spec.dimensionsMm };
    const b = state.baseDimensionsMm;
    state.spec.dimensionsMm = {
      w: Math.max(1, Math.round(b.w * mult)),
      h: Math.max(1, Math.round(b.h * mult)),
      d: Math.max(1, Math.round(b.d * mult)),
    };
    for (const other of document.querySelectorAll(".guidedSizeBtn")) {
      const active = other === btn;
      other.classList.toggle("bg-[#ffe373]", active);
      other.classList.toggle("bg-white", !active);
    }
    if (el("dimWInput")) el("dimWInput").value = String(state.spec.dimensionsMm.w);
    if (el("dimHInput")) el("dimHInput").value = String(state.spec.dimensionsMm.h);
    if (el("dimDInput")) el("dimDInput").value = String(state.spec.dimensionsMm.d);
    rebuildThreeItem();
    drawPackagingCanvas();
    recalcCost();
  });
}

let dimTimer = null;
for (const [id, key] of [["dimWInput", "w"], ["dimHInput", "h"], ["dimDInput", "d"]]) {
  el(id)?.addEventListener("input", () => {
    if (!state.spec?.dimensionsMm) return;
    const val = Number(el(id).value);
    if (!Number.isFinite(val) || val <= 0) return;
    state.spec.dimensionsMm[key] = Math.min(2000, Math.max(1, Math.round(val)));
    clearTimeout(dimTimer);
    dimTimer = setTimeout(() => {
      rebuildThreeItem();
      drawPackagingCanvas();
      recalcCost();
    }, 180);
  });
  el(id)?.addEventListener("change", () => {
    if (!state.spec?.dimensionsMm) return;
    const raw = Number(el(id).value);
    const clamped = Number.isFinite(raw) && raw > 0 ? Math.min(2000, Math.max(1, Math.round(raw))) : state.spec.dimensionsMm[key] || 50;
    el(id).value = String(clamped);
    state.spec.dimensionsMm[key] = clamped;
    rebuildThreeItem();
    drawPackagingCanvas();
    recalcCost();
  });
}
el("shapeSelect").addEventListener("change", () => {
  playSfx("tap");
  rebuildThreeItem();
  drawPackagingCanvas();
});
el("artScaleSelect").addEventListener("change", () => {
  playSfx("tap");
  const map = { compact: 50, standard: 75, large: 100 };
  const pct = map[el("artScaleSelect").value] || 75;
  state.artSizePct = pct;
  const layer = getActiveLayer();
  if (layer) layer.sizePct = pct;
  if (el("artSizeRange")) el("artSizeRange").value = String(pct);
  if (el("artSizeVal")) el("artSizeVal").textContent = `${pct}%`;
  drawPackagingCanvas();
});
el("artSizeRange")?.addEventListener("input", () => {
  const pct = Number(el("artSizeRange").value) || 75;
  state.artSizePct = pct;
  const layer = getActiveLayer();
  if (layer) layer.sizePct = pct;
  if (el("artSizeVal")) el("artSizeVal").textContent = `${pct}%`;
  drawPackagingCanvas();
});
el("artRotRange")?.addEventListener("input", () => {
  const deg = Number(el("artRotRange").value) || 0;
  const layer = getActiveLayer();
  if (layer) layer.rotDeg = deg;
  if (el("artRotVal")) el("artRotVal").textContent = `${deg}°`;
  drawPackagingCanvas();
});
for (const btn of document.querySelectorAll(".artPosBtn")) {
  btn.addEventListener("click", () => {
    playSfx("tap");
    const pos = btn.dataset.pos;
    const layer = getActiveLayer();
    const x = pos === "left" ? -70 : pos === "right" ? 70 : 0;
    const y = pos === "top" ? -70 : pos === "bottom" ? 70 : 0;
    if (layer) {
      layer.x = x;
      layer.y = y;
    } else {
      state.artOffsetX = x;
      state.artOffsetY = y;
    }
    drawPackagingCanvas();
  });
}
el("dpiSelect")?.addEventListener("change", () => {
  playSfx("tap");
  updateDpiBadge();
});
el("centerArtBtn")?.addEventListener("click", () => {
  playSfx("tap");
  const layer = getActiveLayer();
  if (layer) {
    layer.x = 0;
    layer.y = 0;
    layer.rotDeg = 0;
  } else {
    state.artOffsetX = 0;
    state.artOffsetY = 0;
  }
  syncActiveLayerUi();
  drawPackagingCanvas();
});
(() => {
  const pack = el("packCanvas");
  if (!pack) return;
  let dragging2d = false;
  let startX = 0;
  let startY = 0;
  pack.addEventListener("pointerdown", (e) => {
    dragging2d = true;
    startX = e.clientX;
    startY = e.clientY;
    try { pack.setPointerCapture(e.pointerId); } catch {}
  });
  const end2d = (e) => {
    dragging2d = false;
    try { pack.releasePointerCapture(e.pointerId); } catch {}
  };
  pack.addEventListener("pointerup", end2d);
  pack.addEventListener("pointercancel", end2d);
  pack.addEventListener("pointermove", (e) => {
    if (!dragging2d) return;
    const rect = pack.getBoundingClientRect();
    const scaleX = pack.width / (rect.width || pack.width);
    const scaleY = pack.height / (rect.height || pack.height);
    const dx = (e.clientX - startX) * scaleX;
    const dy = (e.clientY - startY) * scaleY;
    const layer = getActiveLayer();
    const limit = pack.width / 2;
    if (layer) {
      layer.x = Math.max(-limit, Math.min(limit, (layer.x || 0) + dx));
      layer.y = Math.max(-limit, Math.min(limit, (layer.y || 0) + dy));
    } else {
      state.artOffsetX = Math.max(-limit, Math.min(limit, (state.artOffsetX || 0) + dx));
      state.artOffsetY = Math.max(-limit, Math.min(limit, (state.artOffsetY || 0) + dy));
    }
    startX = e.clientX;
    startY = e.clientY;
    drawPackagingCanvas();
  });
})();
el("autoRotateBtn")?.addEventListener("click", () => {
  const next = !studio3d.isAutoRotate();
  studio3d.setAutoRotate(next);
  playSfx("tap");
  el("autoRotateBtn").textContent = `Auto-Rotate: ${next ? "On" : "Off"}`;
  el("autoRotateBtn").classList.toggle("bg-[#ffe373]", next);
  el("autoRotateBtn").classList.toggle("bg-white", !next);
});
el("zoomInBtn")?.addEventListener("click", () => {
  playSfx("tap");
  studio3d.zoomBy(-0.45);
});
el("zoomOutBtn")?.addEventListener("click", () => {
  playSfx("tap");
  studio3d.zoomBy(0.45);
});
el("resetViewBtn")?.addEventListener("click", () => {
  playSfx("tap");
  studio3d.resetView();
});
el("analyzeBtn").addEventListener("click", () => runAnalyze(null, "design"));

el("copyRfqBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(el("rfqBox").textContent);
    playSfx("chime");
    mascot.update("celebrate", "RFQ copied for your factory!");
    el("copyRfqBtn").textContent = "Copied";
    setTimeout(() => {
      el("copyRfqBtn").textContent = "Copy RFQ";
    }, 1500);
  } catch {
    el("copyRfqBtn").textContent = "Copy Failed";
    setTimeout(() => {
      el("copyRfqBtn").textContent = "Copy RFQ";
    }, 1500);
  }
});

el("downloadSvgBtn").addEventListener("click", () => {
  const shape = inferShapeFromSpec(state.spec, el("shapeSelect")?.value);
  const svg = buildDielineSvg(shape, state.spec, state.creatorName);
  const blobUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = `oracle-${shape}-dieline.svg`;
  a.click();
  playSfx("pop");
  mascot.update("celebrate", `Exported ${shape} SVG dieline!`);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
});

if (el("settingsSfxBtn")) {
  el("settingsSfxBtn").textContent = `SFX: ${isSfxEnabled() ? "On" : "Off"}`;
  el("settingsSfxBtn").addEventListener("click", () => {
    const next = !isSfxEnabled();
    setSfxEnabled(next);
    el("settingsSfxBtn").textContent = `SFX: ${next ? "On" : "Off"}`;
    if (el("sfxToggleBtn")) el("sfxToggleBtn").textContent = `Sound: ${next ? "On" : "Off"}`;
    if (next) playSfx("pop");
  });
}

const PINPUFF_TIPS = [
  "Drag the 3D preview to inspect shape and finish.",
  "Snap any item + add a 2nd graphic overlay!",
  "Switch to Technical Builder in Setup for mm specs.",
  "Compare 100 to 1000 MOQ tiers in Factory & RFQ.",
];
let tipIndex = 0;

function triggerMascotJump() {
  playSfx("pop");
  tipIndex = (tipIndex + 1) % PINPUFF_TIPS.length;
  mascot.jump(PINPUFF_TIPS[tipIndex]);
}

el("mascotOnboardSlot")?.addEventListener("click", triggerMascotJump);
el("mascotOnboardSlot")?.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" || ev.key === " ") {
    ev.preventDefault();
    triggerMascotJump();
  }
});

for (const btn of document.querySelectorAll(".profileBtn")) {
  btn.addEventListener("click", () => {
    state.builderMode = btn.dataset.profile;
    localStorage.setItem(STORAGE_KEYS.builderMode, state.builderMode);
    syncCreatorUi();
  });
}

async function applyStarter(goal, preset) {
  const g = String(goal || "").toLowerCase();
  const cfg = /bottle/i.test(g)
    ? { preset: "boxed_merch", constraints: "500 insulated water bottles with custom wrap, powder coat, SEA" }
    : /pin|keychain/i.test(g)
      ? { preset: "keychain_pin", constraints: "300 indie enamel pins with backing card, matte, SG/MY" }
      : /print|poster/i.test(g)
        ? { preset: "print_book", constraints: "200 thick 300gsm A5 art prints, gloss, SG/MY" }
        : /tote|apparel/i.test(g)
          ? { preset: "tote_bag", constraints: "250 heavyweight canvas tote bags, matte, SEA" }
          : /sticker/i.test(g)
            ? { preset: "sticker_pack", constraints: "500 waterproof die-cut vinyl sticker packs, gloss" }
            : { preset: preset || "boxed_merch", constraints: "300 custom creator water bottles with Merch Oracle art" };

  el("constraintsInput").value = cfg.constraints;
  await runAnalyze(cfg.preset, "design");
}

const onboarding = createOnboarding({
  el,
  storageKeys: STORAGE_KEYS,
  state,
  syncCreatorUi,
  setStage,
  applyStarter,
});

el("openSetupBtn").addEventListener("click", () => {
  playSfx("tap");
  el("settingsBar").classList.toggle("hidden");
  syncCreatorUi();
});
el("closeSettingsBarBtn").addEventListener("click", () => {
  el("settingsBar").classList.add("hidden");
});
el("settingsModeBtn").addEventListener("click", () => {
  playSfx("tap");
  state.builderMode = state.builderMode === "pro" ? "guided" : "pro";
  localStorage.setItem(STORAGE_KEYS.builderMode, state.builderMode);
  syncCreatorUi();
});
el("settingsDemoBtn").addEventListener("click", () => {
  el("demoToggle").click();
  syncCreatorUi();
});
el("demoToggle").addEventListener("change", syncCreatorUi);
el("settingsRestartOnboardBtn").addEventListener("click", () => {
  el("settingsBar").classList.add("hidden");
  onboarding.restart();
});
el("settingsResetAppBtn").addEventListener("click", () => {
  playSfx("tap");
  el("clearArtBtn").click();
  el("constraintsInput").value = "";
  el("statusLine").textContent = "";
  el("settingsBar").classList.add("hidden");
  setStage("idea");
  mascot.jump("Workspace reset. Ready for a fresh idea!");
});

window.addEventListener("resize", detectDeviceLayout);
window.addEventListener("orientationchange", detectDeviceLayout);
detectDeviceLayout();
syncCreatorUi();
setStage("idea");
if (!state.onboarded) onboarding.open();
