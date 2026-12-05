import { calculateLandedCost } from "./cost-engine.js";
import { generateRfq } from "./rfq-templates.js";

export const GOLDEN_SPECS = {
  keychain_pin: {
    productName: "Cat Mascot Enamel Pin",
    detectedObject: "Hard Enamel Lapel Pin",
    printZone: "Front enamel fill + gold plating",
    category: "keychain_pin",
    materials: ["Zinc Alloy", "Hard Enamel Fill", "350gsm Backing Card"],
    manufacturingProcess: "Die-struck hard enamel + gold plating + butterfly clutch",
    dimensionsMm: { w: 42, h: 45, d: 2 },
    quantity: 300,
    targetUnitBudgetSgd: 3.2,
    boxColorHex: "#1E4D3B",
    finish: "matte",
    region: "sg_my",
    rfqLanguage: "en",
    plainEnglishSummary:
      "42mm cat mascot hard enamel pin with gold rim on a matte forest-green backing card.",
  },
  fox_pin: {
    productName: "Forest Fox Enamel Pin",
    detectedObject: "Soft Enamel Pin",
    printZone: "Die-struck recessed enamel",
    category: "keychain_pin",
    materials: ["Iron Alloy", "Pantone Enamel", "Matte Backing Card"],
    manufacturingProcess: "Die-struck soft enamel + epoxy dome + rubber clutch",
    dimensionsMm: { w: 48, h: 48, d: 2 },
    quantity: 300,
    targetUnitBudgetSgd: 2.9,
    boxColorHex: "#9A3412",
    finish: "gloss",
    region: "sg_my",
    rfqLanguage: "en",
    plainEnglishSummary:
      "48mm forest fox enamel pin with glossy epoxy dome and custom backing card.",
  },
  sticker_pack: {
    productName: "Froggy Die-Cut Sticker Pack",
    detectedObject: "Waterproof Vinyl Stickers",
    printZone: "Full-bleed kiss-cut vinyl sheet",
    category: "print_book",
    materials: ["120gsm Waterproof Vinyl", "Matte UV Laminate"],
    manufacturingProcess: "Eco-solvent CMYK print + matte lamination + kiss-cut",
    dimensionsMm: { w: 75, h: 75, d: 1 },
    quantity: 500,
    targetUnitBudgetSgd: 1.4,
    boxColorHex: "#166534",
    finish: "matte",
    region: "sg_my",
    rfqLanguage: "en",
    plainEnglishSummary:
      "75mm waterproof die-cut froggy vinyl sticker set with soft-touch matte laminate.",
  },
  print_book: {
    productName: "Indie Risograph Art Print Pack",
    detectedObject: "A5 Art Print",
    printZone: "Single-side full bleed",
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
    detectedObject: "500ml Insulated Bottle",
    printZone: "360-degree cylindrical wrap",
    category: "boxed_merch",
    materials: ["304 Stainless Steel", "350gsm Folding Carton"],
    manufacturingProcess: "Powder coat + UV wrap print + CMYK tuck box",
    dimensionsMm: { w: 78, h: 215, d: 78 },
    quantity: 500,
    targetUnitBudgetSgd: 8.5,
    boxColorHex: "#1E293B",
    finish: "powder_coat",
    region: "china",
    rfqLanguage: "zh",
    plainEnglishSummary:
      "500ml powder-coated insulated bottle with custom wrap artwork and rigid gift box.",
  },
  tote_bag: {
    productName: "Heavyweight Creator Canvas Tote",
    detectedObject: "12oz Cotton Canvas Tote",
    printZone: "Front center screen print (220x240mm)",
    category: "boxed_merch",
    materials: ["12oz Organic Cotton Canvas", "Water-Based Ink"],
    manufacturingProcess: "2-color screen print + woven neck label + belly band",
    dimensionsMm: { w: 340, h: 380, d: 90 },
    quantity: 250,
    targetUnitBudgetSgd: 5.4,
    boxColorHex: "#E7E5E4",
    finish: "kraft",
    region: "sea",
    rfqLanguage: "en",
    plainEnglishSummary:
      "12oz natural canvas tote bag with front graphic print and recycled kraft belly band.",
  },
};

export function getDemoAnalyzeFixture(req) {
  const key = req.body?.preset || req.query?.preset || req.body?.fallbackPreset || "keychain_pin";
  const spec = GOLDEN_SPECS[key] || GOLDEN_SPECS.keychain_pin;
  const cost = calculateLandedCost(spec);
  return {
    spec,
    cost,
    rfq: generateRfq(spec, cost),
  };
}
