import crypto from "crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, QUOTATION_BUCKET } from "@/lib/supabase/config";
import {
  createDemoSignedToken,
  deleteDemoFile,
  readDemoFile,
  readDemoStore,
  saveDemoFile,
  writeDemoStore,
} from "@/lib/demo/store";
const DEMO_OWNER_ID = "00000000-0000-4000-8000-000000000001";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function useDemoStoreForOwner(ownerId?: string): boolean {
  if (!isSupabaseConfigured()) return true;
  if (!ownerId || ownerId === DEMO_OWNER_ID) return true;
  // Clerk user IDs (e.g. "user_...") are not PostgreSQL UUIDs; route to local store
  if (!UUID_REGEX.test(ownerId)) return true;
  return false;
}

function matchesDemoOwner(recordOwnerId: string, ownerId: string): boolean {
  if (recordOwnerId === ownerId) return true;
  return !UUID_REGEX.test(ownerId) && recordOwnerId === DEMO_OWNER_ID;
}

async function getSupabaseClient() {
  return createSupabaseAdminClient() ?? (await createSupabaseServerClient());
}

import type {
  AllowedFileType,
  ComparisonResult,
  ExtractedQuote,
  FinalDecision,
  ProcessingStatus,
  PurchaseRequest,
  QuotationDocument,
  Recommendation,
  RiskFinding,
  Supplier,
} from "@/lib/types/domain";

export async function listPurchaseRequests(ownerId: string): Promise<PurchaseRequest[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.purchase_requests
      .filter((pr) => matchesDemoOwner(pr.owner_id, ownerId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as PurchaseRequest[];
}

export async function getPurchaseRequestById(
  ownerId: string,
  id: string
): Promise<PurchaseRequest | null> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.purchase_requests.find((pr) => pr.id === id && matchesDemoOwner(pr.owner_id, ownerId)) ?? null;
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("id", id)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as PurchaseRequest | null) ?? null;
}

export async function createPurchaseRequest(
  ownerId: string,
  input: Omit<PurchaseRequest, "id" | "owner_id" | "created_at" | "updated_at" | "status">
): Promise<PurchaseRequest> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const pr: PurchaseRequest = {
      id: `pr-${crypto.randomUUID()}`,
      owner_id: ownerId,
      ...input,
      status: "collecting_quotes",
      created_at: now,
      updated_at: now,
    };
    store.purchase_requests.unshift(pr);
    writeDemoStore(store);
    return pr;
  }
  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("purchase_requests")
    .insert({
      owner_id: ownerId,
      ...input,
      status: "collecting_quotes",
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PurchaseRequest;
}

export async function listSuppliers(ownerId: string): Promise<Supplier[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.suppliers
      .filter((s) => matchesDemoOwner(s.owner_id, ownerId))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("suppliers")
    .select("*")
    .eq("owner_id", ownerId)
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Supplier[];
}

export async function findOrCreateSupplier(
  ownerId: string,
  name: string,
  extra?: Partial<Pick<Supplier, "contact_email" | "contact_name" | "country">>
): Promise<Supplier> {
  const trimmed = name.trim();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const existing = store.suppliers.find(
      (s) => matchesDemoOwner(s.owner_id, ownerId) && s.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) return existing;
    const now = new Date().toISOString();
    const sup: Supplier = {
      id: `sup-${crypto.randomUUID()}`,
      owner_id: ownerId,
      name: trimmed,
      contact_name: extra?.contact_name ?? null,
      contact_email: extra?.contact_email ?? null,
      contact_phone: null,
      country: extra?.country ?? null,
      payment_terms_default: null,
      rating: null,
      created_at: now,
      updated_at: now,
    };
    store.suppliers.push(sup);
    writeDemoStore(store);
    return sup;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data: existing } = await supabase
    .from("suppliers")
    .select("*")
    .eq("owner_id", ownerId)
    .ilike("name", trimmed)
    .maybeSingle();
  if (existing) return existing as Supplier;

  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      owner_id: ownerId,
      name: trimmed,
      contact_name: extra?.contact_name ?? null,
      contact_email: extra?.contact_email ?? null,
      country: extra?.country ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Supplier;
}

