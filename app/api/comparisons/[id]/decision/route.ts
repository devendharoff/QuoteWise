import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getComparisonBundle, saveFinalDecision } from "@/lib/data/repository";
import { SaveFinalDecisionSchema } from "@/lib/types/domain";
import {
  badRequestResponse,
  handleApiError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/api/responses";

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

    const body = await request.json();
    const parsed = SaveFinalDecisionSchema.parse(body);

    const matchedRow = bundle.comparison.deterministic_summary.rows.find(
      (r) => r.quotation_id === parsed.selected_quotation_id
    );
    if (!matchedRow) {
      return badRequestResponse("Selected quotation does not belong to this comparison.");
    }

    // Use server-verified supplier and deterministic landed cost instead of trusting client totals
    const saved = await saveFinalDecision(user.id, id, {
      purchase_request_id: bundle.comparison.purchase_request_id,
      selected_supplier_id: matchedRow.supplier_id,
      selected_quotation_id: matchedRow.quotation_id,
      selected_supplier_name: matchedRow.supplier_name,
      final_agreed_amount: matchedRow.computed_total,
      currency: matchedRow.currency,
      decision_notes: parsed.decision_notes,
      approved_by: parsed.approved_by,
    });

    return NextResponse.json({ data: saved });
  } catch (err) {
    return handleApiError(err);
  }
}
