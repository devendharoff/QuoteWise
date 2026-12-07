import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { isGeminiConfigured } from "@/lib/supabase/config";
import type {
  DeterministicComparisonSummary,
  PurchaseRequest,
  RiskFinding,
} from "@/lib/types/domain";

const GeminiRiskResponseSchema = z.object({
  spec_comparison_notes: z.string(),
  findings: z.array(
    z.object({
      quotation_document_id: z.string().nullable().optional(),
      supplier_name: z.string(),
      severity: z.enum(["low", "medium", "high", "critical"]),
      category: z.string(),
      title: z.string(),
      description: z.string(),
      mitigation: z.string(),
    })
  ),
});

function buildDeterministicRisks(
  purchaseRequest: PurchaseRequest,
  summary: DeterministicComparisonSummary
): z.infer<typeof GeminiRiskResponseSchema> {
  const findings: z.infer<typeof GeminiRiskResponseSchema>["findings"] = [];

  for (const row of summary.rows) {
    if (!row.quantity_match) {
      findings.push({
        quotation_document_id: row.quotation_id,
        supplier_name: row.supplier_name,
        severity: "high",
        category: "Quantity & Scope",
        title: "Quoted quantity below purchase request requirement",
        description: `${row.supplier_name} quoted ${row.total_quantity} units, which is ${Math.abs(row.quantity_delta)} units short of the required ${row.required_quantity}.`,
        mitigation: "Request a revised quotation confirming full quantity availability before award.",
      });
    }

    if (row.within_budget === false && row.budget_delta != null) {
      findings.push({
        quotation_document_id: row.quotation_id,
        supplier_name: row.supplier_name,
        severity: "medium",
        category: "Budget Compliance",
        title: "Quotation exceeds target budget",
        description: `${row.supplier_name} total (${row.currency} ${row.computed_total.toLocaleString()}) exceeds budget by ${row.currency} ${row.budget_delta.toLocaleString()}.`,
        mitigation: "Negotiate volume discount or request budget variance approval.",
      });
    }

    if (row.payment_terms && row.payment_terms.toLowerCase().includes("upfront")) {
      findings.push({
        quotation_document_id: row.quotation_id,
        supplier_name: row.supplier_name,
        severity: "high",
        category: "Commercial Terms",
        title: "Upfront payment exposure",
        description: `${row.supplier_name} requires "${row.payment_terms}", increasing working capital and non-delivery risk.`,
        mitigation: "Counter-propose Net 30 terms or require a performance/escrow guarantee.",
      });
    }

    if (row.delivery_days != null && row.delivery_days > 18) {
      findings.push({
        quotation_document_id: row.quotation_id,
        supplier_name: row.supplier_name,
        severity: "medium",
        category: "Lead Time",
        title: "Extended delivery lead time",
        description: `${row.supplier_name} quotes ${row.delivery_days} days delivery, which may impact project schedule.`,
        mitigation: "Include SLA delivery penalties or split shipment milestones in the PO.",
      });
    }

    if (Math.abs(row.total_discrepancy) > 0.01) {
      findings.push({
        quotation_document_id: row.quotation_id,
        supplier_name: row.supplier_name,
        severity: "medium",
        category: "Pricing Accuracy",
        title: "Arithmetic discrepancy detected in quote",
        description: `Computed total (${row.computed_total}) differs from reported total (${row.reported_total}) by ${row.total_discrepancy}.`,
        mitigation: "Confirm corrected line-item math with supplier in writing.",
      });
    }
  }

  if (findings.length === 0) {
    findings.push({
      quotation_document_id: summary.lowest_total_quotation_id,
      supplier_name: summary.lowest_total_supplier ?? "All Suppliers",
      severity: "low",
      category: "General Compliance",
      title: "Standard procurement verification recommended",
      description: "All quoted totals and quantities align with baseline requirements.",
      mitigation: "Verify final warranty SLA and delivery schedule prior to PO issuance.",
    });
  }

  return {
    spec_comparison_notes: `Compared ${summary.rows.length} supplier quotations for "${purchaseRequest.title}" (Req Qty: ${purchaseRequest.required_quantity}). Price spread is ${summary.currency} ${summary.spread_amount.toLocaleString()} (${summary.spread_pct}%).`,
    findings,
  };
}

export async function analyzeComparisonRisks(params: {
  userId: string;
  purchaseRequest: PurchaseRequest;
  summary: DeterministicComparisonSummary;
}): Promise<{
  specComparisonNotes: string;
  findings: Omit<RiskFinding, "id" | "owner_id" | "comparison_id" | "created_at">[];
}> {
  if (!isGeminiConfigured()) {
    const demo = buildDeterministicRisks(params.purchaseRequest, params.summary);
    return {
      specComparisonNotes: demo.spec_comparison_notes,
      findings: demo.findings.map((f) => ({
        quotation_document_id: f.quotation_document_id ?? null,
        supplier_name: f.supplier_name,
        severity: f.severity,
        category: f.category,
        title: f.title,
        description: f.description,
        mitigation: f.mitigation,
      })),
    };
  }

  const prompt = `You are a senior procurement risk analyst.
Analyze the deterministic supplier comparison below and identify commercial, delivery, warranty, quantity, and pricing risks.
Do NOT invent numbers or recalculate totals — use the exact deterministic numbers provided.

Purchase Request:
${JSON.stringify({
  title: params.purchaseRequest.title,
  budget_amount: params.purchaseRequest.budget_amount,
  currency: params.purchaseRequest.currency,
  required_quantity: params.purchaseRequest.required_quantity,
  target_delivery_date: params.purchaseRequest.target_delivery_date,
  specifications: params.purchaseRequest.specifications,
})}

Deterministic Comparison Summary:
${JSON.stringify(params.summary)}

Return JSON with:
- spec_comparison_notes: concise summary comparing specifications, warranty, and commercial terms across suppliers.
- findings: array of { quotation_document_id, supplier_name, severity ("low"|"medium"|"high"|"critical"), category, title, description, mitigation }.`;

  const parsed = await generateStructuredJson({
    userId: params.userId,
    operation: "analyze_risks",
    prompt,
    validate: (raw) => GeminiRiskResponseSchema.parse(raw),
  });

  return {
    specComparisonNotes: parsed.spec_comparison_notes,
    findings: parsed.findings.map((f) => ({
      quotation_document_id: f.quotation_document_id ?? null,
      supplier_name: f.supplier_name,
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description,
      mitigation: f.mitigation,
    })),
  };
}
