import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { isGeminiConfigured } from "@/lib/supabase/config";
import type {
  DeterministicComparisonSummary,
  PurchaseRequest,
  Recommendation,
  RiskFinding,
} from "@/lib/types/domain";

const GeminiRecommendationSchema = z.object({
  recommended_quotation_id: z.string().nullable().optional(),
  recommended_supplier_name: z.string(),
  overall_score: z.number().min(0).max(100),
  rationale: z.string(),
  cost_savings_estimate: z.number().nullable().optional(),
  key_trade_offs: z.array(z.string()),
  next_steps: z.array(z.string()),
});

function buildDeterministicRecommendation(
  summary: DeterministicComparisonSummary,
  risks: RiskFinding[]
): Omit<Recommendation, "id" | "owner_id" | "comparison_id" | "created_at"> {
  // Score each supplier deterministically: price (50 pts), quantity match (20 pts), delivery (15 pts), low risk (15 pts)
  const scored = summary.rows.map((row) => {
    const priceRatio =
      row.computed_total > 0 && summary.lowest_total_amount > 0
        ? summary.lowest_total_amount / row.computed_total
        : 1;
    const priceScore = priceRatio * 50;
    const qtyScore = row.quantity_match ? 20 : 5;
    const deliveryScore =
      row.delivery_days != null
        ? Math.max(3, 15 - Math.max(0, row.delivery_days - 10) * 0.5)
        : 8;
    const supplierRisks = risks.filter((r) => r.supplier_name === row.supplier_name);
    const riskPenalty = supplierRisks.reduce((acc, r) => {
      if (r.severity === "critical") return acc + 12;
      if (r.severity === "high") return acc + 7;
      if (r.severity === "medium") return acc + 3;
      return acc + 1;
    }, 0);
    const riskScore = Math.max(0, 15 - riskPenalty);
    const totalScore = Math.round((priceScore + qtyScore + deliveryScore + riskScore) * 10) / 10;
    return { row, totalScore };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);
  const winner = scored[0];
  const savingsVsHighest = winner
    ? Math.max(0, Math.round((summary.highest_total_amount - winner.row.computed_total) * 100) / 100)
    : 0;

  return {
    recommended_supplier_id: winner?.row.supplier_id ?? null,
    recommended_quotation_id: winner?.row.quotation_id ?? null,
    recommended_supplier_name: winner?.row.supplier_name ?? "No Supplier",
    overall_score: winner?.totalScore ?? 0,
    rationale: winner
      ? `${winner.row.supplier_name} achieves the strongest balanced procurement score (${winner.totalScore}/100) with a deterministic total of ${winner.row.currency} ${winner.row.computed_total.toLocaleString()}, ${winner.row.quantity_match ? "full quantity compliance" : "quantity review needed"}, and ${winner.row.payment_terms ?? "standard"} payment terms.`
      : "Insufficient quotation data to generate a recommendation.",
    cost_savings_estimate: savingsVsHighest,
    key_trade_offs: [
      `Price spread across all quotes is ${summary.currency} ${summary.spread_amount.toLocaleString()} (${summary.spread_pct}%).`,
      winner?.row.delivery_days != null
        ? `Estimated delivery lead time: ${winner.row.delivery_days} days.`
        : "Confirm delivery lead time in writing.",
      winner?.row.warranty_terms
        ? `Warranty coverage: ${winner.row.warranty_terms}.`
        : "Confirm warranty SLA before PO release.",
    ],
    next_steps: [
      "Review any open medium/high risk findings with the recommended supplier.",
      "Confirm final payment terms and delivery milestone schedule.",
      "Record final approval decision and export the procurement report.",
    ],
  };
}

export async function generateSupplierRecommendation(params: {
  userId: string;
  purchaseRequest: PurchaseRequest;
  summary: DeterministicComparisonSummary;
  riskFindings: RiskFinding[];
}): Promise<Omit<Recommendation, "id" | "owner_id" | "comparison_id" | "created_at">> {
  if (!isGeminiConfigured()) {
    return buildDeterministicRecommendation(params.summary, params.riskFindings);
  }

  const prompt = `You are a senior procurement advisor.
Based on the deterministic comparison summary and identified risk findings, recommend the best supplier and explain why.
Never alter or invent financial totals. Use only the provided numbers.

Purchase Request:
${JSON.stringify({
  title: params.purchaseRequest.title,
  budget_amount: params.purchaseRequest.budget_amount,
  currency: params.purchaseRequest.currency,
  required_quantity: params.purchaseRequest.required_quantity,
})}

Deterministic Summary:
${JSON.stringify(params.summary)}

Risk Findings:
${JSON.stringify(params.riskFindings)}

Return JSON matching:
{
  "recommended_quotation_id": string | null,
  "recommended_supplier_name": string,
  "overall_score": number (0-100),
  "rationale": string,
  "cost_savings_estimate": number | null,
  "key_trade_offs": string[],
  "next_steps": string[]
}`;

  const parsed = await generateStructuredJson({
    userId: params.userId,
    operation: "generate_recommendation",
    prompt,
    validate: (raw) => GeminiRecommendationSchema.parse(raw),
  });

  const matchedRow = params.summary.rows.find(
    (r) =>
      r.quotation_id === parsed.recommended_quotation_id ||
      r.supplier_name.toLowerCase() === parsed.recommended_supplier_name.toLowerCase()
  );

  return {
    recommended_supplier_id: matchedRow?.supplier_id ?? null,
    recommended_quotation_id: matchedRow?.quotation_id ?? parsed.recommended_quotation_id ?? null,
    recommended_supplier_name: matchedRow?.supplier_name ?? parsed.recommended_supplier_name,
    overall_score: parsed.overall_score,
    rationale: parsed.rationale,
    cost_savings_estimate: parsed.cost_savings_estimate ?? null,
    key_trade_offs: parsed.key_trade_offs,
    next_steps: parsed.next_steps,
  };
}
