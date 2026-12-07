import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getComparisonBundle, getPurchaseRequestById } from "@/lib/data/repository";
import { handleApiError, notFoundResponse, unauthorizedResponse } from "@/lib/api/responses";
import { buildSimplePdfBuffer } from "@/lib/reports/pdf-generator";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const bundle = await getComparisonBundle(user.id, id);
    if (!bundle) return notFoundResponse("Comparison not found");

    const pr = await getPurchaseRequestById(user.id, bundle.comparison.purchase_request_id);
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "markdown";

    const summary = bundle.comparison.deterministic_summary;
    const generatedAt = new Date().toISOString();

    if (format === "json") {
      return NextResponse.json({
        data: {
          generatedAt,
          purchaseRequest: pr,
          comparison: bundle.comparison,
          riskFindings: bundle.riskFindings,
          recommendation: bundle.recommendation,
          finalDecision: bundle.decision,
        },
      });
    }

    if (format === "csv") {
      const csvRows = [
        [
          "Supplier",
          "Currency",
          "Subtotal",
          "Tax",
          "Shipping",
          "Other Charges",
          "Computed Total",
          "Quoted Qty",
          "Required Qty",
          "Delivery Days",
          "Payment Terms",
          "Warranty Terms",
        ].join(","),
        ...summary.rows.map((r) =>
          [
            `"${r.supplier_name.replace(/"/g, '""')}"`,
            r.currency,
            r.subtotal.toFixed(2),
            r.tax_amount.toFixed(2),
            r.shipping_cost.toFixed(2),
            r.other_charges.toFixed(2),
            r.computed_total.toFixed(2),
            r.total_quantity,
            r.required_quantity,
            r.delivery_days ?? "",
            `"${(r.payment_terms ?? "N/A").replace(/"/g, '""')}"`,
            `"${(r.warranty_terms ?? "N/A").replace(/"/g, '""')}"`,
          ].join(",")
        ),
      ].join("\n");

      return new NextResponse(csvRows, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="quotewise-report-${id.slice(0, 8)}.csv"`,
        },
      });
    }

    const lines: string[] = [
      `# QuoteWise Procurement Decision Report`,
      ``,
      `**Comparison:** ${bundle.comparison.title}`,
      `**Purchase Request:** ${pr?.title ?? summary.purchase_request_title} (${pr?.reference_code ?? summary.purchase_request_id})`,
      `**Generated At:** ${generatedAt}`,
      `**Currency:** ${summary.currency}`,
      `**Required Quantity:** ${summary.required_quantity}`,
      `**Budget:** ${summary.budget_amount != null ? `${summary.currency} ${summary.budget_amount.toLocaleString()}` : "Not specified"}`,
      ``,
      `---`,
      ``,
      `## 1. Supplier Quotation Comparison (Deterministic Calculations)`,
      ``,
      `| Supplier | Subtotal | Tax | Shipping | Other | Computed Total | Qty | Delivery | Payment Terms |`,
      `|---|---:|---:|---:|---:|---:|---:|---:|---|`,
      ...summary.rows.map(
        (r) =>
          `| ${r.supplier_name} | ${r.subtotal.toFixed(2)} | ${r.tax_amount.toFixed(2)} | ${r.shipping_cost.toFixed(2)} | ${r.other_charges.toFixed(2)} | **${r.computed_total.toFixed(2)}** | ${r.total_quantity}/${r.required_quantity} | ${r.delivery_days != null ? `${r.delivery_days}d` : "N/A"} | ${r.payment_terms ?? "N/A"} |`
      ),
      ``,
      `- **Lowest Quote:** ${summary.lowest_total_supplier ?? "N/A"} (${summary.currency} ${summary.lowest_total_amount.toLocaleString()})`,
      `- **Price Spread:** ${summary.currency} ${summary.spread_amount.toLocaleString()} (${summary.spread_pct}%)`,
      `- **Fastest Delivery:** ${summary.fastest_delivery_supplier ?? "N/A"} (${summary.fastest_delivery_days != null ? `${summary.fastest_delivery_days} days` : "N/A"})`,
      ``,
      `## 2. Risk Analysis`,
      ``,
      bundle.comparison.spec_comparison_notes
        ? `> ${bundle.comparison.spec_comparison_notes}\n`
        : "",
      ...(bundle.riskFindings.length > 0
        ? bundle.riskFindings.map(
            (r) =>
              `- **[${r.severity.toUpperCase()}] ${r.supplier_name} — ${r.title}** (${r.category}): ${r.description} *Mitigation:* ${r.mitigation}`
          )
        : ["- No risk findings recorded."]),
      ``,
      `## 3. AI Recommendation`,
      ``,
      ...(bundle.recommendation
        ? [
            `- **Recommended Supplier:** ${bundle.recommendation.recommended_supplier_name}`,
            `- **Overall Score:** ${bundle.recommendation.overall_score}/100`,
            `- **Estimated Savings:** ${bundle.recommendation.cost_savings_estimate != null ? `${summary.currency} ${bundle.recommendation.cost_savings_estimate.toLocaleString()}` : "N/A"}`,
            `- **Rationale:** ${bundle.recommendation.rationale}`,
          ]
        : ["- Recommendation not yet generated."]),
      ``,
      `## 4. Final Approval Decision`,
      ``,
      ...(bundle.decision
        ? [
            `- **Selected Supplier:** ${bundle.decision.selected_supplier_name}`,
            `- **Agreed Amount:** ${bundle.decision.currency} ${bundle.decision.final_agreed_amount.toLocaleString()}`,
            `- **Approved By:** ${bundle.decision.approved_by}`,
            `- **Approved At:** ${bundle.decision.approved_at}`,
            `- **Decision Notes:** ${bundle.decision.decision_notes}`,
          ]
        : ["- Final decision pending."]),
    ];

    const markdown = lines.filter((l) => l !== undefined).join("\n");

    if (format === "pdf") {
      const pdfLines = [
        "QuoteWise Procurement Decision Report",
        `Comparison: ${bundle.comparison.title}`,
        `Purchase Request: ${pr?.title ?? summary.purchase_request_title} (${pr?.reference_code ?? summary.purchase_request_id})`,
        `Generated: ${new Date(generatedAt).toLocaleString()} | Currency: ${summary.currency} | Qty: ${summary.required_quantity}`,
        `Budget: ${summary.budget_amount != null ? `${summary.currency} ${summary.budget_amount.toLocaleString("en-IN")}` : "Not specified"}`,
        "--------------------------------------------------------------------------------",
        "## 1. Supplier Comparison Summary",
        ...summary.rows.map(
          (r) =>
            `- ${r.supplier_name}: Base ${r.currency} ${r.subtotal.toLocaleString("en-IN")} | Tax ${r.tax_amount.toLocaleString("en-IN")} | Addl ${(r.shipping_cost + r.other_charges).toLocaleString("en-IN")} | TOTAL ${r.currency} ${r.computed_total.toLocaleString("en-IN")} | ${r.delivery_days ?? "N/A"}d | ${r.payment_terms ?? "N/A"}`
        ),
        `Lowest Quote: ${summary.lowest_total_supplier ?? "N/A"} (${summary.currency} ${summary.lowest_total_amount.toLocaleString("en-IN")})`,
        `Spread: ${summary.currency} ${summary.spread_amount.toLocaleString("en-IN")} (${summary.spread_pct}%)`,
        "--------------------------------------------------------------------------------",
        "## 2. AI Risk Analysis",
        ...(bundle.riskFindings.length > 0
          ? bundle.riskFindings.map(
              (r) => `[${r.severity.toUpperCase()}] ${r.supplier_name} - ${r.title}: ${r.description}`
            )
          : ["No risk findings recorded."]),
        "--------------------------------------------------------------------------------",
        "## 3. Executive Recommendation",
        ...(bundle.recommendation
          ? [
              `Recommended Supplier: ${bundle.recommendation.recommended_supplier_name} (Score: ${bundle.recommendation.overall_score}/100)`,
              `Rationale: ${bundle.recommendation.rationale}`,
            ]
          : ["Recommendation not yet generated."]),
        "--------------------------------------------------------------------------------",
        "## 4. Final Approval Decision",
        ...(bundle.decision
          ? [
              `Selected Supplier: ${bundle.decision.selected_supplier_name} (${bundle.decision.currency} ${bundle.decision.final_agreed_amount.toLocaleString("en-IN")})`,
              `Approved By: ${bundle.decision.approved_by} | Notes: ${bundle.decision.decision_notes}`,
            ]
          : ["Final decision pending."]),
      ];

      const pdfBuffer = buildSimplePdfBuffer(pdfLines);
      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="quotewise-report-${id.slice(0, 8)}.pdf"`,
        },
      });
    }

    return new NextResponse(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="quotewise-report-${id.slice(0, 8)}.md"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
