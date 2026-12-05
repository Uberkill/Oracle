import * as THREE from "three";
import { createMascotController } from "/js/mascot.js?v=3";
import { createOnboarding } from "/js/onboarding.js?v=7";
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
const mascot = createMascotController(el);
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("demo") === "1") el("demoToggle").checked = true;

let threeCtx = null;
let autoRotate = true;
let artLoadSeq = 0;
const finishPatternCache = {};
const MIN_CAM_DIST = 2.0;
const MAX_CAM_DIST = 7.0;
const DEFAULT_CAM_POS = [2.4, 1.9, 3.1];

const PRESET_ART_MAP = {
  keychain_pin: { base: "pin_blank", art: "cat", shape: "pin" },
  fox_pin: { base: "pin_blank", art: "fox", shape: "pin" },
  sticker_pack: { base: "card", art: "froggy", shape: "print" },
  print_book: { base: "card", art: "mountain", shape: "print" },
  boxed_merch: { base: "bottle", art: "pinpuff", shape: "bottle" },
  tote_bag: { base: "tote", art: "monogram", shape: "tote" },
};

function getFinishPattern(ctx, kind) {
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

function isLightHex(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

function resizeThree() {
  if (!threeCtx) return;
  const { mount, camera, renderer } = threeCtx;
  const width = mount.clientWidth || 320;
  const height = mount.clientHeight || 260;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function inferShapeFromSpec(spec) {
  const override = el("shapeSelect")?.value || "auto";
  if (override !== "auto") return override;
  const label = `${spec?.detectedObject || ""} ${spec?.productName || ""}`.toLowerCase();
  if (/bottle|flask|tumbler|thermos|mug|cup/.test(label)) return "bottle";
  if (/tote|bag|canvas/.test(label)) return "tote";
  if (spec?.category === "keychain_pin" || /pin|keychain|badge|coin|charm/.test(label)) return "pin";
  if (spec?.category === "print_book" || /print|poster|book|card|sticker/.test(label)) return "print";
  return "box";
}

function buildThreeItemGroup(shape, spec, boxTexture) {
  const finish = spec?.finish || el("finishSelect")?.value || "matte";
  const roughness = finish === "gloss" ? 0.14 : finish === "kraft" ? 0.94 : finish === "powder_coat" ? 0.82 : 0.65;
  const metalness = finish === "gloss" ? 0.18 : finish === "powder_coat" ? 0.14 : 0.03;
  const clearcoat = finish === "gloss" ? 0.95 : finish === "matte" ? 0.12 : 0.0;
  const clearcoatRoughness = finish === "gloss" ? 0.08 : 0.72;
  const wrapMat = new THREE.MeshPhysicalMaterial({
    map: boxTexture,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
  });
  const group = new THREE.Group();

  if (shape === "bottle") {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.65, 48), wrapMat);
    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.56, 0.24, 48),
      new THREE.MeshPhysicalMaterial({
        color: spec?.boxColorHex || "#1E4D3B",
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness,
      })
    );
    shoulder.position.y = 0.945;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.7 })
    );
    collar.position.y = 1.1;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })
    );
    cap.position.y = 1.24;
    group.add(body, shoulder, collar, cap);
    group.position.y = -0.25;
    return group;
  }

  if (shape === "pin") {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 48), wrapMat);
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.045, 16, 48),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.8 })
    );
    group.add(disc, rim);
    return group;
  }

  if (shape === "print") {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.8, 0.08), wrapMat);
    group.add(slab);
    return group;
  }

  if (shape === "tote") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 0.36), wrapMat);
    const strapMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 });
    const leftStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 12, 32, Math.PI), strapMat);
    leftStrap.position.set(0, 0.75, 0.12);
    const rightStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 12, 32, Math.PI), strapMat);
    rightStrap.position.set(0, 0.75, -0.12);
    group.add(body, leftStrap, rightStrap);
    group.position.y = -0.15;
    return group;
  }

  const d = spec?.dimensionsMm || { w: 100, h: 120, d: 80 };
  const maxDim = Math.max(d.w, d.h, d.d, 1);
  const w = Math.max(0.45, (d.w / maxDim) * 1.65);
  const h = Math.max(0.45, (d.h / maxDim) * 1.65);
  const depth = Math.max(0.35, (d.d / maxDim) * 1.65);
  group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), wrapMat));
  return group;
}

