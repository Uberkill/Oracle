import assert from "node:assert/strict";
import { chromium } from "playwright";

process.env.VERCEL = "1";
const { default: app } = await import("../src/server.js");

const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"],
});

try {
  // 1. Desktop E2E Journey (isolated BrowserContext + role/text locators)
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await desktopCtx.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  const bottleStarter = page.getByRole("button", { name: /Custom Water Bottle/i });
  await bottleStarter.click();
  assert.equal(await bottleStarter.getAttribute("aria-pressed"), "true");
  await page.getByText(/Recommended:/i).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Launch Workbench" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });

  // Starter should hydrate Stage 2 directly with Bottle shape + sample bottle/mountain art
  await page.getByRole("heading", { name: "Design & Packaging" }).waitFor({ state: "visible" });
  assert.equal(await page.locator("#shapeSelect").inputValue(), "bottle");

  // Verify Setup opens Settings Bar cleanly
  await page.getByRole("button", { name: "Setup" }).click();
  await page.getByRole("button", { name: "Close" }).click();

  // Stage 1: Sample Bottle + Mountain overlay + Demo preset
  await page.getByRole("button", { name: "1. Idea" }).click();
  await page.getByText(/Base: sample-bottle\.png/i).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Bottle", exact: true }).click();
  await page.getByRole("button", { name: "+ Mountain" }).click();

  const demoCheckbox = page.getByLabel("Demo");
  if (!(await demoCheckbox.isChecked())) await demoCheckbox.check();
  const demoMatrix = [
    { btn: "Fox Pin", product: /Forest Fox Enamel Pin/i, shape: "pin", art: /sample-fox\.png/i },
    { btn: "Froggy Stickers", product: /Froggy Die-Cut Sticker Pack/i, shape: "print", art: /sample-froggy\.png/i },
    { btn: "Art Print", product: /Indie Risograph Art Print Pack/i, shape: "print", art: /sample-mountain\.png/i },
    { btn: "Boxed Bottle", product: /Creator Edition Insulated Bottle/i, shape: "bottle", art: /sample-pinpuff\.png/i },
    { btn: "Canvas Tote", product: /Heavyweight Creator Canvas Tote/i, shape: "tote", art: /sample-monogram\.png/i },
    { btn: "Cat Pin", product: /Cat Mascot Enamel Pin/i, shape: "pin", art: /sample-cat\.png/i },
  ];
  for (const d of demoMatrix) {
    await page.getByRole("button", { name: "1. Idea" }).click();
    await page.getByRole("button", { name: d.btn, exact: true }).click();
    await page.getByRole("heading", { name: "Design & Packaging" }).waitFor({ state: "visible" });
    await page.locator("#activeProductPill").getByText(d.product).waitFor({ state: "visible" });
    assert.strictEqual(await page.locator("#shapeSelect").inputValue(), d.shape, `${d.btn} should set 3D shape ${d.shape}`);
    assert.match((await page.locator("#artMetaLine").textContent()) || "", d.art);
  }

  // Stage 2: Verify 3D WebGL canvas + controls + transition to Stage 3
  await page.getByRole("heading", { name: "Design & Packaging" }).waitFor({ state: "visible" });
  const canvasBox = await page.locator("#threeMount canvas").boundingBox();
  assert(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, "Three.js canvas must render with non-zero dimensions");

  await page.locator("#qtySelect").selectOption("500");
  await page.locator("#finishSelect").selectOption("powder_coat");
  await page.locator("#packFinishPill").getByText("Matte Powder Coat").waitFor({ state: "visible" });
  await page.locator("#shapeSelect").selectOption("bottle");
  await page.locator("#stage-design").getByRole("button", { name: "Cat", exact: true }).click();
  await page.locator("#studioUploadArtInput").setInputFiles({
    name: "custom-star.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#7ce8b5" stroke="#18181b" stroke-width="6"/></svg>'),
  });
  await page.locator("#artSizeRange").fill("95");
  await page.locator("#artSizeRange").dispatchEvent("input");
  await page.locator("#artSizeVal").getByText("95%").waitFor({ state: "visible" });
  // Switch to Technical Builder via Setup drawer if currently in Guided mode
  await page.getByRole("button", { name: "Setup" }).click();
  const modeBtn = page.locator("#settingsModeBtn");
  if (/New to Making/i.test((await modeBtn.textContent()) || "")) {
    await modeBtn.click();
  }
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator("#techDimsBadge").waitFor({ state: "visible" });
  await page.locator("#dpiSelect").selectOption("600");
  await page.locator("#dpiMetaBadge").getByText(/600 DPI/i).waitFor({ state: "visible" });
  await page.locator("#dimWInput").fill("140");
  await page.locator("#dimWInput").dispatchEvent("change");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: /Auto-Rotate: On/i }).click();
  await page.getByRole("button", { name: /Auto-Rotate: Off/i }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("button", { name: "Continue to Cost & Factory RFQ" }).click();

  // Stage 3: Verify cost summary, material/print spec, sourcing links, MOQ table, and multi-language RFQ
  await page.getByRole("heading", { name: "Sourcing Sheet & Landed Cost" }).waitFor({ state: "visible" });
  await page.getByText(/Material & Print Spec:/i).waitFor({ state: "visible" });
  await page.locator("#materialSpecSummary").getByText(/Textured powder coat/i).waitFor({ state: "visible" });
  await page.getByRole("link", { name: /Post on Alibaba RFQ/i }).waitFor({ state: "visible" });
  const unitCost = await page.locator("#unitCostVal").textContent();
  assert(unitCost && unitCost.startsWith("S$"), `Expected S$ unit cost, got ${unitCost}`);
  assert.equal(await page.locator("#moqTableBody tr").count(), 4);

  await page.locator("#langSelect").selectOption("zh");
  await page.getByText(/主题：/).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Copy RFQ" }).click();
  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
  await desktopCtx.close();

  // 2. Mobile Responsive Journey (390x844 isolated BrowserContext)
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await mPage.getByRole("button", { name: "Skip" }).click();
  await mPage.locator("#mobileBottomNav").waitFor({ state: "visible" });
  const overflow = await mPage.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    badge: document.getElementById("deviceBadge")?.textContent,
  }));
  assert(overflow.scrollW <= overflow.innerW, `Mobile horizontal overflow: ${overflow.scrollW} > ${overflow.innerW}`);
  assert.equal(overflow.badge, "Mobile · Portrait");
  await mPage.locator('#mobileBottomNav [data-stage="factory"]').click();
  await mPage.getByRole("heading", { name: "Sourcing Sheet & Landed Cost" }).waitFor({ state: "visible" });
  await mobileCtx.close();

  // 3a. Fault-Injection: Client UI resilience on HTTP 503 JSON error
  const faultCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const fPage = await faultCtx.newPage();
  await fPage.route("**/api/analyze", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Simulated 503" }) })
  );
  await fPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await fPage.getByRole("button", { name: "Skip" }).click();
  await fPage.getByRole("button", { name: "Build Design & Spec" }).click();
  await fPage.getByText(/Simulated 503/i).waitFor({ state: "visible" });
  await faultCtx.close();

  // 3b. Fault-Injection: Server 503 retry + graceful demo degradation
  const prevKey = process.env.GEMINI_API_KEY;
  const origFetch = globalThis.fetch;
  let geminiCalls = 0;
  try {
    process.env.GEMINI_API_KEY = "test-fault-key";
    globalThis.fetch = async (url, opts) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        geminiCalls += 1;
        return new Response(JSON.stringify({ error: { code: 503, message: "Upstream overloaded" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return origFetch(url, opts);
    };
    const res = await origFetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ constraints: "300 enamel pins", demo: false }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.mode, "demo");
    const notice = String(data.notice || "");
    assert(notice.includes("503"), `Expected 503 notice, got ${JSON.stringify(data)}`);
    assert(geminiCalls >= 2, `Expected retry on 503, got ${geminiCalls} Gemini calls`);
  } finally {
    globalThis.fetch = origFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }

  // 4. Arbitrary Custom Product ("Build Anything" generic clamping + JSON 413 + security headers)
  const costRes = await fetch(`${baseUrl}/api/cost`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productName: "<script>alert(1)</script>Custom Acrylic Standee",
      category: "generic",
      dimensionsMm: { w: -5, h: 2500, d: 0 },
      quantity: 999999,
      region: "sea",
    }),
  });
  assert.equal(costRes.status, 200);
  assert.equal(costRes.headers.get("x-content-type-options"), "nosniff");
  assert.match(String(costRes.headers.get("content-security-policy") || ""), /nigeltan\.pages\.dev/);
  const costData = await costRes.json();
  assert.equal(costData.spec.dimensionsMm.w, 10);
  assert.equal(costData.spec.dimensionsMm.h, 1000);
  assert.equal(costData.spec.dimensionsMm.d, 1);
  assert.equal(costData.spec.quantity, 100000);

  const bigRes = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ constraints: "x".repeat(11 * 1024 * 1024) }),
  });
  assert.equal(bigRes.status, 413);
  const bigJson = await bigRes.json();
  assert.match(String(bigJson.error || ""), /10 MB/i);

  console.log("e2e.test.js passed (desktop 3-stage, mobile 390x844, 503 fault injection, arbitrary/413 guards)");
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
