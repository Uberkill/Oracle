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

// Edge case: thin keychain + low-res artwork warnings
const thinLowRes = calculateLandedCost({
  ...spec,
  dimensionsMm: { w: 50, h: 60, d: 1 },
  imageWidthPx: 320,
});
assert.ok(thinLowRes.preflightWarnings.some((w) => w.includes("thickness")));
assert.ok(thinLowRes.preflightWarnings.some((w) => w.includes("Low artwork resolution")));

// Edge case: generic fallback category + over-budget flag + ms/id RFQs
const genericCost = calculateLandedCost({
  ...spec,
  category: "generic",
  quantity: 10000,
  targetUnitBudgetSgd: 0.5,
  region: "china",
});
assert.equal(genericCost.isEstimateGeneral, true);
assert.equal(genericCost.withinBudget, false);
assert.ok(generateRfq({ ...spec, rfqLanguage: "ms" }, genericCost).includes("sebut harga"));
assert.ok(generateRfq({ ...spec, rfqLanguage: "id" }, genericCost).includes("Permintaan Penawaran"));

// Edge case: dimension-aware scaling + zero/partial dimension safety
const largePrint = calculateLandedCost({
  ...spec,
  category: "print_book",
  dimensionsMm: { w: 420, h: 594, d: 2 },
});
const smallPrint = calculateLandedCost({
  ...spec,
  category: "print_book",
  dimensionsMm: { w: 148, h: 210, d: 1 },
});
assert.ok(largePrint.selected.landedUnitSgd > smallPrint.selected.landedUnitSgd);

const zeroDimCost = calculateLandedCost({
  ...spec,
  category: "print_book",
  dimensionsMm: { w: 0, h: 210, d: 0 },
});
assert.equal(zeroDimCost.selected.landedUnitSgd, smallPrint.selected.landedUnitSgd);

console.log("cost-engine.test.js passed");
