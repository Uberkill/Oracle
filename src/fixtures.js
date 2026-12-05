import { calculateLandedCost } from "./cost-engine.js";
import { generateRfq } from "./rfq-templates.js";

export const GOLDEN_SPECS = {
  keychain_pin: {
    productName: "Artist Character Acrylic Keychain",
    category: "keychain_pin",
    materials: ["3mm Clear Cast Acrylic", "Zinc Alloy Lobster Clasp"],
    manufacturingProcess: "Double-sided UV print + laser die-cut",
    dimensionsMm: { w: 55, h: 65, d: 3 },
    quantity: 300,
    targetUnitBudgetSgd: 3.5,
    boxColorHex: "#1E4D3B",
    finish: "matte",
    region: "sg_my",
    rfqLanguage: "en",
    plainEnglishSummary:
      "3mm clear acrylic keychain with double-sided print and a custom matte forest-green backing card.",
  },
  print_book: {
    productName: "Indie Risograph Art Print Pack",
    category: "print_book",
    materials: ["300gsm Textured Cotton Card", "Soy Ink"],
    manufacturingProcess: "2-color print + flat sleeve packaging",
    dimensionsMm: { w: 148, h: 210, d: 2 },
    quantity: 300,
    targetUnitBudgetSgd: 2.8,
    boxColorHex: "#D97706",
    finish: "kraft",
    region: "sg_my",
    rfqLanguage: "ms",
    plainEnglishSummary:
      "A5 heavyweight art print set packed in a protective kraft cardstock sleeve.",
  },
  boxed_merch: {
    productName: "Creator Edition Insulated Bottle",
    category: "boxed_merch",
    materials: ["304 Stainless Steel", "350gsm Folding Carton"],
    manufacturingProcess: "Powder coat + UV wrap print + CMYK tuck box",
    dimensionsMm: { w: 78, h: 215, d: 78 },
    quantity: 500,
    targetUnitBudgetSgd: 8.5,
    boxColorHex: "#1E293B",
    finish: "matte",
    region: "china",
    rfqLanguage: "zh",
    plainEnglishSummary:
      "500ml matte insulated bottle with custom artwork wrapped on a rigid folding carton.",
  },
};

export function getDemoAnalyzeFixture(req) {
  const key = req.body?.preset || req.query?.preset || "keychain_pin";
  const spec = GOLDEN_SPECS[key] || GOLDEN_SPECS.keychain_pin;
  const cost = calculateLandedCost(spec);
  return {
    spec,
    cost,
    rfq: generateRfq(spec, cost),
  };
}
