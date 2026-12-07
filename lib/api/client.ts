import type {
  ComparisonResult,
  ExtractedQuote,
  FinalDecision,
  PurchaseRequest,
  QuotationDocument,
  Recommendation,
  RiskFinding,
  Supplier,
} from "@/lib/types/domain";

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((json as { error?: string }).error || `Request failed (${res.status})`);
  }
  return (json as { data: T }).data;
}

export async function fetchAppStatus() {
  const res = await fetch("/api/status", { cache: "no-store" });
  return parseJsonResponse<{
    authenticated: boolean;
    user: { id: string; email: string; fullName: string; isDemo: boolean } | null;
    supabaseConfigured: boolean;
    geminiConfigured: boolean;
    demoMode: boolean;
  }>(res);
}

export async function fetchPurchaseRequests() {
  const res = await fetch("/api/purchase-requests", { cache: "no-store" });
  return parseJsonResponse<PurchaseRequest[]>(res);
}

export async function createPurchaseRequestApi(payload: {
  title: string;
  reference_code?: string;
  department?: string;
  budget_amount?: number | null;
  currency: string;
  required_quantity: number;
  target_delivery_date?: string;
  specifications?: string;
}) {
  const res = await fetch("/api/purchase-requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<PurchaseRequest>(res);
}

export async function fetchSuppliers() {
  const res = await fetch("/api/suppliers", { cache: "no-store" });
  return parseJsonResponse<Supplier[]>(res);
}

export async function fetchQuotations(filters?: {
  purchaseRequestId?: string;
  supplierId?: string;
  fileType?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.purchaseRequestId) params.set("purchaseRequestId", filters.purchaseRequestId);
  if (filters?.supplierId) params.set("supplierId", filters.supplierId);
  if (filters?.fileType) params.set("fileType", filters.fileType);
  if (filters?.search) params.set("search", filters.search);
  if (filters?.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters?.dateTo) params.set("dateTo", filters.dateTo);
  const qs = params.toString();
  const res = await fetch(`/api/quotations${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  return parseJsonResponse<QuotationDocument[]>(res);
}

export function uploadQuotationWithProgress(
  formData: FormData,
  onProgress?: (pct: number) => void
): Promise<{ data: QuotationDocument[]; errors: Array<{ fileName: string; error: string }> }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/quotations/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error("Invalid server response during upload."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(formData);
  });
}

export async function fetchQuotationDetail(id: string) {
  const res = await fetch(`/api/quotations/${id}`, { cache: "no-store" });
  return parseJsonResponse<{
    document: QuotationDocument;
    extractedQuote: ExtractedQuote | null;
    previewUrl: string | null;
    downloadUrl: string | null;
  }>(res);
}

export async function extractQuotationApi(id: string) {
  const res = await fetch(`/api/quotations/${id}/extract`, { method: "POST" });
  return parseJsonResponse<{ status: string; extractedQuote: ExtractedQuote }>(res);
}

export async function updateExtractedQuoteApi(id: string, payload: unknown) {
  const res = await fetch(`/api/quotations/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<ExtractedQuote>(res);
}

export async function replaceQuotationFileApi(id: string, file: File) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/quotations/${id}`, { method: "PUT", body: fd });
  return parseJsonResponse<QuotationDocument>(res);
}

export async function deleteQuotationApi(id: string) {
  const res = await fetch(`/api/quotations/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error((json as { error?: string }).error || "Delete failed");
  }
  return true;
}

export async function fetchComparisons() {
  const res = await fetch("/api/comparisons", { cache: "no-store" });
  return parseJsonResponse<ComparisonResult[]>(res);
}

export async function createComparisonApi(payload: {
  purchase_request_id: string;
  title?: string;
  quotation_ids: string[];
}) {
  const res = await fetch("/api/comparisons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<ComparisonResult>(res);
}

export async function fetchComparisonDetail(id: string) {
  const res = await fetch(`/api/comparisons/${id}`, { cache: "no-store" });
  return parseJsonResponse<{
    comparison: ComparisonResult;
    riskFindings: RiskFinding[];
    recommendation: Recommendation | null;
    decision: FinalDecision | null;
    purchaseRequest: PurchaseRequest | null;
  }>(res);
}

export async function analyzeComparisonApi(id: string) {
  const res = await fetch(`/api/comparisons/${id}/analyze`, { method: "POST" });
  return parseJsonResponse<{ spec_comparison_notes: string; findings: RiskFinding[] }>(res);
}

export async function recommendComparisonApi(id: string) {
  const res = await fetch(`/api/comparisons/${id}/recommend`, { method: "POST" });
  return parseJsonResponse<Recommendation>(res);
}

export async function saveDecisionApi(
  id: string,
  payload: {
    selected_quotation_id: string;
    selected_supplier_id?: string | null;
    selected_supplier_name: string;
    final_agreed_amount: number;
    currency: string;
    decision_notes: string;
    approved_by: string;
  }
) {
  const res = await fetch(`/api/comparisons/${id}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<FinalDecision>(res);
}

export async function fetchAllRisks() {
  const res = await fetch("/api/risks", { cache: "no-store" });
  return parseJsonResponse<RiskFinding[]>(res);
}

export async function fetchAllRecommendations() {
  const res = await fetch("/api/recommendations", { cache: "no-store" });
  return parseJsonResponse<Recommendation[]>(res);
}