export async function listQuotationDocuments(
  ownerId: string,
  filters?: {
    purchaseRequestId?: string;
    supplierId?: string;
    fileType?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
  }
): Promise<QuotationDocument[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const suppliersMap = new Map(store.suppliers.map((s) => [s.id, s]));
    const prMap = new Map(store.purchase_requests.map((p) => [p.id, p]));
    let docs = store.quotation_documents
      .filter((d) => matchesDemoOwner(d.owner_id, ownerId))
      .map((d) => ({
        ...d,
        supplier_name: suppliersMap.get(d.supplier_id)?.name ?? "Unknown Supplier",
        purchase_request_title: prMap.get(d.purchase_request_id)?.title ?? "Unknown PR",
        purchase_request_code: prMap.get(d.purchase_request_id)?.reference_code ?? "",
      }));

    if (filters?.purchaseRequestId) {
      docs = docs.filter((d) => d.purchase_request_id === filters.purchaseRequestId);
    }
    if (filters?.supplierId) {
      docs = docs.filter((d) => d.supplier_id === filters.supplierId);
    }
    if (filters?.fileType) {
      docs = docs.filter((d) => d.file_type === filters.fileType);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      docs = docs.filter(
        (d) =>
          d.file_name.toLowerCase().includes(q) ||
          (d.supplier_name ?? "").toLowerCase().includes(q) ||
          (d.purchase_request_title ?? "").toLowerCase().includes(q)
      );
    }
    if (filters?.dateFrom) {
      docs = docs.filter((d) => d.uploaded_at >= filters.dateFrom!);
    }
    if (filters?.dateTo) {
      docs = docs.filter((d) => d.uploaded_at <= `${filters.dateTo!}T23:59:59.999Z`);
    }
    return docs.sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
  }

  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  let query = supabase
    .from("quotation_documents")
    .select(
      `*, suppliers(name), purchase_requests(title, reference_code)`
    )
    .eq("owner_id", ownerId)
    .order("uploaded_at", { ascending: false });

  if (filters?.purchaseRequestId) {
    query = query.eq("purchase_request_id", filters.purchaseRequestId);
  }
  if (filters?.supplierId) {
    query = query.eq("supplier_id", filters.supplierId);
  }
  if (filters?.fileType) {
    query = query.eq("file_type", filters.fileType);
  }
  if (filters?.dateFrom) {
    query = query.gte("uploaded_at", filters.dateFrom);
  }
  if (filters?.dateTo) {
    query = query.lte("uploaded_at", `${filters.dateTo}T23:59:59.999Z`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let mapped = (data ?? []).map((row: Record<string, unknown>) => {
    const sup = row.suppliers as { name?: string } | null;
    const pr = row.purchase_requests as { title?: string; reference_code?: string } | null;
    return {
      ...(row as unknown as QuotationDocument),
      supplier_name: sup?.name ?? "Unknown Supplier",
      purchase_request_title: pr?.title ?? "Unknown PR",
      purchase_request_code: pr?.reference_code ?? "",
    };
  });

  if (filters?.search) {
    const q = filters.search.toLowerCase();
    mapped = mapped.filter(
      (d) =>
        d.file_name.toLowerCase().includes(q) ||
        (d.supplier_name ?? "").toLowerCase().includes(q) ||
        (d.purchase_request_title ?? "").toLowerCase().includes(q)
    );
  }
  return mapped;
}

export async function getQuotationDocumentById(
  ownerId: string,
  id: string
): Promise<{ document: QuotationDocument; extractedQuote: ExtractedQuote | null } | null> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const doc = store.quotation_documents.find((d) => d.id === id && matchesDemoOwner(d.owner_id, ownerId));
    if (!doc) return null;
    const sup = store.suppliers.find((s) => s.id === doc.supplier_id);
    const pr = store.purchase_requests.find((p) => p.id === doc.purchase_request_id);
    const extractedQuote =
      store.extracted_quotes.find(
        (eq) => eq.quotation_document_id === id && matchesDemoOwner(eq.owner_id, ownerId)
      ) ?? null;
    return {
      document: {
        ...doc,
        supplier_name: sup?.name ?? "Unknown Supplier",
        purchase_request_title: pr?.title ?? "Unknown PR",
        purchase_request_code: pr?.reference_code ?? "",
      },
      extractedQuote,
    };
  }

  const supabase = await getSupabaseClient();
  if (!supabase) return null;
  const { data: doc, error } = await supabase
    .from("quotation_documents")
    .select(`*, suppliers(name), purchase_requests(title, reference_code)`)
    .eq("id", id)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!doc) return null;

  const { data: eq } = await supabase
    .from("extracted_quotes")
    .select("*")
    .eq("quotation_document_id", id)
    .eq("owner_id", ownerId)
    .maybeSingle();

  const row = doc as Record<string, unknown>;
  const sup = row.suppliers as { name?: string } | null;
  const pr = row.purchase_requests as { title?: string; reference_code?: string } | null;

  return {
    document: {
      ...(row as unknown as QuotationDocument),
      supplier_name: sup?.name ?? "Unknown Supplier",
      purchase_request_title: pr?.title ?? "Unknown PR",
      purchase_request_code: pr?.reference_code ?? "",
    },
    extractedQuote: (eq as ExtractedQuote | null) ?? null,
  };
}

