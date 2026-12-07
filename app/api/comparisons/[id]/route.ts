import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getComparisonBundle, getPurchaseRequestById } from "@/lib/data/repository";
import { handleApiError, notFoundResponse, unauthorizedResponse } from "@/lib/api/responses";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const bundle = await getComparisonBundle(user.id, id);
    if (!bundle) return notFoundResponse("Comparison not found");

    const purchaseRequest = await getPurchaseRequestById(
      user.id,
      bundle.comparison.purchase_request_id
    );

    return NextResponse.json({
      data: {
        ...bundle,
        purchaseRequest,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
