import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  createComparisonResult,
  getPurchaseRequestById,
  getQuotationDocumentById,
  listComparisons,
} from "@/lib/data/repository";
import { buildDeterministicComparison } from "@/lib/comparison/calculator";
import { CreateComparisonSchema, type ExtractedQuote, type QuotationDocument } from "@/lib/types/domain";
import {
  badRequestResponse,
  handleApiError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/api/responses";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const comparisons = await listComparisons(user.id);
    return NextResponse.json({ data: comparisons });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const body = await request.json();
    const parsed = CreateComparisonSchema.parse(body);

    const pr = await getPurchaseRequestById(user.id, parsed.purchase_request_id);
    if (!pr) return notFoundResponse("Purchase request not found");

    const entries: Array<{ document: QuotationDocument; quote: ExtractedQuote }> = [];
    for (const qId of parsed.quotation_ids) {
      const found = await getQuotationDocumentById(user.id, qId);
      if (!found) {
        return badRequestResponse(`Quotation ${qId} not found.`);
      }
      if (found.document.purchase_request_id !== pr.id) {
        return badRequestResponse(
          `Quotation "${found.document.file_name}" belongs to a different purchase request.`
        );
      }
      if (!found.extractedQuote) {
        return badRequestResponse(
          `Quotation "${found.document.file_name}" has not been extracted yet. Run extraction first.`
        );
      }
      entries.push({ document: found.document, quote: found.extractedQuote });
    }

    const summary = buildDeterministicComparison(pr, entries);
    const title = parsed.title?.trim() || `${pr.title} — Supplier Comparison`;

    const created = await createComparisonResult(user.id, {
      purchase_request_id: pr.id,
      title,
      quotation_ids: parsed.quotation_ids,
      deterministic_summary: summary,
      spec_comparison_notes: null,
      status: "created",
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