export async function findDuplicateQuotationByHash(
  ownerId: string,
  purchaseRequestId: string,
  sha256Hash: string
): Promise<QuotationDocument | null> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return (
      store.quotation_documents.find(
        (d) =>
          matchesDemoOwner(d.owner_id, ownerId) &&
          d.purchase_request_id === purchaseRequestId &&
          d.sha256_hash === sha256Hash
      ) ?? null
    );
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("quotation_documents")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("purchase_request_id", purchaseRequestId)
    .eq("sha256_hash", sha256Hash)
    .maybeSingle();
  return (data as QuotationDocument | null) ?? null;
}

export async function createQuotationDocumentWithUpload(params: {
  ownerId: string;
  purchaseRequestId: string;
  supplierId: string;
  fileName: string;
  fileType: AllowedFileType;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
  buffer: Buffer;
}): Promise<QuotationDocument> {
  const docId = crypto.randomUUID();
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${params.ownerId}/${params.purchaseRequestId}/${docId}-${safeName}`;
  const now = new Date().toISOString();

  if (useDemoStoreForOwner(params.ownerId)) {
    saveDemoFile(storagePath, params.buffer);
    const store = readDemoStore();
    const doc: QuotationDocument = {
      id: docId,
      owner_id: params.ownerId,
      purchase_request_id: params.purchaseRequestId,
      supplier_id: params.supplierId,
      file_name: params.fileName,
      file_type: params.fileType,
      mime_type: params.mimeType,
      file_size: params.fileSize,
      storage_path: storagePath,
      sha256_hash: params.sha256Hash,
      processing_status: "Uploaded",
      extraction_error: null,
      version: 1,
      uploaded_at: now,
      updated_at: now,
    };
    store.quotation_documents.unshift(doc);
    writeDemoStore(store);
    return doc;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");

  const { error: uploadError } = await supabase.storage
    .from(QUOTATION_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });
  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data, error: dbError } = await supabase
    .from("quotation_documents")
    .insert({
      id: docId,
      owner_id: params.ownerId,
      purchase_request_id: params.purchaseRequestId,
      supplier_id: params.supplierId,
      file_name: params.fileName,
      file_type: params.fileType,
      mime_type: params.mimeType,
      file_size: params.fileSize,
      storage_path: storagePath,
      sha256_hash: params.sha256Hash,
      processing_status: "Uploaded",
    })
    .select()
    .single();

  if (dbError) {
    await supabase.storage.from(QUOTATION_BUCKET).remove([storagePath]);
    throw new Error(`Metadata save failed: ${dbError.message}`);
  }

  return data as QuotationDocument;
}

export async function replaceQuotationFile(params: {
  ownerId: string;
  documentId: string;
  fileName: string;
  fileType: AllowedFileType;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
  buffer: Buffer;
}): Promise<QuotationDocument> {
  const existing = await getQuotationDocumentById(params.ownerId, params.documentId);
  if (!existing) {
    throw new Error("Quotation document not found");
  }
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const newPath = `${params.ownerId}/${existing.document.purchase_request_id}/${params.documentId}-v${existing.document.version + 1}-${safeName}`;
  const now = new Date().toISOString();

  if (useDemoStoreForOwner(params.ownerId)) {
    saveDemoFile(newPath, params.buffer);
    deleteDemoFile(existing.document.storage_path);
    const store = readDemoStore();
    const idx = store.quotation_documents.findIndex(
      (d) => d.id === params.documentId && matchesDemoOwner(d.owner_id, params.ownerId)
    );
    if (idx === -1) throw new Error("Document not found");
    const updated: QuotationDocument = {
      ...store.quotation_documents[idx],
      file_name: params.fileName,
      file_type: params.fileType,
      mime_type: params.mimeType,
      file_size: params.fileSize,
      storage_path: newPath,
      sha256_hash: params.sha256Hash,
      processing_status: "Uploaded",
      extraction_error: null,
      version: store.quotation_documents[idx].version + 1,
      updated_at: now,
    };
    store.quotation_documents[idx] = updated;
    writeDemoStore(store);
    return updated;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");

  const { error: uploadError } = await supabase.storage
    .from(QUOTATION_BUCKET)
    .upload(newPath, params.buffer, { contentType: params.mimeType, upsert: true });
  if (uploadError) throw new Error(uploadError.message);

  const { data, error } = await supabase
    .from("quotation_documents")
    .update({
      file_name: params.fileName,
      file_type: params.fileType,
      mime_type: params.mimeType,
      file_size: params.fileSize,
      storage_path: newPath,
      sha256_hash: params.sha256Hash,
      processing_status: "Uploaded",
      extraction_error: null,
      version: existing.document.version + 1,
      updated_at: now,
    })
    .eq("id", params.documentId)
    .eq("owner_id", params.ownerId)
    .select()
    .single();
  if (error) throw new Error(error.message);

  if (existing.document.storage_path !== newPath) {
    await supabase.storage.from(QUOTATION_BUCKET).remove([existing.document.storage_path]);
  }
  return data as QuotationDocument;
}

export async function updateQuotationStatus(
  ownerId: string,
  documentId: string,
  status: ProcessingStatus,
  extractionError: string | null = null
): Promise<void> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const doc = store.quotation_documents.find(
      (d) => d.id === documentId && matchesDemoOwner(d.owner_id, ownerId)
    );
    if (doc) {
      doc.processing_status = status;
      doc.extraction_error = extractionError;
      doc.updated_at = now;
      writeDemoStore(store);
    }
    return;
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return;
  await supabase
    .from("quotation_documents")
    .update({
      processing_status: status,
      extraction_error: extractionError,
      updated_at: now,
    })
    .eq("id", documentId)
    .eq("owner_id", ownerId);
}

export async function deleteQuotationDocument(ownerId: string, documentId: string): Promise<boolean> {
  const existing = await getQuotationDocumentById(ownerId, documentId);
  if (!existing) return false;

  if (useDemoStoreForOwner(ownerId)) {
    deleteDemoFile(existing.document.storage_path);
    const store = readDemoStore();
    store.quotation_documents = store.quotation_documents.filter(
      (d) => !(d.id === documentId && matchesDemoOwner(d.owner_id, ownerId))
    );
    store.extracted_quotes = store.extracted_quotes.filter(
      (eq) => !(eq.quotation_document_id === documentId && matchesDemoOwner(eq.owner_id, ownerId))
    );
    writeDemoStore(store);
    return true;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) return false;
  await supabase.storage.from(QUOTATION_BUCKET).remove([existing.document.storage_path]);
  const { error } = await supabase
    .from("quotation_documents")
    .delete()
    .eq("id", documentId)
    .eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
  return true;
}

export async function getQuotationFileBuffer(
  ownerId: string,
  document: QuotationDocument
): Promise<Buffer | null> {
  if (useDemoStoreForOwner(ownerId)) {
    return readDemoFile(document.storage_path);
  }
  const admin = createSupabaseAdminClient();
  const client = admin ?? (await getSupabaseClient());
  if (!client) return null;
  const { data, error } = await client.storage
    .from(QUOTATION_BUCKET)
    .download(document.storage_path);
  if (error || !data) return null;
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function getSignedQuotationUrl(
  ownerId: string,
  document: QuotationDocument,
  download = false
): Promise<string | null> {
  if (useDemoStoreForOwner(ownerId)) {
    const token = createDemoSignedToken(document.id, ownerId, 300);
    return `/api/quotations/${document.id}/download?token=${encodeURIComponent(token)}${download ? "&download=1" : ""}`;
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from(QUOTATION_BUCKET)
    .createSignedUrl(document.storage_path, 300, {
      download: download ? document.file_name : false,
    });
  if (error || !data) return null;
  return data.signedUrl;
}

export async function upsertExtractedQuote(
  ownerId: string,
  documentId: string,
  payload: Omit<ExtractedQuote, "id" | "owner_id" | "quotation_document_id" | "extracted_at" | "updated_at">
): Promise<ExtractedQuote> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const idx = store.extracted_quotes.findIndex(
      (eq) => eq.quotation_document_id === documentId && matchesDemoOwner(eq.owner_id, ownerId)
    );
    if (idx >= 0) {
      const updated: ExtractedQuote = {
        ...store.extracted_quotes[idx],
        ...payload,
        updated_at: now,
      };
      store.extracted_quotes[idx] = updated;
      writeDemoStore(store);
      return updated;
    }
    const created: ExtractedQuote = {
      id: `eq-${crypto.randomUUID()}`,
      owner_id: ownerId,
      quotation_document_id: documentId,
      ...payload,
      extracted_at: now,
      updated_at: now,
    };
    store.extracted_quotes.push(created);
    writeDemoStore(store);
    return created;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("extracted_quotes")
    .upsert(
      {
        owner_id: ownerId,
        quotation_document_id: documentId,
        ...payload,
        updated_at: now,
      },
      { onConflict: "quotation_document_id" }
    )
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ExtractedQuote;
}

export async function listComparisons(ownerId: string): Promise<ComparisonResult[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.comparison_results
      .filter((c) => matchesDemoOwner(c.owner_id, ownerId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("comparison_results")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ComparisonResult[];
}

export async function createComparisonResult(
  ownerId: string,
  payload: Omit<ComparisonResult, "id" | "owner_id" | "created_at" | "updated_at">
): Promise<ComparisonResult> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const comp: ComparisonResult = {
      id: `cmp-${crypto.randomUUID()}`,
      owner_id: ownerId,
      ...payload,
      created_at: now,
      updated_at: now,
    };
    store.comparison_results.unshift(comp);
    const pr = store.purchase_requests.find(
      (p) => p.id === payload.purchase_request_id && matchesDemoOwner(p.owner_id, ownerId)
    );
    if (pr && pr.status === "collecting_quotes") {
      pr.status = "comparing";
      pr.updated_at = now;
    }
    writeDemoStore(store);
    return comp;
  }
  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("comparison_results")
    .insert({ owner_id: ownerId, ...payload })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ComparisonResult;
}

export async function getComparisonBundle(ownerId: string, comparisonId: string): Promise<{
  comparison: ComparisonResult;
  riskFindings: RiskFinding[];
  recommendation: Recommendation | null;
  decision: FinalDecision | null;
} | null> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    const comparison = store.comparison_results.find(
      (c) => c.id === comparisonId && matchesDemoOwner(c.owner_id, ownerId)
    );
    if (!comparison) return null;
    return {
      comparison,
      riskFindings: store.risk_findings.filter(
        (r) => r.comparison_id === comparisonId && matchesDemoOwner(r.owner_id, ownerId)
      ),
      recommendation:
        store.recommendations.find(
          (r) => r.comparison_id === comparisonId && matchesDemoOwner(r.owner_id, ownerId)
        ) ?? null,
      decision:
        store.final_decisions.find(
          (d) => d.comparison_id === comparisonId && matchesDemoOwner(d.owner_id, ownerId)
        ) ?? null,
    };
  }

  const supabase = await getSupabaseClient();
  if (!supabase) return null;
  const { data: comparison } = await supabase
    .from("comparison_results")
    .select("*")
    .eq("id", comparisonId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (!comparison) return null;

  const [{ data: risks }, { data: rec }, { data: dec }] = await Promise.all([
    supabase.from("risk_findings").select("*").eq("comparison_id", comparisonId).eq("owner_id", ownerId),
    supabase.from("recommendations").select("*").eq("comparison_id", comparisonId).eq("owner_id", ownerId).maybeSingle(),
    supabase.from("final_decisions").select("*").eq("comparison_id", comparisonId).eq("owner_id", ownerId).maybeSingle(),
  ]);

  return {
    comparison: comparison as ComparisonResult,
    riskFindings: (risks ?? []) as RiskFinding[],
    recommendation: (rec as Recommendation | null) ?? null,
    decision: (dec as FinalDecision | null) ?? null,
  };
}

export async function saveRiskFindings(
  ownerId: string,
  comparisonId: string,
  findings: Omit<RiskFinding, "id" | "owner_id" | "comparison_id" | "created_at">[],
  specNotes?: string | null
): Promise<RiskFinding[]> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    store.risk_findings = store.risk_findings.filter(
      (r) => !(r.comparison_id === comparisonId && matchesDemoOwner(r.owner_id, ownerId))
    );
    const saved = findings.map((f) => ({
      id: `risk-${crypto.randomUUID()}`,
      owner_id: ownerId,
      comparison_id: comparisonId,
      ...f,
      created_at: now,
    }));
    store.risk_findings.push(...saved);
    const comp = store.comparison_results.find(
      (c) => c.id === comparisonId && matchesDemoOwner(c.owner_id, ownerId)
    );
    if (comp) {
      comp.status = comp.status === "created" ? "analyzed" : comp.status;
      if (specNotes !== undefined) comp.spec_comparison_notes = specNotes;
      comp.updated_at = now;
    }
    writeDemoStore(store);
    return saved;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  await supabase
    .from("risk_findings")
    .delete()
    .eq("comparison_id", comparisonId)
    .eq("owner_id", ownerId);

  const { data, error } = await supabase
    .from("risk_findings")
    .insert(
      findings.map((f) => ({
        owner_id: ownerId,
        comparison_id: comparisonId,
        ...f,
      }))
    )
    .select();
  if (error) throw new Error(error.message);

  await supabase
    .from("comparison_results")
    .update({
      status: "analyzed",
      ...(specNotes !== undefined ? { spec_comparison_notes: specNotes } : {}),
      updated_at: now,
    })
    .eq("id", comparisonId)
    .eq("owner_id", ownerId);

  return (data ?? []) as RiskFinding[];
}

export async function saveRecommendation(
  ownerId: string,
  comparisonId: string,
  rec: Omit<Recommendation, "id" | "owner_id" | "comparison_id" | "created_at">
): Promise<Recommendation> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    store.recommendations = store.recommendations.filter(
      (r) => !(r.comparison_id === comparisonId && matchesDemoOwner(r.owner_id, ownerId))
    );
    const saved: Recommendation = {
      id: `rec-${crypto.randomUUID()}`,
      owner_id: ownerId,
      comparison_id: comparisonId,
      ...rec,
      created_at: now,
    };
    store.recommendations.push(saved);
    const comp = store.comparison_results.find(
      (c) => c.id === comparisonId && matchesDemoOwner(c.owner_id, ownerId)
    );
    if (comp && comp.status !== "decided") {
      comp.status = "recommended";
      comp.updated_at = now;
    }
    writeDemoStore(store);
    return saved;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("recommendations")
    .upsert(
      {
        owner_id: ownerId,
        comparison_id: comparisonId,
        ...rec,
      },
      { onConflict: "comparison_id" }
    )
    .select()
    .single();
  if (error) throw new Error(error.message);

  await supabase
    .from("comparison_results")
    .update({ status: "recommended", updated_at: now })
    .eq("id", comparisonId)
    .eq("owner_id", ownerId);

  return data as Recommendation;
}

export async function saveFinalDecision(
  ownerId: string,
  comparisonId: string,
  decision: Omit<FinalDecision, "id" | "owner_id" | "comparison_id" | "approved_at">
): Promise<FinalDecision> {
  const now = new Date().toISOString();
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    store.final_decisions = store.final_decisions.filter(
      (d) => !(d.comparison_id === comparisonId && matchesDemoOwner(d.owner_id, ownerId))
    );
    const saved: FinalDecision = {
      id: `dec-${crypto.randomUUID()}`,
      owner_id: ownerId,
      comparison_id: comparisonId,
      ...decision,
      approved_at: now,
    };
    store.final_decisions.push(saved);
    const comp = store.comparison_results.find(
      (c) => c.id === comparisonId && matchesDemoOwner(c.owner_id, ownerId)
    );
    if (comp) {
      comp.status = "decided";
      comp.updated_at = now;
    }
    const pr = store.purchase_requests.find(
      (p) => p.id === decision.purchase_request_id && matchesDemoOwner(p.owner_id, ownerId)
    );
    if (pr) {
      pr.status = "decided";
      pr.updated_at = now;
    }
    writeDemoStore(store);
    return saved;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("final_decisions")
    .upsert(
      {
        owner_id: ownerId,
        comparison_id: comparisonId,
        ...decision,
        approved_at: now,
      },
      { onConflict: "comparison_id" }
    )
    .select()
    .single();
  if (error) throw new Error(error.message);

  await Promise.all([
    supabase
      .from("comparison_results")
      .update({ status: "decided", updated_at: now })
      .eq("id", comparisonId)
      .eq("owner_id", ownerId),
    supabase
      .from("purchase_requests")
      .update({ status: "decided", updated_at: now })
      .eq("id", decision.purchase_request_id)
      .eq("owner_id", ownerId),
  ]);

  return data as FinalDecision;
}

export async function listAllRiskFindings(ownerId: string): Promise<RiskFinding[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.risk_findings
      .filter((r) => matchesDemoOwner(r.owner_id, ownerId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("risk_findings")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as RiskFinding[];
}

export async function listAllRecommendations(ownerId: string): Promise<Recommendation[]> {
  if (useDemoStoreForOwner(ownerId)) {
    const store = readDemoStore();
    return store.recommendations
      .filter((r) => matchesDemoOwner(r.owner_id, ownerId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const supabase = await getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("recommendations")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Recommendation[];
}
