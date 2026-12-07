"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  createComparisonApi,
  fetchPurchaseRequests,
  fetchQuotations,
} from "@/lib/api/client";
import type { PurchaseRequest, QuotationDocument } from "@/lib/types/domain";
import { GitCompare, UploadCloud } from "lucide-react";

export default function NewComparisonPage() {
  const router = useRouter();
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [selectedPrId, setSelectedPrId] = useState("");
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prParam = params.get("pr");
    fetchPurchaseRequests()
      .then((list) => {
        setPrs(list);
        if (prParam && list.some((p) => p.id === prParam)) {
          setSelectedPrId(prParam);
        } else if (list[0]) {
          setSelectedPrId(list[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load PRs"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedPrId) return;
    let active = true;
    fetchQuotations({ purchaseRequestId: selectedPrId })
      .then((list) => {
        if (!active) return;
        setDocs(list);
        setSelectedDocIds(
          list.filter((d) => d.processing_status === "Completed").map((d) => d.id)
        );
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load quotations");
      });
    return () => {
      active = false;
    };
  }, [selectedPrId]);

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedDocIds.length < 2) {
      setError("Select at least 2 extracted quotations to compare.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createComparisonApi({
        purchase_request_id: selectedPrId,
        title: title.trim() || undefined,
        quotation_ids: selectedDocIds,
      });
      router.push(`/comparisons/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create comparison");
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="New Supplier Comparison"
      subtitle="Select extracted supplier quotations for deterministic financial and quantity comparison"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading purchase requests..." />
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Purchase Request *
                </label>
                <select
                  value={selectedPrId}
                  onChange={(e) => setSelectedPrId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                  Comparison Title (optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Auto-generated if left blank"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Available Quotations ({docs.length})
              </h3>
              {docs.length === 0 ? (
                <EmptyState
                  title="No quotations uploaded for this purchase request"
                  description="Upload and extract at least 2 supplier quotations first."
                  action={
                    <Link
                      href={`/upload?pr=${selectedPrId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      <UploadCloud className="h-4 w-4" />
                      Upload Quotations
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {docs.map((doc) => {
                    const ready = doc.processing_status === "Completed";
                    return (
                      <label
                        key={doc.id}
                        className={`flex items-center justify-between p-3.5 text-sm ${
                          ready ? "cursor-pointer hover:bg-slate-50" : "bg-slate-50/50 opacity-70"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            disabled={!ready}
                            checked={selectedDocIds.includes(doc.id)}
                            onChange={() => toggleDoc(doc.id)}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                          <div>
                            <p className="font-medium text-slate-900">{doc.supplier_name}</p>
                            <p className="text-xs text-slate-500">{doc.file_name}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={doc.processing_status} />
                          {!ready && (
                            <Link
                              href={`/documents/${doc.id}`}
                              className="text-xs font-medium text-indigo-600 hover:underline"
                            >
                              Extract first
                            </Link>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || selectedDocIds.length < 2}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <GitCompare className="h-4 w-4" />
                {submitting ? "Comparing..." : `Run Deterministic Comparison (${selectedDocIds.length})`}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
