export interface SampleQuoteSpec {
  supplierName: string;
  fileNamePrefix: string;
  sku: string;
  description: string;
  unitPrice: number;
  freight: number;
  terms: string;
}

export const SAMPLE_QUOTE_SPECS: SampleQuoteSpec[] = [
  {
    supplierName: "TechNova India Pvt Ltd",
    fileNamePrefix: "TechNova_Quote",
    sku: "TN-SW48",
    description: "TechNova 48-Port PoE+ L3 Switch (INR)",
    unitPrice: 118000,
    freight: 15000,
    terms: "Insured Freight (10 days Net 45 3-Year Onsite Warranty)",
  },
  {
    supplierName: "Kaveri Network Systems",
    fileNamePrefix: "Kaveri_Quote",
    sku: "KV-SW48",
    description: "Kaveri 48-Port PoE+ Switch (INR)",
    unitPrice: 112000,
    freight: 68000,
    terms: "Freight & Handling (22 days 50% Advance 1-Year Depot Warranty)",
  },
  {
    supplierName: "Apex Enterprise Hardware",
    fileNamePrefix: "Apex_Quote",
    sku: "AX-SW48",
    description: "Apex Pro 48-Port PoE+ Managed Switch (INR)",
    unitPrice: 123500,
    freight: 8500,
    terms: "Express Delivery (7 days Net 30 3-Year Onsite Warranty)",
  },
  {
    supplierName: "Vanguard Global Logistics",
    fileNamePrefix: "Vanguard_Quote",
    sku: "VG-SW48",
    description: "Vanguard Imported 48-Port PoE+ Switch (INR)",
    unitPrice: 106000,
    freight: 95000,
    terms: "Customs & Liftgate Surcharge (28 days 50% Advance No Warranty)",
  },
  {
    supplierName: "Meridian IT Solutions",
    fileNamePrefix: "Meridian_Quote",
    sku: "MD-SW48",
    description: "Meridian 48-Port PoE+ Switch + Rack Rails (INR)",
    unitPrice: 116500,
    freight: 18000,
    terms: "Standard Freight (14 days Net 30 2-Year Onsite Warranty)",
  },
];

export function createSampleQuoteFiles(quantity = 12): Array<{ supplierName: string; file: File }> {
  const stamp = Date.now().toString().slice(-4);
  const qty = Math.max(1, Math.round(quantity));

  return SAMPLE_QUOTE_SPECS.map((spec) => {
    const gst = Math.round(qty * spec.unitPrice * 0.18);
    const csv = [
      "SKU,Description,Qty,Unit Price",
      `${spec.sku},${spec.description},${qty},${spec.unitPrice}`,
      `GST-18,18% GST Tax,1,${gst}`,
      `FRT-01,${spec.terms},1,${spec.freight}`,
    ].join("\n");

    return {
      supplierName: spec.supplierName,
      file: new File([csv], `${spec.fileNamePrefix}_${stamp}.csv`, { type: "text/csv" }),
    };
  });
}

export function buildSamplePurchaseRequestPayload() {
  const nextMonth = new Date(Date.now() + 25 * 86400_000).toISOString().slice(0, 10);
  const suffix = Date.now().toString().slice(-4);
  return {
    title: `Q1 Network Switches & Rack UPS Refresh (${suffix})`,
    department: "IT Infrastructure",
    required_quantity: 12,
    budget_amount: 1800000,
    currency: "INR",
    target_delivery_date: nextMonth,
    specifications:
      "12x 48-Port PoE+ Managed L3 Switches with 3-Year Onsite Replacement Warranty & Net 30 terms. Include rack-mount rails and GST breakdown.",
  };
}
