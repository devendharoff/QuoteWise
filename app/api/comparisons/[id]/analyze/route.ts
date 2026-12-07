import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getComparisonBundle,
  getPurchaseRequestById,
  saveRiskFindings,
} from "@/lib/data/repository";
import { analyzeComparisonRisks } from "@/lib/ai/analyze-risks";
import { handleApiError, notFoundResponse, unauthorizedResponse } from "@/lib/api/responses";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const bundle = await getComparisonBundle(user.id, id);
    if (!bundle) return notFoundResponse("Comparison not found");

    const pr = await getPurchaseRequestById(user.id, bundle.comparison.purchase_request_id);
    if (!pr) return notFoundResponse("Purchase request not found");

    const analysis = await analyzeComparisonRisks({
      userId: user.id,
      purchaseRequest: pr,
      summary: bundle.comparison.deterministic_summary,
    });

    const savedFindings = await saveRiskFindings(
      user.id,
      id,
      analysis.findings,
      analysis.specComparisonNotes
    );

    return NextResponse.json({
      data: {
        spec_comparison_notes: analysis.specComparisonNotes,
        findings: savedFindings,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
