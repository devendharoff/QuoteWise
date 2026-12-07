import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  deleteQuotationDocument,
  getQuotationDocumentById,
  getSignedQuotationUrl,
  replaceQuotationFile,
  upsertExtractedQuote,
} from "@/lib/data/repository";
import { recalculateQuoteTotals } from "@/lib/comparison/calculator";
import { validateUploadedFile } from "@/lib/security/file-validation";
import { UpdateExtractedQuoteSchema } from "@/lib/types/domain";
import {
  badRequestResponse,
  handleApiError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/api/responses";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const result = await getQuotationDocumentById(user.id, id);
    if (!result) return notFoundResponse("Quotation document not found");

    const [previewUrl, downloadUrl] = await Promise.all([
      getSignedQuotationUrl(user.id, result.document, false),
      getSignedQuotationUrl(user.id, result.document, true),
    ]);

    return NextResponse.json({
      data: {
        ...result,
        previewUrl,
        downloadUrl,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const existing = await getQuotationDocumentById(user.id, id);
    if (!existing) return notFoundResponse("Quotation document not found");

    const body = await request.json();
    const parsed = UpdateExtractedQuoteSchema.parse(body);

    const calc = recalculateQuoteTotals({
      line_items: parsed.line_items,
      tax_amount: parsed.tax_amount,
      shipping_cost: parsed.shipping_cost,
      other_charges: parsed.other_charges,
    });

    const updated = await upsertExtractedQuote(user.id, id, {
      quote_number: parsed.quote_number ?? null,
      quote_date: parsed.quote_date ?? null,
      validity_date: parsed.validity_date ?? null,
      currency: parsed.currency,
      line_items: calc.line_items,
      subtotal: calc.subtotal,
      tax_amount: calc.tax_amount,
      shipping_cost: calc.shipping_cost,
      other_charges: calc.other_charges,
      total_amount: calc.total_amount,
      delivery_days: parsed.delivery_days ?? null,
      payment_terms: parsed.payment_terms ?? null,
      warranty_terms: parsed.warranty_terms ?? null,
      notes: parsed.notes ?? null,
      confidence_score: existing.extractedQuote?.confidence_score ?? 1,
      verified_by_user: parsed.verified_by_user ?? true,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return badRequestResponse("Replacement file is required.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadedFile(file.name, file.type, buffer);
    if (!validation.ok) {
      return badRequestResponse(validation.error);
    }

    const updated = await replaceQuotationFile({
      ownerId: user.id,
      documentId: id,
      fileName: file.name,
      fileType: validation.data.fileType,
      mimeType: validation.data.mimeType,
      fileSize: validation.data.fileSize,
      sha256Hash: validation.data.sha256Hash,
      buffer,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const { id } = await context.params;
    const deleted = await deleteQuotationDocument(user.id, id);
    if (!deleted) return notFoundResponse("Quotation document not found");

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
