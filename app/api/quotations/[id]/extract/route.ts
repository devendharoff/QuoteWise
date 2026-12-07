import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  getQuotationDocumentById,
  getQuotationFileBuffer,
  updateQuotationStatus,
  upsertExtractedQuote,
} from "@/lib/data/repository";
import { extractQuotationFromDocument } from "@/lib/ai/extract-quotation";
import { logSecureEvent } from "@/lib/security/logger";
import {
  handleApiError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/api/responses";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let docId = "";
  let ownerId = "";

  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();
    ownerId = user.id;

    const { id } = await context.params;
    docId = id;

    const existing = await getQuotationDocumentById(user.id, id);
    if (!existing) return notFoundResponse("Quotation document not found");

    await updateQuotationStatus(user.id, id, "Processing", null);

    const buffer = await getQuotationFileBuffer(user.id, existing.document);
    if (!buffer) {
      await updateQuotationStatus(
        user.id,
        id,
        "Failed",
        "Stored quotation file could not be retrieved."
      );
      return NextResponse.json(
        { error: "Stored quotation file could not be retrieved." },
        { status: 500 }
      );
    }

    const extracted = await extractQuotationFromDocument({
      userId: user.id,
      document: existing.document,
      fileBuffer: buffer,
    });

    const savedQuote = await upsertExtractedQuote(user.id, id, extracted);
    await updateQuotationStatus(user.id, id, "Completed", null);

    logSecureEvent("info", "quotation_extraction_completed", {
      documentId: id,
      lineItemsCount: savedQuote.line_items.length,
    });

    return NextResponse.json({
      data: {
        status: "Completed",
        extractedQuote: savedQuote,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Extraction failed";
    if (ownerId && docId) {
      await updateQuotationStatus(ownerId, docId, "Failed", msg);
    }
    logSecureEvent("error", "quotation_extraction_failed", {
      documentId: docId,
      error: msg,
    });
    return handleApiError(err);
  }
}
