import assert from "node:assert/strict";
import { calculateLandedCost } from "../src/cost-engine.js";
import { generateRfq } from "../src/rfq-templates.js";

const spec = {
  productName: "Cat Keychain",
  category: "keychain_pin",
  materials: ["Acrylic"],
  manufacturingProcess: "UV print",
  dimensionsMm: { w: 50, h: 60, d: 3 },
  quantity: 300,
  targetUnitBudgetSgd: 4,
  boxColorHex: "#1E4D3B",
  finish: "matte",
  region: "sg_my",
  rfqLanguage: "en",
  plainEnglishSummary: "Test",
  imageWidthPx: 1000,
};

const cost = calculateLandedCost(spec);
assert.equal(cost.moqComparison.length, 4);
assert.ok(cost.selected.landedUnitSgd > 0);
assert.ok(cost.moqComparison[3].landedUnitSgd < cost.moqComparison[0].landedUnitSgd);

const zhRfq = generateRfq({ ...spec, rfqLanguage: "zh" }, cost);
assert.ok(zhRfq.includes("Cat Keychain"));

console.log("cost-engine.test.js passed");
