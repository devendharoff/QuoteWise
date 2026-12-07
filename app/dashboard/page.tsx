"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatsCards } from "@/components/ui/StatsCards";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable } from "@/components/ui/DataTable";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  fetchAllRecommendations,
  fetchAllRisks,
  fetchAppStatus,
  fetchComparisons,
  fetchPurchaseRequests,
  fetchQuotations,
  fetchSuppliers,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  PurchaseRequest,
  QuotationDocument,
  Recommendation,
  RiskFinding,
  Supplier,
} from "@/lib/types/domain";
import {
  GitCompare,
  ClipboardList,
  PiggyBank,
  Clock,
  Plus,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Building2,
  FlaskConical,
  Sparkles,
} from "lucide-react";
import {
  DuoAwardSealSvg,
  DuoBracketMark,
  DuoCostAuditSvg,
  DuoExtractionSvg,
  DuoRiskRadarSvg,
} from "@/components/ui/DuoIcons";

const DEMO_SEED_PREFIXES = ["pr-", "sup-", "doc-", "cmp-", "risk-", "rec-"];
function isDemoRecord(id: string) {
  return DEMO_SEED_PREFIXES.some((p) => id.startsWith(p));
}

export default function OverviewDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userName, setUserName] = useState("Alex Morgan");
  const [demoMode, setDemoMode] = useState(true);

  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("qw_user_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.fullName) setUserName(parsed.fullName);
      }
    } catch {
      // ignore
    }

    let active = true;
    Promise.all([
      fetchAppStatus().catch(() => null),
      fetchPurchaseRequests(),
      fetchQuotations(),
      fetchComparisons(),
      fetchAllRisks(),
      fetchAllRecommendations(),
      fetchSuppliers(),
    ])
      .then(([status, prList, docList, cmpList, riskList, recList, supList]) => {
        if (!active) return;
        if (status) {
          setDemoMode(status.demoMode);
          if (status.user?.fullName && !status.user.isDemo) {
            setUserName(status.user.fullName);
          }
        }
        setPrs(prList);
        setDocs(docList);
        setComparisons(cmpList);
        setRisks(riskList);
        setRecommendations(recList);
        setSuppliers(supList);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load overview");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = userName.split(" ")[0] || "there";

  const activeRequestsCount = useMemo(
    () => prs.filter((p) => p.status !== "decided" && p.status !== "closed").length,
    [prs]
  );

  const potentialSavings = useMemo(() => {
    const recSavings = recommendations.reduce(
      (sum, r) => sum + (r.cost_savings_estimate ?? 0),
      0
    );
    if (recSavings > 0) return recSavings;
    return comparisons.reduce((sum, c) => sum + c.deterministic_summary.spread_amount, 0);
  }, [recommendations, comparisons]);

  const pendingReviewsCount = useMemo(() => {
    const undecidedCmps = comparisons.filter((c) => c.status !== "decided").length;
    const unextractedDocs = docs.filter((d) => d.processing_status !== "Completed").length;
    const criticalRisks = risks.filter(
      (r) => r.severity === "critical" || r.severity === "high"
    ).length;
    return undecidedCmps + unextractedDocs + (criticalRisks > 0 ? 1 : 0);
  }, [comparisons, docs, risks]);

  const pendingActions = useMemo(() => {
    const actions: Array<{
      id: string;
      title: string;
      description: string;
      href: string;
      badge: string;
      tone: "warning" | "critical" | "info";
    }> = [];

    comparisons
      .filter((c) => c.status !== "decided")
      .forEach((c) => {
        actions.push({
          id: `act-cmp-${c.id}`,
          title: `Review & approve: ${c.title}`,
          description: `${c.deterministic_summary.rows.length} suppliers compared • Spread ${c.deterministic_summary.currency} ${c.deterministic_summary.spread_amount.toLocaleString()}`,
          href: `/comparisons/${c.id}`,
          badge: "Decision Pending",
          tone: "info",
        });
      });

    risks
      .filter((r) => r.severity === "critical" || r.severity === "high")
      .slice(0, 3)
      .forEach((r) => {
        actions.push({
          id: `act-risk-${r.id}`,
          title: r.title,
          description: `${r.supplier_name} • ${r.category}`,
          href: `/comparisons/${r.comparison_id}`,
          badge: r.severity.toUpperCase(),
          tone: r.severity === "critical" ? "critical" : "warning",
        });
      });

    docs
      .filter((d) => d.processing_status !== "Completed")
      .slice(0, 2)
      .forEach((d) => {
        actions.push({
          id: `act-doc-${d.id}`,
          title: `Extract quotation: ${d.file_name}`,
          description: d.supplier_name ?? "Uploaded file awaiting extraction",
          href: `/documents/${d.id}`,
          badge: d.processing_status,
          tone: "warning",
        });
      });

    return actions.slice(0, 5);
  }, [comparisons, risks, docs]);

  const supplierOverview = useMemo(() => {
    return suppliers.map((sup) => {
      const supDocs = docs.filter((d) => d.supplier_id === sup.id);
      const quoteTotals: number[] = [];
      comparisons.forEach((c) => {
        const row = c.deterministic_summary.rows.find((r) => r.supplier_id === sup.id);
        if (row) quoteTotals.push(row.computed_total);
      });
      const avgQuote =
        quoteTotals.length > 0
          ? Math.round(quoteTotals.reduce((a, b) => a + b, 0) / quoteTotals.length)
          : null;
      return {
        ...sup,
        quoteCount: supDocs.length,
        avgQuote,
      };
    });
  }, [suppliers, docs, comparisons]);

  const recentActivity = useMemo(() => {
    const feed: Array<{
      id: string;
      label: string;
      detail: string;
      time: string;
      href: string;
      icon: "doc" | "cmp" | "rec";
    }> = [];

    docs.forEach((d) =>
      feed.push({
        id: `feed-doc-${d.id}`,
        label: `Uploaded ${d.file_name}`,
        detail: d.supplier_name ?? "Supplier quotation",
        time: d.uploaded_at,
        href: `/documents/${d.id}`,
        icon: "doc",
      })
    );

    comparisons.forEach((c) =>
      feed.push({
        id: `feed-cmp-${c.id}`,
        label: `Comparison: ${c.title}`,
        detail: `${c.deterministic_summary.rows.length} suppliers • ${c.status}`,
        time: c.updated_at,
        href: `/comparisons/${c.id}`,
        icon: "cmp",
      })
    );

    recommendations.forEach((r) =>
      feed.push({
        id: `feed-rec-${r.id}`,
        label: `AI recommended ${r.recommended_supplier_name}`,
        detail: `Suitability score ${r.overall_score}/100`,
        time: r.created_at,
        href: `/comparisons/${r.comparison_id}`,
        icon: "rec",
      })
    );

    return feed
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 6);
  }, [docs, comparisons, recommendations]);

  return (
    <AppShell
      title={`Good morning, ${firstName}`}
      subtitle="Manage supplier quotations and make smarter purchasing decisions."
      actions={
        <Link
          href="/comparisons/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Comparison
        </Link>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {/* Core Product Value Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0e0e0e]/15 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <DuoBracketMark className="h-7 w-7 shrink-0 text-[#0e0e0e]" />
            <p className="text-xs sm:text-sm font-medium text-[#0e0e0e]">
              <span className="font-semibold">Choose the right supplier, not just the cheapest one.</span>{" "}
              <span className="text-[#696a65]">
                Uncover hidden freight charges, missing warranties, and payment risks before awarding a PO.
              </span>
            </p>
          </div>
          {demoMode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
              <FlaskConical className="h-3 w-3" />
              Sample Demo Data Active
            </span>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading procurement overview..." />
        ) : (
          <>
            {/* 4 Key Statistics */}
            <StatsCards
              items={[
                {
                  label: "Total Comparisons",
                  value: comparisons.length,
                  hint: `${comparisons.filter((c) => c.status === "decided").length} finalized awards`,
                  icon: <DuoCostAuditSvg className="h-5 w-5" />,
                  tone: "accent",
                },
                {
                  label: "Active Requests",
                  value: activeRequestsCount,
                  hint: `${prs.length} total purchase requests`,
                  icon: <DuoExtractionSvg className="h-5 w-5" />,
                  tone: "default",
                },
                {
                  label: "Potential Savings",
                  value: `₹${potentialSavings.toLocaleString("en-IN")}`,
                  hint: "Vs. budget & highest bid spread",
                  icon: <DuoAwardSealSvg className="h-5 w-5" />,
                  tone: "positive",
                },
                {
                  label: "Pending Reviews",
                  value: pendingReviewsCount,
                  hint: `${risks.filter((r) => r.severity === "high" || r.severity === "critical").length} high/critical risks`,
                  icon: <DuoRiskRadarSvg className="h-5 w-5" />,
                  tone: pendingReviewsCount > 0 ? "warning" : "positive",
                },
              ]}
            />

            {/* Recent Comparisons + Pending Actions */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <section className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Recent Comparisons
                  </h2>
                  <Link
                    href="/comparisons"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {comparisons.length === 0 ? (
                  <EmptyState
                    icon={<GitCompare className="h-7 w-7" />}
                    title="No comparisons yet"
                    description="Start a guided 3-step comparison to evaluate supplier quotes side by side."
                    action={
                      <Link
                        href="/comparisons/new"
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        + New Comparison
                      </Link>
                    }
                  />
                ) : (
                  <DataTable
                    rowKey={(c) => c.id}
                    rows={comparisons.slice(0, 5)}
                    columns={[
                      {
                        key: "title",
                        header: "Comparison",
                        sortValue: (c) => c.title,
                        render: (c) => (
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/comparisons/${c.id}`}
                              className="font-medium text-slate-900 hover:text-indigo-600"
                            >
                              {c.title}
                            </Link>
                            {isDemoRecord(c.id) && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                Demo
                              </span>
                            )}
                          </div>
                        ),
                      },
                      {
                        key: "suppliers",
                        header: "Quotes",
                        sortValue: (c) => c.deterministic_summary.rows.length,
                        render: (c) => (
                          <span className="tabular-nums text-xs font-medium text-slate-700">
                            {c.deterministic_summary.rows.length} suppliers
                          </span>
                        ),
                      },
                      {
                        key: "lowest",
                        header: "Lowest Landed",
                        sortValue: (c) => c.deterministic_summary.lowest_total_amount,
                        render: (c) => (
                          <div className="text-xs">
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {c.deterministic_summary.currency}{" "}
                              {c.deterministic_summary.lowest_total_amount.toLocaleString()}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {c.deterministic_summary.lowest_total_supplier ?? "—"}
                            </span>
                          </div>
                        ),
                      },
                      {
                        key: "status",
                        header: "Status",
                        sortValue: (c) => c.status,
                        render: (c) => <StatusBadge status={c.status} />,
                      },
                      {
                        key: "open",
                        header: "",
                        render: (c) => (
                          <Link
                            href={`/comparisons/${c.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            Open <ArrowRight className="h-3 w-3" />
                          </Link>
                        ),
                      },
                    ]}
                  />
                )}
              </section>

              {/* Pending Actions */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Pending Actions
                  </h2>
                  <Link
                    href="/risk-analysis"
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Risk center
                  </Link>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-100 shadow-2xs">
                  {pendingActions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-8 text-center">
                      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                      <p className="mt-2 text-xs font-medium text-slate-900">
                        No pending actions
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        All quotations and comparisons are up to date.
                      </p>
                    </div>
                  ) : (
                    pendingActions.map((act) => (
                      <Link
                        key={act.id}
                        href={act.href}
                        className="flex items-start gap-3 p-3.5 hover:bg-slate-50/80 transition-colors"
                      >
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            act.tone === "critical"
                              ? "text-rose-600"
                              : act.tone === "warning"
                              ? "text-amber-600"
                              : "text-indigo-600"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {act.title}
                            </p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                act.tone === "critical"
                                  ? "bg-rose-50 text-rose-700"
                                  : act.tone === "warning"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-indigo-50 text-indigo-700"
                              }`}
                            >
                              {act.badge}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {act.description}
                          </p>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Supplier Overview + Recent Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Supplier Overview
                  </h2>
                  <Link
                    href="/suppliers"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Directory <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-100 shadow-2xs">
                  {supplierOverview.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      No suppliers recorded yet.
                    </p>
                  ) : (
                    supplierOverview.slice(0, 4).map((sup) => (
                      <div
                        key={sup.id}
                        className="flex items-center justify-between gap-3 p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {sup.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {sup.country ?? "Global"} • {sup.payment_terms_default ?? "Terms TBD"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-semibold text-slate-900 tabular-nums">
                            {sup.avgQuote != null ? `₹${sup.avgQuote.toLocaleString("en-IN")} avg` : "No quotes"}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {sup.quoteCount} quotation{sup.quoteCount === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Recent Activity
                  </h2>
                  <Link
                    href="/files"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    File manager <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-100 shadow-2xs">
                  {recentActivity.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      No recent activity.
                    </p>
                  ) : (
                    recentActivity.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="flex items-center justify-between gap-3 p-3.5 hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                            {item.icon === "doc" && <FileText className="h-3.5 w-3.5" />}
                            {item.icon === "cmp" && <GitCompare className="h-3.5 w-3.5" />}
                            {item.icon === "rec" && <Sparkles className="h-3.5 w-3.5 text-indigo-600" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-900">
                              {item.label}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {item.detail}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {new Date(item.time).toLocaleDateString()}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
