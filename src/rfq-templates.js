import { getMaterialPrintSpec } from "./cost-engine.js";

export function generateRfq(spec, cost) {
  const dims = `${spec.dimensionsMm.w} x ${spec.dimensionsMm.h} x ${spec.dimensionsMm.d} mm`;
  const mat = cost.materialSpec || getMaterialPrintSpec(spec);
  const target = spec.targetUnitBudgetSgd ? `SGD ${spec.targetUnitBudgetSgd.toFixed(2)}` : "Open to quote";
  const printRules = `Bleed ${mat.bleedMm}mm / Safe Zone ${mat.safeZoneMm}mm (${mat.colorProfile})`;

  const templates = {
    en: `Subject: Manufacturing & Packaging Inquiry - ${spec.productName} (${spec.quantity} pcs)

Hello Factory Team,
We are sourcing production for: ${spec.productName}
- Category: ${cost.presetLabel}
- Quantity (MOQ): ${spec.quantity} units
- Dimensions: ${dims}
- Substrate & Print Method: ${mat.substrate} | ${mat.printMethod}
- Surface Coating: ${mat.surfaceSpec} (${spec.finish})
- Print File Spec: ${printRules}
- Packaging & Color: ${cost.packagingType}, Primary Color: ${spec.boxColorHex}
- Target Landed Budget: ${target}/unit (${cost.regionLabel})

Please share unit pricing, tooling/mold fee, sample lead time, and dieline template.`,

    zh: `主题：定制生产与包装询价 - ${spec.productName}（${spec.quantity} 件）

您好，我们正在寻找以下产品的工厂报价：
- 产品名称：${spec.productName}
- 订购数量：${spec.quantity} 件
- 产品尺寸：${dims}
- 材质与印刷工艺：${mat.substrate} | ${mat.printMethod}
- 表面处理：${mat.surfaceSpec}（${spec.finish}）
- 印前规范：${printRules}
- 包装与主色：${cost.packagingType}，主色调：${spec.boxColorHex}
- 目标预算：约 ${target}/件（发货区域：${cost.regionLabel}）

请提供阶梯单价、开模/打样费、生产交期及包装刀模图，谢谢！`,

    ms: `Subjek: Pertanyaan Sebut Harga Pengeluaran & Pembungkusan - ${spec.productName} (${spec.quantity} unit)

Salam Sejahtera Pasukan Kilang,
Kami ingin mendapatkan sebut harga bagi produk berikut:
- Nama Produk: ${spec.productName}
- Kuantiti (MOQ): ${spec.quantity} unit
- Saiz: ${dims}
- Bahan & Cetakan: ${mat.substrate} | ${mat.printMethod}
- Kemasan Permukaan: ${mat.surfaceSpec} (${spec.finish})
- Spesifikasi Fail Cetak: ${printRules}
- Pembungkusan & Warna: ${cost.packagingType}, Warna: ${spec.boxColorHex}
- Bajet Sasaran: ${target}/unit (${cost.regionLabel})

Sila kongsikan harga seunit, kos acuan/sampel, dan tempoh siap.`,

    id: `Subjek: Permintaan Penawaran Produksi & Kemasan - ${spec.productName} (${spec.quantity} pcs)

Halo Tim Pabrik,
Kami membutuhkan penawaran produksi untuk produk berikut:
- Nama Produk: ${spec.productName}
- Jumlah (MOQ): ${spec.quantity} unit
- Dimensi: ${dims}
- Material & Cetak: ${mat.substrate} | ${mat.printMethod}
- Finishing Permukaan: ${mat.surfaceSpec} (${spec.finish})
- Standar File Cetak: ${printRules}
- Kemasan & Warna: ${cost.packagingType}, Warna: ${spec.boxColorHex}
- Target Harga: ${target}/unit (${cost.regionLabel})

Mohon info harga satuan, biaya cetakan/sampel, dan estimasi waktu produksi.`,
  };

  return templates[spec.rfqLanguage] || templates.en;
}
