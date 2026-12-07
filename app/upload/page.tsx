"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FileUploadArea } from "@/components/files/FileUploadArea";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  extractQuotationApi,
  fetchPurchaseRequests,
  fetchSuppliers,
  uploadQuotationWithProgress,
} from "@/lib/api/client";
import type { PurchaseRequest, QuotationDocument, Supplier } from "@/lib/types/domain";
import { Sparkles, CheckCircle2, ArrowRight } from "lucide-react";

export default function UploadPage() {
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedPrId, setSelectedPrId] = useState("");
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [autoExtract, setAutoExtract] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<QuotationDocument[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prParam = params.get("pr");

    Promise.all([fetchPurchaseRequests(), fetchSuppliers()])
      .then(([prList, supList]) => {
        setPrs(prList);
        setSuppliers(supList);
        if (prParam && prList.some((p) => p.id === prParam)) {
          setSelectedPrId(prParam);
        } else if (prList[0]) {
          setSelectedPrId(prList[0].id);
        }
        if (supList[0]) {
          setSelectedSupplierId(supList[0].id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load form options");
      });
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedPrId) {
      setError("Please select a purchase request.");
      return;
    }
    if (!selectedSupplierId && !newSupplierName.trim()) {
      setError("Please select a supplier or enter a new supplier name.");
      return;
    }
    if (files.length === 0) {
      setError("Please select at least one quotation file.");
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const fd = new FormData();
      fd.append("purchase_request_id", selectedPrId);
      if (newSupplierName.trim()) {
        fd.append("supplier_name", newSupplierName.trim());
      } else {
        fd.append("supplier_id", selectedSupplierId);
      }
      for (const file of files) {
        fd.append("files", file);
      }

      const res = await uploadQuotationWithProgress(fd, setProgress);
      let docs = res.data;

      if (res.errors && res.errors.length > 0) {
        setError(res.errors.map((x) => `${x.fileName}: ${x.error}`).join(" | "));
      }

      if (autoExtract && docs.length > 0) {
        const updated: QuotationDocument[] = [];
        for (const doc of docs) {
          try {
            await extractQuotationApi(doc.id);
            updated.push({ ...doc, processing_status: "Completed" });
          } catch (extractErr) {
            updated.push({
              ...doc,
              processing_status: "Failed",
              extraction_error:
                extractErr instanceof Error ? extractErr.message : "Extraction failed",
            });
          }
        }
        docs = updated;
      }

      setUploadedDocs((prev) => [...docs, ...prev]);
      setFiles([]);
      setNewSupplierName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell
      title="Upload Supplier Quotations"
      subtitle="Upload private quotation documents to Supabase Storage and extract structured pricing with Gemini AI"
      actions={
        <Link
          href="/files"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Open File Manager
        </Link>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        <form
          onSubmit={handleUpload}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                1. Purchase Request *
              </label>
              <select
                value={selectedPrId}
                onChange={(e) => setSelectedPrId(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select purchase request...</option>
                {prs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.reference_code} — {pr.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                2. Existing Supplier
              </label>
              <select
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                disabled={Boolean(newSupplierName.trim())}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Or Add New Supplier Name (optional)
            </label>
            <input
              type="text"
              value={newSupplierName}
              onChange={(e) => setNewSupplierName(e.target.value)}
              placeholder="Type new supplier name to create & associate automatically"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-700">
              3. Quotation Files (PDF, XLSX, CSV, JPG, PNG) *
            </label>
            <FileUploadArea
              files={files}
              onFilesChange={setFiles}
              onValidationError={(msg) => setError(msg)}
              disabled={uploading}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={autoExtract}
              onChange={(e) => setAutoExtract(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>Automatically run Gemini AI extraction after upload</span>
          </label>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>Uploading & processing...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {uploading ? "Uploading..." : "Upload & Process Quotations"}
            </button>
          </div>
        </form>

        {uploadedDocs.length > 0 && (
          <section className="rounded-xl border border-emerald-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <h3 className="text-sm font-semibold">Uploaded Quotations</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {uploadedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{doc.file_name}</p>
                    <p className="text-xs text-slate-500">
                      {doc.supplier_name} • {doc.file_type} •{" "}
                      {(doc.file_size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={doc.processing_status} />
                    <Link
                      href={`/documents/${doc.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      Review Extracted Data <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
