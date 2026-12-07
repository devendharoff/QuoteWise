import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { isGeminiConfigured } from "@/lib/supabase/config";
import { recalculateQuoteTotals } from "@/lib/comparison/calculator";
import type { ExtractedQuote, QuoteLineItem, QuotationDocument } from "@/lib/types/domain";

const GeminiExtractedPayloadSchema = z.object({
  quote_number: z.string().nullable().optional(),
  quote_date: z.string().nullable().optional(),
  validity_date: z.string().nullable().optional(),
  currency: z.string().default("INR"),
  line_items: z
    .array(
      z.object({
        sku: z.string().nullable().optional(),
        description: z.string().min(1),
        quantity: z.number().nonnegative(),
        unit: z.string().default("unit"),
        unit_price: z.number().nonnegative(),
        line_total: z.number().nonnegative().optional(),
      })
    )
    .min(1),
  tax_amount: z.number().nonnegative().default(0),
  shipping_cost: z.number().nonnegative().default(0),
  other_charges: z.number().nonnegative().default(0),
  delivery_days: z.number().int().nonnegative().nullable().optional(),
  payment_terms: z.string().nullable().optional(),
  warranty_terms: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  confidence_score: z.number().min(0).max(1).nullable().optional(),
});

function parseCsvQuotation(text: string): z.infer<typeof GeminiExtractedPayloadSchema> | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const descIdx = headers.findIndex(
    (h) => h.includes("desc") || h.includes("item") || h.includes("product") || h.includes("name")
  );
  const qtyIdx = headers.findIndex((h) => h.includes("qty") || h.includes("quantity"));
  const priceIdx = headers.findIndex(
    (h) => h.includes("unit") || h.includes("price") || h.includes("rate") || h.includes("amount")
  );
  const skuIdx = headers.findIndex((h) => h.includes("sku") || h.includes("code"));

  if (descIdx === -1 || priceIdx === -1) {
    return null;
  }

  const lineItems: QuoteLineItem[] = [];
  let taxAmount = 0;
  let shippingCost = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const desc = cols[descIdx] || "";
    if (!desc) continue;

    const lower = desc.toLowerCase();
    const rawQty = qtyIdx >= 0 ? Number(cols[qtyIdx]?.replace(/[^0-9.-]/g, "") || "1") : 1;
    const rawPrice = Number(cols[priceIdx]?.replace(/[^0-9.-]/g, "") || "0");

    if (lower.includes("tax") || lower.includes("vat") || lower.includes("gst")) {
      taxAmount += Math.max(0, rawPrice * (rawQty || 1));
      continue;
    }
    if (lower.includes("ship") || lower.includes("freight") || lower.includes("delivery")) {
      shippingCost += Math.max(0, rawPrice * (rawQty || 1));
      continue;
    }

    const quantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const unit_price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;
    lineItems.push({
      sku: skuIdx >= 0 ? cols[skuIdx] || null : null,
      description: desc,
      quantity,
      unit: "unit",
      unit_price,
      line_total: quantity * unit_price,
    });
  }

  if (lineItems.length === 0) return null;

  const rawText = text.toUpperCase();
  const detectedCurrency = rawText.includes("USD") || rawText.includes("$")
    ? "USD"
    : rawText.includes("EUR") || rawText.includes("€")
    ? "EUR"
    : "INR";

  const deliveryMatch = text.match(/(\d+)\s*days?/i);
  const termsMatch = text.match(/(Net\s*\d+|50%\s*Advance[^,\n]*)/i);
  const warrantyMatch = text.match(/(\d+\s*-?\s*Year[^,\n]*Warranty)/i);

  return {
    quote_number: null,
    quote_date: new Date().toISOString().slice(0, 10),
    validity_date: null,
    currency: detectedCurrency,
    line_items: lineItems,
    tax_amount: taxAmount,
    shipping_cost: shippingCost,
    other_charges: 0,
    delivery_days: deliveryMatch ? Number(deliveryMatch[1]) : 14,
    payment_terms: termsMatch ? termsMatch[1] : "Net 30",
    warranty_terms: warrantyMatch ? warrantyMatch[1] : "1-Year Standard Warranty",
    notes: "Parsed directly from CSV line items.",
    confidence_score: 0.94,
  };
}

