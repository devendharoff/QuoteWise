"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FilePreviewModal } from "@/components/files/FilePreviewModal";
import {
  deleteQuotationApi,
  extractQuotationApi,
  fetchPurchaseRequests,
  fetchQuotationDetail,
  fetchQuotations,
  fetchSuppliers,
  replaceQuotationFileApi,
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

export default function FileManagerPage() {
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [prFilter, setPrFilter] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");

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
        dateFrom: dateFrom || undefined,
      });
      setDocs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quotation files");
    } finally {
      setLoading(false);
    }
  }, [search, supplierFilter, prFilter, fileTypeFilter, dateFrom]);

  useEffect(() => {
    Promise.all([fetchPurchaseRequests(), fetchSuppliers()])
      .then(([prList, supList]) => {
        setPrs(prList);
        setSuppliers(supList);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    fetchQuotations({
      search: search || undefined,
      supplierId: supplierFilter || undefined,
      purchaseRequestId: prFilter || undefined,
      fileType: fileTypeFilter || undefined,
      dateFrom: dateFrom || undefined,
    })
      .then((data) => {
        if (active) setDocs(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load quotation files");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, supplierFilter, prFilter, fileTypeFilter, dateFrom]);

  const handlePreview = async (doc: QuotationDocument) => {
    setPreviewDoc(doc);
    setPreviewUrl(null);
    setDownloadUrl(null);
    try {
      const detail = await fetchQuotationDetail(doc.id);
      setPreviewUrl(detail.previewUrl);
      setDownloadUrl(detail.downloadUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate signed URL");
    }
  };

  const handleDownload = async (doc: QuotationDocument) => {
    try {
      const detail = await fetchQuotationDetail(doc.id);
      if (detail.downloadUrl) {
        window.open(detail.downloadUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download document");
    }
  };

  const handleExtract = async (doc: QuotationDocument) => {
    setBusyDocId(doc.id);
    setError(null);
    try {
      await extractQuotationApi(doc.id);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
      await loadDocs();
    } finally {
      setBusyDocId(null);
    }
  };

  const handleReplaceTrigger = (docId: string) => {
    setReplaceTargetId(docId);
    replaceInputRef.current?.click();
  };

  const handleReplaceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetId) return;
    setBusyDocId(replaceTargetId);
    setError(null);
    try {
      await replaceQuotationFileApi(replaceTargetId, file);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to replace file");
    } finally {
      setBusyDocId(null);
      setReplaceTargetId(null);
      e.target.value = "";
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQuotationApi(deleteTarget.id);
      setDeleteTarget(null);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Quotation File Manager"
      subtitle="Securely manage private quotation files, signed URL previews, replacements, and AI extraction status"
      actions={
        <Link
          href="/upload"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <UploadCloud className="h-4 w-4" />
          Upload Quotations
        </Link>
      }
    >
      <div className="space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        <input
          ref={replaceInputRef}
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
          className="hidden"
          onChange={handleReplaceFileSelected}
        />

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file name, supplier, or PR..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Purchase Requests</option>
            {prs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.reference_code} — {p.title}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={fileTypeFilter}
              onChange={(e) => setFileTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="PDF">PDF</option>
              <option value="XLSX">XLSX</option>
              <option value="CSV">CSV</option>
              <option value="JPG">JPG</option>
              <option value="PNG">PNG</option>
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="Uploaded on or after"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading quotation documents..." />
        ) : docs.length === 0 ? (
          <EmptyState
            title="No quotation documents found"
            description="Upload supplier quotations or adjust your search filters."
            action={
              <Link
                href="/upload"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <UploadCloud className="h-4 w-4" />
                Upload Quotation
              </Link>
            }
          />
        ) : (
          <DataTable
            rowKey={(d) => d.id}
            rows={docs}
            columns={[
              {
                key: "file_name",
                header: "File name",
                render: (d) => (
                  <div>
                    <p className="font-medium text-slate-900">{d.file_name}</p>
                    <p className="text-xs text-slate-400">v{d.version}</p>
                  </div>
                ),
              },
              {
                key: "supplier",
                header: "Supplier",
                render: (d) => d.supplier_name ?? "—",
              },
              {
                key: "pr",
                header: "Purchase request",
                render: (d) => (
                  <div>
                    <p className="font-medium text-slate-800">{d.purchase_request_title}</p>
                    <p className="text-xs text-slate-500">{d.purchase_request_code}</p>
                  </div>
                ),
              },
              {
                key: "file_type",
                header: "File type",
                render: (d) => (
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    {d.file_type}
                  </span>
                ),
              },
              {
                key: "file_size",
                header: "File size",
                render: (d) => `${(d.file_size / 1024).toFixed(1)} KB`,
              },
              {
                key: "uploaded_at",
                header: "Uploaded date",
                render: (d) => new Date(d.uploaded_at).toLocaleDateString(),
              },
              {
                key: "status",
                header: "Processing status",
                render: (d) => (
                  <div>
                    <StatusBadge status={d.processing_status} />
                    {d.extraction_error && (
                      <p className="mt-1 max-w-[180px] truncate text-xs text-rose-600" title={d.extraction_error}>
                        {d.extraction_error}
                      </p>
                    )}
                  </div>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (d) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePreview(d)}
                      title="Preview"
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(d)}
                      title="Download"
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReplaceTrigger(d.id)}
                      disabled={busyDocId === d.id}
                      title="Replace"
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 disabled:opacity-50"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExtract(d)}
                      disabled={busyDocId === d.id}
                      title="Run Gemini Extraction"
                      className="rounded p-1.5 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                    <Link
                      href={`/documents/${d.id}`}
                      title="Review Extracted Data"
                      className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"
                    >
                      <FileSearch className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(d)}
                      title="Delete"
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>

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
        description={`This will permanently delete "${deleteTarget?.file_name}" from private storage and remove its extracted quotation data.`}
        confirmLabel="Delete Document"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
