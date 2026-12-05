import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const baseUrl = process.env.ORACLE_URL || "http://localhost:8080";
const bottlePhotoStubPng =
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC";
const graphicBadgePng =
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8/5+hnoEIwDiqkL4KAcT9GO2HLzsvAAAAAElFTkSuQmCC";

// 1. Health & invalid payload edge case
const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
assert.equal(health.ok, true, "Expected /api/health ok");

const badCostStatus = await fetch(`${baseUrl}/api/cost`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ category: "nonexistent" }),
}).then((r) => r.status);
assert.equal(badCostStatus, 400, "Expected 400 on invalid category");

// 2. Onboarding Decision recommender edge cases
const recBottle = await fetch(`${baseUrl}/api/onboard-recommend?demo=1`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ goal: "500 boxed event bottles" }),
}).then((r) => r.json());
assert.equal(recBottle.recommendedPreset, "boxed_merch", "Expected boxed_merch for bottles");

const recPro = await fetch(`${baseUrl}/api/onboard-recommend?demo=1`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ goal: "custom spec art print run" }),
}).then((r) => r.json());
assert.equal(recPro.recommendedMode, "pro", "Expected pro mode for custom spec");

// 3. Water bottle + graphic 2-image combine & object reasoning
const res = await fetch(`${baseUrl}/api/analyze`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    images: [
      { base64: bottlePhotoStubPng, mimeType: "image/png" },
      { base64: graphicBadgePng, mimeType: "image/png" },
    ],
    imageWidthPx: 800,
    constraints: "This is a reusable stainless steel water bottle, add custom coral mountain graphics wrapped around it, 300 units, Malaysia",
    generateImage: true,
  }),
});

assert.equal(res.status, 200, "Expected HTTP 200 from /api/analyze");
const data = await res.json();

assert.equal(data.mode, "live", `Expected live mode, got ${data.mode} (${data.notice || ""})`);
assert.ok(data.spec?.detectedObject, "Expected spec.detectedObject");
assert.ok(data.spec?.printZone, "Expected spec.printZone");
assert.equal(data.spec?.category, "boxed_merch", `Expected boxed_merch for water bottle, got ${data.spec?.category}`);
assert.equal(data.cost?.moqComparison?.length, 4, "Expected 4 MOQ tiers");
assert.ok(data.generatedImageBase64 && data.generatedImageBase64.length > 200, "Expected generated mockup");

const outPath = process.env.OUT_IMAGE_PATH || "combined-bottle-output";
writeFileSync(outPath, Buffer.from(data.generatedImageBase64, "base64"));

// 4. Single-photo mode: take 1 photo of an item, Oracle invents graphics + spec
const singleRes = await fetch(`${baseUrl}/api/analyze`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    images: [{ base64: bottlePhotoStubPng, mimeType: "image/png" }],
    imageWidthPx: 800,
    constraints: "This is a plain water bottle photo, invent a fun merch graphic and spec for me",
    generateImage: true,
  }),
});
assert.equal(singleRes.status, 200, "Expected HTTP 200 for 1-photo mode");
const singleData = await singleRes.json();
assert.equal(singleData.mode, "live", `Expected live mode for 1-photo, got ${singleData.mode}`);
assert.ok(singleData.spec?.detectedObject, "Expected detectedObject in 1-photo mode");
assert.ok(singleData.generatedImageBase64, "Expected generated mockup in 1-photo mode");

console.log({
  twoPhoto: {
    mode: data.mode,
    detectedObject: data.spec.detectedObject,
    category: data.spec.category,
    generatedSource: data.generatedImageSource,
  },
  singlePhoto: {
    mode: singleData.mode,
    detectedObject: singleData.spec.detectedObject,
    productName: singleData.spec.productName,
    generatedSource: singleData.generatedImageSource,
  },
});
