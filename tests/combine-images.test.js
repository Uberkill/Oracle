import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const baseUrl = process.env.ORACLE_URL || "http://localhost:8080";
const greenSquarePng =
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC";
const coralSquarePng =
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8/5+hnoEIwDiqkL4KAcT9GO2HLzsvAAAAAElFTkSuQmCC";

const res = await fetch(`${baseUrl}/api/analyze`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    images: [
      { base64: greenSquarePng, mimeType: "image/png" },
      { base64: coralSquarePng, mimeType: "image/png" },
    ],
    imageWidthPx: 800,
    constraints: "300 matte sage green enamel pins with coral star badge, Malaysia, under 3.50",
    generateImage: true,
  }),
});

assert.equal(res.status, 200, "Expected HTTP 200 from /api/analyze");
const data = await res.json();

assert.equal(data.mode, "live", `Expected live mode, got ${data.mode} (${data.notice || ""})`);
assert.ok(data.spec?.productName, "Expected spec.productName");
assert.ok(data.spec?.materials?.length > 0, "Expected spec.materials");
assert.equal(data.cost?.moqComparison?.length, 4, "Expected 4 MOQ tiers");
assert.ok(data.rfq?.length > 20, "Expected non-empty RFQ");
assert.ok(data.generatedImageBase64 && data.generatedImageBase64.length > 200, "Expected combined generated image");

const ext = data.generatedImageMimeType?.includes("svg") ? "svg" : "jpg";
const outPath = process.env.OUT_IMAGE_PATH || `combined-output.${ext}`;
writeFileSync(outPath, Buffer.from(data.generatedImageBase64, "base64"));

console.log({
  mode: data.mode,
  productName: data.spec.productName,
  category: data.spec.category,
  unitLandedSgd: data.cost.selected.landedUnitSgd,
  generatedSource: data.generatedImageSource,
  generatedMime: data.generatedImageMimeType,
  generatedBytes: Buffer.from(data.generatedImageBase64, "base64").length,
  savedTo: outPath,
});
