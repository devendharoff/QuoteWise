"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatsCards } from "@/components/ui/StatsCards";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  fetchAllRisks,
  fetchComparisons,
  fetchPurchaseRequests,
  fetchQuotations,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  PurchaseRequest,
  QuotationDocument,
  RiskFinding,
} from "@/lib/types/domain";
import {
  ClipboardList,
  FileText,
  GitCompare,
  ShieldAlert,
  Plus,
  UploadCloud,
  ArrowRight,
} from "lucide-react";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [risks, setRisks] = useState<RiskFinding[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPurchaseRequests(),
      fetchQuotations(),
      fetchComparisons(),
      fetchAllRisks(),
    ])
      .then(([prList, docList, cmpList, riskList]) => {
        if (!active) return;
        setPrs(prList);
        setDocs(docList);
        setComparisons(cmpList);
        setRisks(riskList);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const completedDocs = docs.filter((d) => d.processing_status === "Completed").length;
  const highRisks = risks.filter((r) => r.severity === "high" || r.severity === "critical").length;

  return (
    <AppShell
      title="Procurement Dashboard"
      subtitle="Overview of active purchase requests, quotation extraction, and supplier comparisons"
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/upload"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Quotes
          </Link>
          <Link
            href="/comparisons/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Comparison
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading procurement workspace..." />
        ) : (
          <>
            <StatsCards
              items={[
                {
                  label: "Purchase Requests",
                  value: prs.length,
                  hint: `${prs.filter((p) => p.status === "decided").length} decided`,
                  icon: <ClipboardList className="h-4 w-4" />,
                },
                {
                  label: "Quotation Files",
                  value: docs.length,
                  hint: `${completedDocs} extracted & ready`,
                  icon: <FileText className="h-4 w-4" />,
                },
                {
                  label: "Comparisons",
                  value: comparisons.length,
                  hint: "Deterministic price & qty checks",
                  icon: <GitCompare className="h-4 w-4" />,
                },
                {
                  label: "Open Risk Findings",
                  value: risks.length,
                  hint: `${highRisks} high / critical`,
                  icon: <ShieldAlert className="h-4 w-4" />,
                },
              ]}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Purchase Requests
                  </h2>
                  <Link
                    href="/purchase-requests"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Manage all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {prs.length === 0 ? (
                  <EmptyState
                    title="No purchase requests yet"
                    description="Create a purchase request to begin collecting supplier quotations."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {prs.slice(0, 5).map((pr) => (
                      <div
                        key={pr.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{pr.title}</p>
                          <p className="text-xs text-slate-500">
                            {pr.reference_code} • Qty {pr.required_quantity}
                            {pr.budget_amount != null
                              ? ` • Budget ${pr.currency} ${pr.budget_amount.toLocaleString()}`
                              : ""}
                          </p>
                        </div>
                        <StatusBadge status={pr.status} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Comparisons
                  </h2>
                  <Link
                    href="/comparisons/new"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Create comparison <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {comparisons.length === 0 ? (
                  <EmptyState
                    title="No comparisons created"
                    description="Upload and extract at least 2 supplier quotations, then run a comparison."
                    action={
                      <Link
                        href="/upload"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        Upload Quotations
                      </Link>
                    }
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {comparisons.slice(0, 5).map((cmp) => (
                      <Link
                        key={cmp.id}
                        href={`/comparisons/${cmp.id}`}
                        className="flex items-center justify-between py-3 text-sm hover:bg-slate-50"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{cmp.title}</p>
                          <p className="text-xs text-slate-500">
                            {cmp.deterministic_summary.rows.length} suppliers • Lowest:{" "}
                            {cmp.deterministic_summary.lowest_total_supplier ?? "N/A"} (
                            {cmp.deterministic_summary.currency}{" "}
                            {cmp.deterministic_summary.lowest_total_amount.toLocaleString()})
                          </p>
                        </div>
                        <StatusBadge status={cmp.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
