import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getComparisonBundle,
  getPurchaseRequestById,
  saveRecommendation,
} from "@/lib/data/repository";
import { generateSupplierRecommendation } from "@/lib/ai/generate-recommendation";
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

    const rec = await generateSupplierRecommendation({
      userId: user.id,
      purchaseRequest: pr,
      summary: bundle.comparison.deterministic_summary,
      riskFindings: bundle.riskFindings,
    });

    const saved = await saveRecommendation(user.id, id, rec);
    return NextResponse.json({ data: saved });
  } catch (err) {
    return handleApiError(err);
  }
}
