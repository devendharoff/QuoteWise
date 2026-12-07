"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { DataTable } from "@/components/ui/DataTable";
import {
  fetchComparisons,
  fetchPurchaseRequests,
  fetchQuotations,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  PurchaseRequest,
  QuotationDocument,
} from "@/lib/types/domain";
import { GitCompare, ArrowLeft, FileText, Plus } from "lucide-react";

export default function PurchaseRequestDetailPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Purchase Request Details">
          <LoadingState message="Loading request..." />
        </AppShell>
      }
    >
      <PurchaseRequestDetailContent />
    </Suspense>
  );
}

function PurchaseRequestDetailContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";

  const [pr, setPr] = useState<PurchaseRequest | null>(null);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.all([
      fetchPurchaseRequests(),
      fetchQuotations({ purchaseRequestId: id }),
      fetchComparisons(),
    ])
      .then(([prs, docList, cmpList]) => {
        if (!active) return;
        setPr(prs.find((p) => p.id === id) ?? null);
        setDocs(docList);
        setComparisons(cmpList.filter((c) => c.purchase_request_id === id));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load request");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <AppShell
      title={pr ? `${pr.reference_code} — ${pr.title}` : "Purchase Request Details"}
      subtitle={pr ? `${pr.department ?? "Procurement"} • Created ${new Date(pr.created_at).toLocaleDateString()}` : undefined}
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/purchase-requests"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Requests
          </Link>
          <Link
            href={`/comparisons/new?pr=${id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Comparison
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading request details..." />
        ) : !pr ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Purchase request not found.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                <span className="text-xs text-slate-500">Status</span>
                <div className="mt-1.5">
                  <StatusBadge status={pr.status} />
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                <span className="text-xs text-slate-500">Required Quantity</span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {pr.required_quantity} units
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                <span className="text-xs text-slate-500">Expected Budget</span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {pr.budget_amount != null
                    ? `${pr.currency} ${pr.budget_amount.toLocaleString()}`
                    : "Not set"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                <span className="text-xs text-slate-500">Target Delivery</span>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {pr.target_delivery_date
                    ? new Date(pr.target_delivery_date).toLocaleDateString()
                    : "Flexible"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Required Specifications
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {pr.specifications || "No specifications provided."}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Attached Quotations ({docs.length})
                </h2>
                <Link
                  href="/files"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Open File Manager
                </Link>
              </div>
              {docs.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  <FileText className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2">No supplier quotations attached yet.</p>
                </div>
              ) : (
                <DataTable
                  rowKey={(d) => d.id}
                  rows={docs}
                  columns={[
                    {
                      key: "file_name",
                      header: "Document",
                      render: (d) => (
                        <Link
                          href={`/documents/${d.id}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          {d.file_name}
                        </Link>
                      ),
                    },
                    {
                      key: "supplier",
                      header: "Supplier",
                      render: (d) => d.supplier_name ?? "—",
                    },
                    {
                      key: "file_type",
                      header: "Type",
                      render: (d) => d.file_type,
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (d) => <StatusBadge status={d.processing_status} />,
                    },
                  ]}
                />
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Linked Comparisons ({comparisons.length})
              </h2>
              {comparisons.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  <GitCompare className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2">No comparisons created for this request yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {comparisons.map((c) => (
                    <Link
                      key={c.id}
                      href={`/comparisons/${c.id}`}
                      className="rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-300 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {c.deterministic_summary.rows.length} suppliers • Lowest:{" "}
                        {c.deterministic_summary.currency}{" "}
                        {c.deterministic_summary.lowest_total_amount.toLocaleString()}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
