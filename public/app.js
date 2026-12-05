import * as THREE from "three";

const state = {
  spec: null,
  cost: null,
  imageBase64: null,
  imageMimeType: null,
  imageWidthPx: null,
  audioBase64: null,
  audioMimeType: null,
  artImg: null,
  inFlight: false,
};

const el = (id) => document.getElementById(id);
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("demo") === "1") el("demoToggle").checked = true;

let boxMesh = null;
let boxTexture = null;

function initThree() {
  const mount = el("threeMount");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf5f5f4);
  const camera = new THREE.PerspectiveCamera(40, mount.clientWidth / mount.clientHeight, 0.1, 100);
  camera.position.set(2.4, 1.9, 3.1);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(mount.clientWidth, mount.clientHeight);
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(3, 5, 4);
  scene.add(dir);

  boxTexture = new THREE.CanvasTexture(el("packCanvas"));
  boxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    new THREE.MeshStandardMaterial({ map: boxTexture, roughness: 0.55 })
  );
  scene.add(boxMesh);

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  renderer.domElement.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener("pointerup", () => (dragging = false));
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    boxMesh.rotation.y += (e.clientX - lastX) * 0.01;
    boxMesh.rotation.x += (e.clientY - lastY) * 0.01;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  function animate() {
    requestAnimationFrame(animate);
    if (!dragging) boxMesh.rotation.y += 0.004;
    renderer.render(scene, camera);
  }
  animate();
}

function drawPackagingCanvas() {
  const canvas = el("packCanvas");
  const ctx = canvas.getContext("2d");
  const color = state.spec?.boxColorHex || el("colorPicker").value || "#1E4D3B";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  if (state.artImg) {
    const scale = Math.min(200 / state.artImg.width, 200 / state.artImg.height);
    const w = state.artImg.width * scale;
    const h = state.artImg.height * scale;
    ctx.drawImage(state.artImg, (canvas.width - w) / 2, (canvas.height - h) / 2 - 10, w, h);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.spec?.productName || "Creator Artwork", canvas.width / 2, canvas.height / 2);
  }

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${(state.spec?.finish || "matte").toUpperCase()} · ${state.cost?.packagingType || "Packaging"}`, canvas.width / 2, canvas.height - 32);

  if (boxTexture) boxTexture.needsUpdate = true;
}

function renderResult(data) {
  state.spec = data.spec;
  state.cost = data.cost;
  el("modeBadge").textContent = data.mode === "live" ? "Live Gemini" : "Demo Fixture";
  el("summaryText").textContent = data.spec.plainEnglishSummary;
  el("qtySelect").value = String(data.spec.quantity);
  el("regionSelect").value = data.spec.region;
  el("finishSelect").value = data.spec.finish;
  el("colorPicker").value = data.spec.boxColorHex;
  el("langSelect").value = data.spec.rfqLanguage;

  el("unitCostVal").textContent = `S$${data.cost.selected.landedUnitSgd.toFixed(2)}`;
  el("toolingVal").textContent = `S$${data.cost.toolingSgd}`;
  el("totalCostVal").textContent = `S$${data.cost.selected.totalLandedSgd.toFixed(0)}`;

  el("moqTableBody").innerHTML = data.cost.moqComparison
    .map(
      (r) => `<tr class="border-b border-stone-100 ${r.quantity === data.spec.quantity ? "font-semibold text-emerald-900" : ""}">
        <td class="py-1">${r.quantity}</td>
        <td>S$${r.unitMaterialSgd.toFixed(2)}</td>
        <td>S$${r.setupPerUnitSgd.toFixed(2)}</td>
        <td>S$${r.shippingPerUnitSgd.toFixed(2)}</td>
        <td>S$${r.landedUnitSgd.toFixed(2)}</td>
      </tr>`
    )
    .join("");

  el("preflightList").innerHTML = "";
  for (const w of data.cost.preflightWarnings) {
    const li = document.createElement("li");
    li.textContent = `- ${w}`;
    el("preflightList").appendChild(li);
  }

  el("rfqBox").textContent = data.rfq;
  drawPackagingCanvas();
}

async function recalcCost() {
  if (!state.spec) return;
  state.spec.quantity = Number(el("qtySelect").value);
  state.spec.region = el("regionSelect").value;
  state.spec.finish = el("finishSelect").value;
  state.spec.boxColorHex = el("colorPicker").value;
  state.spec.rfqLanguage = el("langSelect").value;
  const res = await fetch("/api/cost", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.spec),
  });
  if (res.ok) renderResult({ mode: el("modeBadge").textContent === "Live Gemini" ? "live" : "demo", ...(await res.json()) });
}

async function runAnalyze(preset = null) {
  if (state.inFlight) return;
  state.inFlight = true;
  el("analyzeBtn").disabled = true;
  el("statusLine").textContent = "Analyzing...";
  try {
    const isDemo = el("demoToggle").checked || Boolean(preset);
    const res = await fetch(`/api/analyze${isDemo ? "?demo=1" : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preset,
        demo: isDemo,
        imageBase64: state.imageBase64,
        imageMimeType: state.imageMimeType,
        imageWidthPx: state.imageWidthPx,
        audioBase64: state.audioBase64,
        audioMimeType: state.audioMimeType,
        constraints: el("constraintsInput").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    renderResult(data);
    el("statusLine").textContent = data.notice || "Done.";
  } catch (err) {
    el("statusLine").textContent = err.message;
  } finally {
    state.inFlight = false;
    el("analyzeBtn").disabled = false;
  }
}

