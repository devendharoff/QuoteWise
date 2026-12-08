"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FilePreviewModal } from "@/components/files/FilePreviewModal";
import { useToast } from "@/components/ui/ToastProvider";
import {
  deleteQuotationApi,
  extractQuotationApi,
  fetchPurchaseRequests,
  fetchQuotationDetail,
  fetchQuotations,
  fetchSuppliers,
  replaceQuotationFileApi,
  uploadQuotationWithProgress,
} from "@/lib/api/client";
import type { PurchaseRequest, QuotationDocument, Supplier } from "@/lib/types/domain";
import {
  Search,
  Eye,
  Download,
  RefreshCw,
  Trash2,
  Sparkles,
  UploadCloud,
  FileSearch,
} from "lucide-react";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileManagerPage() {
  const { toast } = useToast();
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [prFilter, setPrFilter] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Inline drag-and-drop upload state
  const [dragActive, setDragActive] = useState(false);
  const [uploadPrId, setUploadPrId] = useState("");
  const [uploadSupplierName, setUploadSupplierName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Preview & Actions
  const [previewDoc, setPreviewDoc] = useState<QuotationDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<QuotationDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    try {
      const data = await fetchQuotations({
        search: search || undefined,
        supplierId: supplierFilter || undefined,
        purchaseRequestId: prFilter || undefined,
        fileType: fileTypeFilter || undefined,
      });
      setDocs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quotation files");
    } finally {
      setLoading(false);
    }
  }, [search, supplierFilter, prFilter, fileTypeFilter]);

  useEffect(() => {
    Promise.all([fetchPurchaseRequests(), fetchSuppliers()])
      .then(([prList, supList]) => {
        setPrs(prList);
        setSuppliers(supList);
        if (prList[0]) setUploadPrId(prList[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const filteredDocs = useMemo(() => {
    if (!statusFilter) return docs;
    return docs.filter((d) => d.processing_status === statusFilter);
  }, [docs, statusFilter]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!uploadPrId) {
      setError("Select a Purchase Request before uploading files.");
      return;
    }
    setError(null);
    setUploading(true);
    setUploadProgress(10);

    try {
      const fd = new FormData();
      fd.append("purchaseRequestId", uploadPrId);
      fd.append(
        "supplierName",
        uploadSupplierName.trim() ||
          files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") ||
          "New Supplier"
      );
      Array.from(files).forEach((f) => fd.append("files", f));

      const res = await uploadQuotationWithProgress(fd, (pct) => setUploadProgress(pct));
      if (res.errors?.length) {
        toast({
          title: "Some files failed to upload",
          description: res.errors.map((e) => `${e.fileName}: ${e.error}`).join(", "),
          variant: "warning",
        });
      }
      if (res.data?.length) {
        for (const doc of res.data) {
          await extractQuotationApi(doc.id).catch(() => {});
        }
        toast({
          title: `${res.data.length} file(s) uploaded & processed`,
          variant: "success",
        });
      }
      setUploadSupplierName("");
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleUploadSampleCsv = async () => {
    const csvContent = [
      "SKU,Description,Qty,Unit Price",
      "SUR-NODE-1,Surya Enterprise Server Node (INR),10,185000",
      "GST-18,18% GST Tax,1,333000",
      "FRT-01,Insured Freight & Delivery (10 days Net 30 3-Year Onsite Warranty),1,24000",
    ].join("\n");
    const sampleFile = new File(
      [csvContent],
      `Surya_Tech_Quote_${Date.now().toString().slice(-4)}.csv`,
      { type: "text/csv" }
    );
    const dt = new DataTransfer();
    dt.items.add(sampleFile);
    if (!uploadSupplierName.trim()) {
      setUploadSupplierName("Surya Enterprise Solutions");
    }
    await handleUploadFiles(dt.files);
  };

  const handlePreview = async (doc: QuotationDocument) => {
    setPreviewDoc(doc);
    setPreviewUrl(null);
    setDownloadUrl(null);
    try {
      const detail = await fetchQuotationDetail(doc.id);
      setPreviewUrl(detail.previewUrl);
      setDownloadUrl(detail.downloadUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load preview");
    }
  };

  const handleDownload = async (doc: QuotationDocument) => {
    try {
      const detail = await fetchQuotationDetail(doc.id);
      if (detail.downloadUrl) {
        window.open(detail.downloadUrl, "_blank", "noopener,noreferrer");
        toast({ title: "Downloading document", description: doc.file_name, variant: "info" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download file");
    }
  };

  const handleExtract = async (doc: QuotationDocument) => {
    setBusyDocId(doc.id);
    setError(null);
    try {
      await extractQuotationApi(doc.id);
      await loadDocs();
      toast({ title: "Extraction completed", description: doc.file_name, variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setBusyDocId(null);
    }
  };

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetId) return;
    setBusyDocId(replaceTargetId);
    setError(null);
    try {
      await replaceQuotationFileApi(replaceTargetId, file);
      await loadDocs();
      toast({ title: "Document replaced", description: file.name, variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replace failed");
    } finally {
      setBusyDocId(null);
      setReplaceTargetId(null);
      e.target.value = "";
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQuotationApi(deleteTarget.id);
      setDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      toast({ title: "Document deleted", description: deleteTarget.file_name, variant: "info" });
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="File Manager"
      subtitle="Upload, search, filter, preview, replace, and manage supplier quotation documents"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={handleUploadSampleCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <UploadCloud className="h-3.5 w-3.5 text-[#0e0e0e]" />
            Upload Sample Quote (CSV)
          </button>
          <Link
            href="/comparisons/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e0e0e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d72424]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Compare Selected Quotes
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {/* Drag-and-Drop Upload Area */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Purchase Request
              </label>
              <select
                value={uploadPrId}
                onChange={(e) => setUploadPrId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
              >
                {prs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.reference_code} — {pr.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Supplier Name (optional — inferred from filename if blank)
              </label>
              <input
                type="text"
                value={uploadSupplierName}
                onChange={(e) => setUploadSupplierName(e.target.value)}
                placeholder="e.g., Apex Industrial Supply"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleUploadFiles(e.dataTransfer.files);
            }}
            onClick={() => uploadInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? "border-[#0e0e0e] bg-[#f3f4ef]"
                : "border-slate-300 bg-slate-50/60 hover:border-[#0e0e0e]/40"
            }`}
          >
            <UploadCloud className="mx-auto h-7 w-7 text-[#0e0e0e]" />
            <p className="mt-1.5 text-sm font-semibold text-slate-900">
              Drag &amp; drop quotation files here, or click to upload
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Supported formats: PDF, XLSX, CSV, JPG, PNG (max 20 MB)
            </p>
            {uploading && (
              <div className="mx-auto mt-3 max-w-xs">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-[#0e0e0e] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#0e0e0e]">
                  Uploading &amp; extracting... {uploadProgress}%
                </p>
              </div>
            )}
            <input
              ref={uploadInputRef}
              type="file"
              multiple
              accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => {
                handleUploadFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-[#0e0e0e] focus:outline-none"
            />
          </div>

          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
          >
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={prFilter}
            onChange={(e) => setPrFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
          >
            <option value="">All Purchase Requests</option>
            {prs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.reference_code} — {p.title}
              </option>
            ))}
          </select>

          <select
            value={fileTypeFilter}
            onChange={(e) => setFileTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
          >
            <option value="">All File Types</option>
            <option value="PDF">PDF</option>
            <option value="XLSX">XLSX</option>
            <option value="CSV">CSV</option>
            <option value="JPG">JPG</option>
            <option value="PNG">PNG</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
          >
            <option value="">All Processing Statuses</option>
            <option value="Uploaded">Uploaded</option>
            <option value="Processing">Processing</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        {/* Document Table */}
        {loading ? (
          <LoadingState message="Loading quotation documents..." />
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            icon={<FileSearch className="h-8 w-8" />}
            title="No quotation documents match your filters"
            description="Upload supplier quotations above or adjust your search and filter criteria."
          />
        ) : (
          <DataTable
            rowKey={(d) => d.id}
            rows={filteredDocs}
            columns={[
              {
                key: "file_name",
                header: "Document",
                sortValue: (d) => d.file_name,
                render: (d) => (
                  <div>
                    <Link
                      href={`/documents/${d.id}`}
                      className="font-medium text-slate-900 hover:text-[#d72424]"
                    >
                      {d.file_name}
                    </Link>
                    <p className="text-[11px] text-slate-500">
                      {formatBytes(d.file_size)} • v{d.version}
                    </p>
                  </div>
                ),
              },
              {
                key: "supplier",
                header: "Supplier",
                sortValue: (d) => d.supplier_name ?? "",
                render: (d) => (
                  <span className="text-xs font-medium text-slate-800">
                    {d.supplier_name ?? "—"}
                  </span>
                ),
              },
              {
                key: "pr",
                header: "Purchase Request",
                sortValue: (d) => d.purchase_request_title ?? "",
                render: (d) => (
                  <Link
                    href={`/purchase-requests/${d.purchase_request_id}`}
                    className="text-xs text-[#0e0e0e] hover:underline"
                  >
                    {d.purchase_request_code ? `${d.purchase_request_code} — ` : ""}
                    {d.purchase_request_title ?? "View Request"}
                  </Link>
                ),
              },
              {
                key: "file_type",
                header: "File Type",
                sortValue: (d) => d.file_type,
                render: (d) => (
                  <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                    {d.file_type}
                  </span>
                ),
              },
              {
                key: "uploaded_at",
                header: "Uploaded Date",
                sortValue: (d) => d.uploaded_at,
                render: (d) => (
                  <span className="text-xs text-slate-600">
                    {new Date(d.uploaded_at).toLocaleDateString()}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Processing Status",
                sortValue: (d) => d.processing_status,
                render: (d) => <StatusBadge status={d.processing_status} />,
              },
              {
                key: "actions",
                header: "Actions",
                render: (d) => {
                  const busy = busyDocId === d.id;
                  return (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handlePreview(d)}
                        title="Preview"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(d)}
                        title="Download"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {d.processing_status !== "Completed" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleExtract(d)}
                          title="Run AI Extraction"
                          className="rounded-lg p-1.5 text-[#0e0e0e] hover:bg-[#f3f4ef] disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setReplaceTargetId(d.id);
                          replaceInputRef.current?.click();
                        }}
                        title="Replace file"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(d)}
                        title="Delete"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}

        <input
          ref={replaceInputRef}
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
          className="hidden"
          onChange={handleReplace}
        />

        <FilePreviewModal
          open={Boolean(previewDoc)}
          document={previewDoc}
          previewUrl={previewUrl}
          downloadUrl={downloadUrl}
          onClose={() => setPreviewDoc(null)}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete quotation document?"
          description={`This will permanently remove "${deleteTarget?.file_name ?? ""}" and any extracted quote data.`}
          confirmLabel={deleting ? "Deleting..." : "Delete"}
          destructive
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </AppShell>
  );
}
