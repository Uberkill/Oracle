export const PRESETS = {
  keychain_pin: {
    label: "Keychain / Enamel Pin",
    packagingType: "Backing Card + OPP Bag",
    baseUnitSgd: 1.45,
    toolingSgd: 95,
    weightGrams: 28,
    minThicknessMm: 3,
    refVolMm3: 55 * 65 * 3,
    isEstimateGeneral: false,
  },
  print_book: {
    label: "Art Print / Sticker / Book",
    packagingType: "Flat Rigid Mailer Sleeve",
    baseUnitSgd: 1.1,
    toolingSgd: 40,
    weightGrams: 65,
    minThicknessMm: 1,
    refVolMm3: 148 * 210 * 1,
    isEstimateGeneral: false,
  },
  boxed_merch: {
    label: "Boxed Merch (Mug / Bottle / Plush)",
    packagingType: "3D Folding Carton Box",
    baseUnitSgd: 3.6,
    toolingSgd: 160,
    weightGrams: 320,
    minThicknessMm: 2,
    refVolMm3: 80 * 220 * 80,
    isEstimateGeneral: false,
  },
  generic: {
    label: "Custom Product (General Estimate)",
    packagingType: "Custom Carton / Poly Mailer",
    baseUnitSgd: 2.5,
    toolingSgd: 120,
    weightGrams: 180,
    minThicknessMm: 2,
    refVolMm3: 100 * 120 * 80,
    isEstimateGeneral: true,
  },
};

export const REGIONS = {
  sg_my: { label: "Singapore / Malaysia (Local)", shippingPerKgSgd: 2.2, leadDays: "5-10 days" },
  sea: { label: "Southeast Asia (ID / VN / TH)", shippingPerKgSgd: 4.5, leadDays: "10-18 days" },
  china: { label: "China (Shenzhen / Yiwu)", shippingPerKgSgd: 6.0, leadDays: "14-24 days" },
};

export const FINISH_SPECS = {
  matte: {
    label: "Matte Lamination",
    surfaceSpec: "Matte anti-scuff lamination (25um BOPP, low glare)",
    costMultiplier: 1.08,
  },
  gloss: {
    label: "High-Gloss UV",
    surfaceSpec: "High-gloss UV varnish (90 GU, vibrant color pop)",
    costMultiplier: 1.0,
  },
  kraft: {
    label: "Natural Kraft",
    surfaceSpec: "Uncoated unbleached kraft (eco-friendly, no lamination)",
    costMultiplier: 0.96,
  },
  powder_coat: {
    label: "Matte Powder Coat",
    surfaceSpec: "Textured powder coat (75um, scratch & sweat resistant)",
    costMultiplier: 1.14,
  },
};

export const CATEGORY_PRINT_SPECS = {
  keychain_pin: {
    substrate: "3mm Clear Cast Acrylic / Zinc Alloy",
    printMethod: "Double-sided UV Flatbed + Laser Die-Cut",
    bleedMm: 2,
    safeZoneMm: 4,
    colorProfile: "CMYK + White Ink Spot Mask",
  },
  print_book: {
    substrate: "300gsm FSC Coated / Uncoated Art Card",
    printMethod: "4-Color Offset CMYK + Precision Guillotine Trim",
    bleedMm: 3,
    safeZoneMm: 5,
    colorProfile: "CMYK Fogra39 (Delta-E < 2.0)",
  },
  boxed_merch: {
    substrate: "304 Stainless Steel / 350gsm CCNB Folding Carton",
    printMethod: "360-deg Rotary UV Print + Offset Box Print",
    bleedMm: 3,
    safeZoneMm: 6,
    colorProfile: "CMYK + Pantone Solid Coated",
  },
  generic: {
    substrate: "Custom Production Substrate + 350gsm Carton",
    printMethod: "CMYK Digital / UV Transfer + Die-Cut",
    bleedMm: 3,
    safeZoneMm: 5,
    colorProfile: "CMYK + Pantone Matching",
  },
};

const MOQ_TIERS = [100, 300, 500, 1000];

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function getMaterialPrintSpec(spec) {
  const finishSpec = FINISH_SPECS[spec.finish] ?? FINISH_SPECS.matte;
  const printSpec = CATEGORY_PRINT_SPECS[spec.category] ?? CATEGORY_PRINT_SPECS.generic;
  const substrate = Array.isArray(spec.materials) && spec.materials.length > 0
    ? spec.materials.join(", ")
    : printSpec.substrate;
  return {
    substrate,
    printMethod: spec.manufacturingProcess || printSpec.printMethod,
    surfaceSpec: finishSpec.surfaceSpec,
    finishLabel: finishSpec.label,
    bleedMm: printSpec.bleedMm,
    safeZoneMm: printSpec.safeZoneMm,
    colorProfile: printSpec.colorProfile,
    costMultiplier: finishSpec.costMultiplier,
  };
}

export function calculateCostForQty(spec, qty) {
  const preset = PRESETS[spec.category] || PRESETS.generic;
  const region = REGIONS[spec.region] || REGIONS.sg_my;
  const finishSpec = FINISH_SPECS[spec.finish] ?? FINISH_SPECS.matte;
  const finishMultiplier = finishSpec.costMultiplier;

  const d = spec?.dimensionsMm;
  const rawVol = Number(d?.w) * Number(d?.h) * Number(d?.d);
  const refVol = preset.refVolMm3 || 10000;
  const vol = Number.isFinite(rawVol) && rawVol > 0 ? rawVol : refVol;
  const sizeFactor = Math.min(1.85, Math.max(0.75, Math.pow(vol / refVol, 0.35)));

  // Volume discount reflects standard factory tiering at 300/500/1000 units.
  const volumeDiscount = qty >= 1000 ? 0.72 : qty >= 500 ? 0.82 : qty >= 300 ? 0.9 : 1.0;
  const unitMaterialSgd = preset.baseUnitSgd * finishMultiplier * sizeFactor * volumeDiscount;
  const setupPerUnitSgd = preset.toolingSgd / qty;
  const shippingPerUnitSgd = ((preset.weightGrams * sizeFactor) / 1000) * region.shippingPerKgSgd;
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
  const materialSpec = getMaterialPrintSpec(spec);
  const selected = calculateCostForQty(spec, spec.quantity);
  const moqComparison = MOQ_TIERS.map((q) => calculateCostForQty(spec, q));

  const preflightWarnings = [
    spec.imageWidthPx && spec.imageWidthPx < 800
      ? `Low artwork resolution (${spec.imageWidthPx}px wide). Use >= 800px for crisp print.`
      : "Artwork resolution check passed for web/packaging preview.",
    `Minimum structural thickness: keep thin details >= ${preset.minThicknessMm}mm to avoid breakage.`,
    `Print spec: ${materialSpec.bleedMm}mm bleed, ${materialSpec.safeZoneMm}mm safe zone (${materialSpec.colorProfile}).`,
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
    materialSpec,
    selected,
    moqComparison,
    preflightWarnings,
  };
}
