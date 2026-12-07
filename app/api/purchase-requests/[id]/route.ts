import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getPurchaseRequestById,
  listComparisons,
  listQuotationDocuments,
} from "@/lib/data/repository";
import { handleApiError, notFoundResponse, unauthorizedResponse } from "@/lib/api/responses";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const pr = await getPurchaseRequestById(user.id, id);
    if (!pr) return notFoundResponse("Purchase request not found");

    const [quotations, allComparisons] = await Promise.all([
      listQuotationDocuments(user.id, { purchaseRequestId: id }),
      listComparisons(user.id),
    ]);

    const comparisons = allComparisons.filter((c) => c.purchase_request_id === id);

    return NextResponse.json({
      data: {
        purchaseRequest: pr,
        quotations,
        comparisons,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
