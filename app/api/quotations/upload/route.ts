import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  createQuotationDocumentWithUpload,
  findDuplicateQuotationByHash,
  findOrCreateSupplier,
  getPurchaseRequestById,
  listSuppliers,
} from "@/lib/data/repository";
import { validateUploadedFile } from "@/lib/security/file-validation";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logSecureEvent } from "@/lib/security/logger";
import {
  badRequestResponse,
  handleApiError,
  notFoundResponse,
  unauthorizedResponse,
} from "@/lib/api/responses";

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const rl = checkRateLimit(`upload:${user.id}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const purchaseRequestId = String(
      formData.get("purchase_request_id") ?? formData.get("purchaseRequestId") ?? ""
    ).trim();
    const supplierIdInput = String(
      formData.get("supplier_id") ?? formData.get("supplierId") ?? ""
    ).trim();
    const supplierNameInput = String(
      formData.get("supplier_name") ?? formData.get("supplierName") ?? ""
    ).trim();

    if (!purchaseRequestId) {
      return badRequestResponse("purchase_request_id is required.");
    }

    const pr = await getPurchaseRequestById(user.id, purchaseRequestId);
    if (!pr) {
      return notFoundResponse("Purchase request not found.");
    }

    if (!supplierIdInput && !supplierNameInput) {
      return badRequestResponse("Either supplier_id or supplier_name is required.");
    }

    let resolvedSupplierId = supplierIdInput;
    let resolvedSupplierName = supplierNameInput;

    if (!resolvedSupplierId && supplierNameInput) {
      const supplier = await findOrCreateSupplier(user.id, supplierNameInput);
      resolvedSupplierId = supplier.id;
      resolvedSupplierName = supplier.name;
    } else if (resolvedSupplierId) {
      const ownedSuppliers = await listSuppliers(user.id);
      const match = ownedSuppliers.find((s) => s.id === resolvedSupplierId);
      if (!match) {
        return notFoundResponse("Supplier not found.");
      }
      resolvedSupplierName = match.name;
    }

    const files = formData
      .getAll("files")
      .concat(formData.getAll("file"))
      .filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return badRequestResponse("At least one quotation file is required.");
    }
    if (files.length > 10) {
      return badRequestResponse("Maximum 10 quotation files allowed per upload.");
    }

    const uploaded = [];
    const errors: Array<{ fileName: string; error: string }> = [];

    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const validation = validateUploadedFile(file.name, file.type, buffer);
      if (!validation.ok) {
        errors.push({ fileName: file.name, error: validation.error });
        continue;
      }

      const duplicate = await findDuplicateQuotationByHash(
        user.id,
        purchaseRequestId,
        validation.data.sha256Hash
      );
      if (duplicate) {
        errors.push({
          fileName: file.name,
          error: `Duplicate file detected (already uploaded as "${duplicate.file_name}").`,
        });
        continue;
      }

      const doc = await createQuotationDocumentWithUpload({
        ownerId: user.id,
        purchaseRequestId,
        supplierId: resolvedSupplierId,
        fileName: validation.data.sanitizedFileName,
        fileType: validation.data.fileType,
        mimeType: validation.data.mimeType,
        fileSize: validation.data.fileSize,
        sha256Hash: validation.data.sha256Hash,
        buffer,
      });

      logSecureEvent("info", "quotation_uploaded", {
        documentId: doc.id,
        fileType: doc.file_type,
        fileSize: doc.file_size,
      });

      uploaded.push({
        ...doc,
        supplier_name: resolvedSupplierName || doc.supplier_name,
        purchase_request_title: pr.title,
        purchase_request_code: pr.reference_code,
      });
    }

    if (uploaded.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { error: errors[0].error, errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { data: uploaded, errors },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