el("fileInput").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    state.imageWidthPx = img.width;
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.85);
    state.imageBase64 = dataUrl.split(",")[1];
    state.imageMimeType = "image/jpeg";
    state.artImg = img;
    el("artPreview").src = dataUrl;
    el("previewBox").classList.remove("hidden");
    drawPackagingCanvas();
  };
  img.src = URL.createObjectURL(file);
});

let recorder = null;
let chunks = [];
el("micBtn").addEventListener("click", async () => {
  if (recorder && recorder.state === "recording") {
    recorder.stop();
    el("micBtn").textContent = "Record Voice (Gemini Audio)";
    return;
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
  recorder = new MediaRecorder(stream, { mimeType: mime });
  chunks = [];
  recorder.ondataavailable = (ev) => chunks.push(ev.data);
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: mime });
    const reader = new FileReader();
    reader.onloadend = () => {
      state.audioBase64 = String(reader.result).split(",")[1];
      state.audioMimeType = mime;
      el("micStatus").textContent = `Audio ready (${Math.round(blob.size / 1024)} KB)`;
    };
    reader.readAsDataURL(blob);
    stream.getTracks().forEach((t) => t.stop());
  };
  recorder.start();
  el("micBtn").textContent = "Stop Recording";
  el("micStatus").textContent = "Listening...";
});

for (const btn of document.querySelectorAll(".presetBtn")) {
  btn.addEventListener("click", () => runAnalyze(btn.dataset.preset));
}
for (const chip of document.querySelectorAll(".chipBtn")) {
  chip.addEventListener("click", () => (el("constraintsInput").value = chip.dataset.text));
}
for (const id of ["qtySelect", "regionSelect", "finishSelect", "colorPicker", "langSelect"]) {
  el(id).addEventListener("change", recalcCost);
}
el("analyzeBtn").addEventListener("click", () => runAnalyze(null));
el("copyRfqBtn").addEventListener("click", async () => {
  await navigator.clipboard.writeText(el("rfqBox").textContent);
  el("copyRfqBtn").textContent = "Copied";
  setTimeout(() => (el("copyRfqBtn").textContent = "Copy RFQ"), 1500);
});
el("downloadSvgBtn").addEventListener("click", () => {
  const d = state.spec?.dimensionsMm || { w: 60, h: 60, d: 20 };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
  <rect x="20" y="20" width="280" height="200" fill="none" stroke="#111" stroke-width="2"/>
  <rect x="60" y="50" width="200" height="140" fill="none" stroke="#dc2626" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="160" y="125" font-family="sans-serif" font-size="12" text-anchor="middle">${d.w} x ${d.h} x ${d.d} mm Dieline</text>
</svg>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = "merch-oracle-dieline.svg";
  a.click();
});

initThree();
runAnalyze("keychain_pin");