function rebuildThreeItem() {
  if (!threeCtx) return;
  const shape = inferShapeFromSpec(state.spec);
  if (threeCtx.itemGroup) threeCtx.scene.remove(threeCtx.itemGroup);
  threeCtx.itemGroup = buildThreeItemGroup(shape, state.spec, threeCtx.boxTexture);
  threeCtx.scene.add(threeCtx.itemGroup);
}

function ensureThree() {
  if (threeCtx) {
    resizeThree();
    rebuildThreeItem();
    return;
  }
  const mount = el("threeMount");
  const width = mount.clientWidth || 320;
  const height = mount.clientHeight || 260;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef2ff);
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(2.4, 1.9, 3.1);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  mount.innerHTML = "";
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const dir = new THREE.DirectionalLight(0xffffff, 0.85);
  dir.position.set(3, 5, 4);
  scene.add(dir);

  const boxTexture = new THREE.CanvasTexture(el("packCanvas"));
  const itemGroup = buildThreeItemGroup(inferShapeFromSpec(state.spec), state.spec, boxTexture);
  scene.add(itemGroup);

  const activePointers = new Map();
  let prevPinchDist = null;
  let lastX = 0;
  let lastY = 0;

  function renderFrame() {
    renderer.render(scene, camera);
  }

  function clampZoom(delta) {
    const len = camera.position.length();
    const next = Math.min(MAX_CAM_DIST, Math.max(MIN_CAM_DIST, len + delta));
    camera.position.setLength(next);
    camera.lookAt(0, 0, 0);
    renderFrame();
  }

  function resetCameraView() {
    camera.position.set(...DEFAULT_CAM_POS);
    camera.lookAt(0, 0, 0);
    if (threeCtx?.itemGroup) threeCtx.itemGroup.rotation.set(0, 0, 0);
    renderFrame();
  }

  const dom = renderer.domElement;
  dom.addEventListener("pointerdown", (e) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { dom.setPointerCapture(e.pointerId); } catch {}
    if (activePointers.size === 1) {
      lastX = e.clientX;
      lastY = e.clientY;
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  function releasePointer(e) {
    activePointers.delete(e.pointerId);
    try { dom.releasePointerCapture(e.pointerId); } catch {}
    if (activePointers.size < 2) prevPinchDist = null;
    if (activePointers.size === 1) {
      const [only] = activePointers.values();
      lastX = only.x;
      lastY = only.y;
    }
  }
  dom.addEventListener("pointerup", releasePointer);
  dom.addEventListener("pointercancel", releasePointer);

  dom.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId) || !threeCtx?.itemGroup) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevPinchDist !== null) clampZoom((prevPinchDist - dist) * 0.015);
      prevPinchDist = dist;
      return;
    }
    if (activePointers.size === 1) {
      threeCtx.itemGroup.rotation.y += (e.clientX - lastX) * 0.012;
      threeCtx.itemGroup.rotation.x += (e.clientY - lastY) * 0.012;
      lastX = e.clientX;
      lastY = e.clientY;
      renderFrame();
    }
  });

  dom.addEventListener("wheel", (e) => {
    e.preventDefault();
    clampZoom(e.deltaY * 0.003);
  }, { passive: false });

  threeCtx = { mount, scene, camera, renderer, itemGroup, boxTexture, clampZoom, resetCameraView, renderFrame };
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => resizeThree()).observe(mount);
  }
  window.addEventListener("resize", resizeThree);

  function animate() {
    requestAnimationFrame(animate);
    if (autoRotate && activePointers.size === 0 && state.stage === "design" && threeCtx?.itemGroup) {
      threeCtx.itemGroup.rotation.y += 0.004;
    }
    renderFrame();
  }
  animate();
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

  const pct = Number(state.artSizePct) || 75;
  const targetBox = Math.round(240 * (pct / 100));
  const isBottle = inferShapeFromSpec(state.spec) === "bottle";
  const maxW = isBottle ? Math.min(targetBox, canvas.width * 0.46) : targetBox;

  if (state.artImg) {
    const imgW = state.artImg.width || state.artImg.naturalWidth || 480;
    const imgH = state.artImg.height || state.artImg.naturalHeight || 480;
    const scale = Math.min(maxW / imgW, targetBox / imgH);
    const w = imgW * scale;
    const h = imgH * scale;
    const drawX = (canvas.width - w) / 2 + (state.artOffsetX || 0);
    const drawY = (canvas.height - h) / 2 + (state.artOffsetY || 0);
    ctx.drawImage(state.artImg, drawX, drawY, w, h);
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
    const finishNames = {
      matte: "Matte Lamination",
      gloss: "High-Gloss UV",
      kraft: "Natural Kraft",
      powder_coat: "Matte Powder Coat",
    };
    finishPill.textContent = finishNames[finish] || "Matte Lamination";
  }

  if (threeCtx?.boxTexture) {
    threeCtx.boxTexture.needsUpdate = true;
    threeCtx.renderFrame?.();
  }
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
  if (threeCtx) {
    threeCtx.camera.position.set(isMobile ? 2.8 : 2.4, isMobile ? 2.1 : 1.9, isMobile ? 3.5 : 3.1);
    resizeThree();
  }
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

  el("modeBadge").textContent = state.mode === "live" ? "Live Gemini" : "Demo Fixture";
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
  updateDpiBadge();
  syncCreatorUi();
  mascot.update("design", `Styled ${data.spec.productName}`, data.spec.boxColorHex);
  drawPackagingCanvas();
  rebuildThreeItem();
}

