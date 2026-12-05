export const PRESETS = {
  keychain_pin: {
    label: "Keychain / Enamel Pin",
    packagingType: "Backing Card + OPP Bag",
    baseUnitSgd: 1.45,
    toolingSgd: 95,
    weightGrams: 28,
    minThicknessMm: 3,
    isEstimateGeneral: false,
  },
  print_book: {
    label: "Art Print / Sticker / Book",
    packagingType: "Flat Rigid Mailer Sleeve",
    baseUnitSgd: 1.1,
    toolingSgd: 40,
    weightGrams: 65,
    minThicknessMm: 1,
    isEstimateGeneral: false,
  },
  boxed_merch: {
    label: "Boxed Merch (Mug / Bottle / Plush)",
    packagingType: "3D Folding Carton Box",
    baseUnitSgd: 3.6,
    toolingSgd: 160,
    weightGrams: 320,
    minThicknessMm: 2,
    isEstimateGeneral: false,
  },
  generic: {
    label: "Custom Product (General Estimate)",
    packagingType: "Custom Carton / Poly Mailer",
    baseUnitSgd: 2.5,
    toolingSgd: 120,
    weightGrams: 180,
    minThicknessMm: 2,
    isEstimateGeneral: true,
  },
};

export const REGIONS = {
  sg_my: { label: "Singapore / Malaysia (Local)", shippingPerKgSgd: 2.2, leadDays: "5-10 days" },
  sea: { label: "Southeast Asia (ID / VN / TH)", shippingPerKgSgd: 4.5, leadDays: "10-18 days" },
  china: { label: "China (Shenzhen / Yiwu)", shippingPerKgSgd: 6.0, leadDays: "14-24 days" },
};

const MOQ_TIERS = [100, 300, 500, 1000];

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function calculateCostForQty(spec, qty) {
  const preset = PRESETS[spec.category] || PRESETS.generic;
  const region = REGIONS[spec.region] || REGIONS.sg_my;
  const finishMultiplier = spec.finish === "matte" ? 1.08 : spec.finish === "kraft" ? 0.96 : 1.0;

  // Volume discount reflects standard factory tiering at 300/500/1000 units.
  const volumeDiscount = qty >= 1000 ? 0.72 : qty >= 500 ? 0.82 : qty >= 300 ? 0.9 : 1.0;
  const unitMaterialSgd = preset.baseUnitSgd * finishMultiplier * volumeDiscount;
  const setupPerUnitSgd = preset.toolingSgd / qty;
  const shippingPerUnitSgd = (preset.weightGrams / 1000) * region.shippingPerKgSgd;
  const landedUnitSgd = round2(unitMaterialSgd + setupPerUnitSgd + shippingPerUnitSgd);

  return {
    quantity: qty,
    unitMaterialSgd: round2(unitMaterialSgd),
    setupPerUnitSgd: round2(setupPerUnitSgd),
    shippingPerUnitSgd: round2(shippingPerUnitSgd),
    landedUnitSgd,
    totalLandedSgd: round2(landedUnitSgd * qty),
  };
}

export function calculateLandedCost(spec) {
  const preset = PRESETS[spec.category] || PRESETS.generic;
  const region = REGIONS[spec.region] || REGIONS.sg_my;
  const selected = calculateCostForQty(spec, spec.quantity);
  const moqComparison = MOQ_TIERS.map((q) => calculateCostForQty(spec, q));

  const preflightWarnings = [
    spec.imageWidthPx && spec.imageWidthPx < 800
      ? `Low artwork resolution (${spec.imageWidthPx}px wide). Use >= 800px for crisp print.`
      : "Artwork resolution check passed for web/packaging preview.",
    `Minimum structural thickness: keep thin details >= ${preset.minThicknessMm}mm to avoid breakage.`,
    spec.quantity < 300
      ? `Setup/tooling fee (S$${preset.toolingSgd}) adds S$${selected.setupPerUnitSgd}/unit at ${spec.quantity} pcs; 300+ units lowers unit cost.`
      : `Tooling fee (S$${preset.toolingSgd}) amortizes cleanly to S$${selected.setupPerUnitSgd}/unit at ${spec.quantity} pcs.`,
  ];

  return {
    presetLabel: preset.label,
    packagingType: preset.packagingType,
    regionLabel: region.label,
    leadDays: region.leadDays,
    toolingSgd: preset.toolingSgd,
    isEstimateGeneral: preset.isEstimateGeneral,
    withinBudget: spec.targetUnitBudgetSgd ? selected.landedUnitSgd <= spec.targetUnitBudgetSgd : true,
    selected,
    moqComparison,
    preflightWarnings,
  };
}
