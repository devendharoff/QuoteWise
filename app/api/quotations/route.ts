import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listQuotationDocuments } from "@/lib/data/repository";
import { handleApiError, unauthorizedResponse } from "@/lib/api/responses";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const docs = await listQuotationDocuments(user.id, {
      purchaseRequestId: searchParams.get("purchaseRequestId") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      fileType: searchParams.get("fileType") || undefined,
      search: searchParams.get("search") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
    });

    return NextResponse.json({ data: docs });
  } catch (err) {
    return handleApiError(err);
  }
}