async function setStage(nextStage) {
  if (!["idea", "design", "factory"].includes(nextStage)) return;
  if (nextStage !== "idea" && !state.spec && !state.inFlight) {
    await runAnalyze("keychain_pin", nextStage);
    return;
  }

  state.stage = nextStage;
  for (const name of ["idea", "design", "factory"]) {
    el(`stage-${name}`).classList.toggle("hidden", name !== nextStage);
  }
  for (const tab of document.querySelectorAll(".stageTab")) {
    const active = tab.dataset.stage === nextStage;
    tab.classList.toggle("step-pill-active", active);
    tab.classList.toggle("bg-white", !active);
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

async function runAnalyze(preset = null, targetStage = "design") {
  if (state.inFlight) return;
  if (preset && PRESET_ART_MAP[preset]) {
    const artCfg = PRESET_ART_MAP[preset];
    state.artOffsetX = 0;
    state.artOffsetY = 0;
    if (!artCfg.art) state.artImg = null;
    if (artCfg.base) buildSampleGraphic(artCfg.base, 0);
    if (artCfg.art) buildSampleGraphic(artCfg.art, 1);
    if (el("shapeSelect") && artCfg.shape) {
      el("shapeSelect").value = artCfg.shape;
      rebuildThreeItem();
    }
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
  mascot.update("building", "Pinpuff is building your spec...");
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
      const genImg = new Image();
      genImg.onload = () => {
        state.artImg = genImg;
        drawPackagingCanvas();
      };
      genImg.src = genUrl;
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
  if (slotIdx === 1 || !state.artImg) state.artImg = img;
  el(slotIdx === 0 ? "artPreview" : "artPreview2").src = dataUrl;
  el(slotIdx === 0 ? "previewBox" : "previewBox2").classList.remove("hidden");
  el("clearArtBtn").classList.remove("hidden");
  el("artMetaLine").textContent = state.images
    .filter(Boolean)
    .map((item, i) => `${i === 0 ? "Base" : "Overlay"}: ${item.label}`)
    .join("  +  ");
  playSfx("pop");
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

  const img = new Image();
  img.onload = () => {
    if (slotIdx === 1 && reqSeq !== artLoadSeq) return;
    applyArtworkSlot(slotIdx, img, `sample-${kind}.png`);
  };
  img.src = c.toDataURL("image/png");
}

for (const btn of document.querySelectorAll(".sampleBaseBtn")) {
  btn.addEventListener("click", () => buildSampleGraphic(btn.dataset.sampleBase, 0));
}
for (const btn of document.querySelectorAll(".sampleOverlayBtn")) {
  btn.addEventListener("click", () => buildSampleGraphic(btn.dataset.sampleArt, 1));
}

el("clearArtBtn").addEventListener("click", () => {
  state.images = [null, null];
  state.imageWidthPx = null;
  state.artImg = null;
  state.artOffsetX = 0;
  state.artOffsetY = 0;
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
    mascot.update("listening", "Pinpuff is listening...");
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
    recalcCost();
  });
}
el("shapeSelect").addEventListener("change", () => {
  playSfx("tap");
  rebuildThreeItem();
});
el("artScaleSelect").addEventListener("change", () => {
  playSfx("tap");
  const map = { compact: 50, standard: 75, large: 100 };
  const pct = map[el("artScaleSelect").value] || 75;
  state.artSizePct = pct;
  if (el("artSizeRange")) el("artSizeRange").value = String(pct);
  if (el("artSizeVal")) el("artSizeVal").textContent = `${pct}%`;
  drawPackagingCanvas();
});
el("artSizeRange")?.addEventListener("input", () => {
  const pct = Number(el("artSizeRange").value) || 75;
  state.artSizePct = pct;
  if (el("artSizeVal")) el("artSizeVal").textContent = `${pct}%`;
  drawPackagingCanvas();
});
el("dpiSelect")?.addEventListener("change", () => {
  playSfx("tap");
  updateDpiBadge();
});
el("centerArtBtn")?.addEventListener("click", () => {
  playSfx("tap");
  state.artOffsetX = 0;
  state.artOffsetY = 0;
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
    state.artOffsetX = Math.max(-120, Math.min(120, (state.artOffsetX || 0) + (e.clientX - startX) * scaleX));
    state.artOffsetY = Math.max(-120, Math.min(120, (state.artOffsetY || 0) + (e.clientY - startY) * scaleY));
    startX = e.clientX;
    startY = e.clientY;
    drawPackagingCanvas();
  });
})();
el("autoRotateBtn")?.addEventListener("click", () => {
  autoRotate = !autoRotate;
  playSfx("tap");
  el("autoRotateBtn").textContent = `Auto-Rotate: ${autoRotate ? "On" : "Off"}`;
  el("autoRotateBtn").classList.toggle("bg-[#ffe373]", autoRotate);
  el("autoRotateBtn").classList.toggle("bg-white", !autoRotate);
});
el("zoomInBtn")?.addEventListener("click", () => {
  playSfx("tap");
  threeCtx?.clampZoom(-0.45);
});
el("zoomOutBtn")?.addEventListener("click", () => {
  playSfx("tap");
  threeCtx?.clampZoom(0.45);
});
el("resetViewBtn")?.addEventListener("click", () => {
  playSfx("tap");
  threeCtx?.resetCameraView();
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

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildDielineSvg(shape, spec, creatorName) {
  const d = spec?.dimensionsMm || { w: 60, h: 60, d: 20 };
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

el("downloadSvgBtn").addEventListener("click", () => {
  const shape = inferShapeFromSpec(state.spec);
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

el("headerSfxBtn").textContent = `SFX: ${isSfxEnabled() ? "On" : "Off"}`;
el("headerSfxBtn").addEventListener("click", () => {
  const next = !isSfxEnabled();
  setSfxEnabled(next);
  el("headerSfxBtn").textContent = `SFX: ${next ? "On" : "Off"}`;
  if (el("sfxToggleBtn")) el("sfxToggleBtn").textContent = `Sound: ${next ? "On" : "Off"}`;
  if (next) playSfx("pop");
});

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

el("mascotStageSlot").addEventListener("click", triggerMascotJump);
el("mascotStageSlot").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" || ev.key === " ") {
    ev.preventDefault();
    triggerMascotJump();
  }
});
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
            : { preset: preset || "boxed_merch", constraints: "300 custom creator water bottles with Pinpuff art" };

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
