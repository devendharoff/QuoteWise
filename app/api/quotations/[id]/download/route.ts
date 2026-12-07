import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getQuotationDocumentById, getQuotationFileBuffer } from "@/lib/data/repository";
import { verifyDemoSignedToken } from "@/lib/demo/store";
import { sanitizeFileName } from "@/lib/security/file-validation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { notFoundResponse, unauthorizedResponse } from "@/lib/api/responses";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") ?? "";
  const isDownload = searchParams.get("download") === "1";

  if (!isSupabaseConfigured() || user.isDemo) {
    if (!verifyDemoSignedToken(token, id, user.id)) {
      return NextResponse.json(
        { error: "Invalid or expired signed URL token." },
        { status: 403 }
      );
    }
  }

  const existing = await getQuotationDocumentById(user.id, id);
  if (!existing) return notFoundResponse("Quotation document not found");

  const buffer = await getQuotationFileBuffer(user.id, existing.document);
  if (!buffer) return notFoundResponse("File bytes not found");

  const safeName = sanitizeFileName(existing.document.file_name);
  const disposition = isDownload ? "attachment" : "inline";
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": existing.document.mime_type || "application/octet-stream",
      "Content-Disposition": `${disposition}; filename="${safeName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