function buildDemoExtraction(
  doc: QuotationDocument,
  buffer: Buffer
): z.infer<typeof GeminiExtractedPayloadSchema> {
  if (doc.file_type === "CSV") {
    const parsedCsv = parseCsvQuotation(buffer.toString("utf-8"));
    if (parsedCsv) return parsedCsv;
  }

  // Deterministic hash-seeded realistic extraction in INR for Demo Mode
  const seedByte = buffer.length > 0 ? buffer[0] : 42;
  const variant = seedByte % 3;
  const basePrices = [215000, 224000, 198000];
  const unitPrice = basePrices[variant] + (doc.file_size % 3500);
  const deliveryOptions = [10, 14, 21];
  const termsOptions = ["Net 30", "Net 45", "50% Advance, 50% Net 15"];
  const warrantyOptions = [
    "3-Year Onsite Warranty",
    "2-Year Return-to-Depot",
    "1-Year Limited Warranty",
  ];

  return {
    quote_number: `QT-${doc.id.slice(0, 6).toUpperCase()}`,
    quote_date: new Date().toISOString().slice(0, 10),
    validity_date: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    currency: "INR",
    line_items: [
      {
        sku: `HW-${100 + variant}`,
        description: `${doc.supplier_name ?? "Supplier"} Quoted Equipment Package`,
        quantity: 15,
        unit: "unit",
        unit_price: unitPrice,
      },
    ],
    tax_amount: Math.round(unitPrice * 15 * 0.18),
    shipping_cost: variant === 2 ? 48000 : 18500,
    other_charges: variant === 1 ? 12000 : 0,
    delivery_days: deliveryOptions[variant],
    payment_terms: termsOptions[variant],
    warranty_terms: warrantyOptions[variant],
    notes: "Demo Mode extraction in INR (configure GEMINI_API_KEY for live multimodal AI extraction).",
    confidence_score: 0.89,
  };
}

export async function extractQuotationFromDocument(params: {
  userId: string;
  document: QuotationDocument;
  fileBuffer: Buffer;
}): Promise<
  Omit<ExtractedQuote, "id" | "owner_id" | "quotation_document_id" | "extracted_at" | "updated_at">
> {
  const { userId, document, fileBuffer } = params;

  if (fileBuffer.length === 0) {
    throw new Error("Cannot extract from an empty file.");
  }

  let rawExtracted: z.infer<typeof GeminiExtractedPayloadSchema>;

  if (isGeminiConfigured()) {
    const isTextLike = document.file_type === "CSV";
    const prompt = `You are a procurement data extraction assistant.
Extract the structured quotation details from the attached supplier quotation (${document.file_name}, supplier: ${document.supplier_name ?? "Unknown"}).
Rules:
- Return ONLY valid JSON matching the schema.
- Never invent missing values; use null when a field is absent.
- Extract each line item with description, quantity, unit, unit_price.
- Extract tax_amount, shipping_cost, other_charges as numbers (0 if absent).
- Extract delivery_days as an integer number of days if mentioned, else null.
- Extract payment_terms, warranty_terms, quote_number, quote_date (YYYY-MM-DD), validity_date (YYYY-MM-DD), currency.
${isTextLike ? `\nDocument CSV Content:\n${fileBuffer.toString("utf-8").slice(0, 20000)}` : ""}`;

    rawExtracted = await generateStructuredJson({
      userId,
      operation: "extract_quotation",
      prompt,
      inlineFile: isTextLike
        ? undefined
        : {
            mimeType: document.mime_type,
            dataBase64: fileBuffer.toString("base64"),
          },
      validate: (raw) => GeminiExtractedPayloadSchema.parse(raw),
    });
  } else {
    rawExtracted = buildDemoExtraction(document, fileBuffer);
  }

  // Deterministic financial calculation — never trust LLM arithmetic
  const calc = recalculateQuoteTotals({
    line_items: rawExtracted.line_items.map((item) => ({
      sku: item.sku ?? null,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || "unit",
      unit_price: item.unit_price,
      line_total: item.quantity * item.unit_price,
    })),
    tax_amount: rawExtracted.tax_amount ?? 0,
    shipping_cost: rawExtracted.shipping_cost ?? 0,
    other_charges: rawExtracted.other_charges ?? 0,
  });

  return {
    quote_number: rawExtracted.quote_number ?? null,
    quote_date: rawExtracted.quote_date ?? null,
    validity_date: rawExtracted.validity_date ?? null,
    currency: rawExtracted.currency || "INR",
    line_items: calc.line_items,
    subtotal: calc.subtotal,
    tax_amount: calc.tax_amount,
    shipping_cost: calc.shipping_cost,
    other_charges: calc.other_charges,
    total_amount: calc.total_amount,
    delivery_days: rawExtracted.delivery_days ?? null,
    payment_terms: rawExtracted.payment_terms ?? null,
    warranty_terms: rawExtracted.warranty_terms ?? null,
    notes: rawExtracted.notes ?? null,
    confidence_score: rawExtracted.confidence_score ?? 0.85,
    verified_by_user: false,
  };
}
