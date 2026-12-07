"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatsCards } from "@/components/ui/StatsCards";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import {
  fetchAllRecommendations,
  fetchAllRisks,
  fetchComparisons,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  Recommendation,
  RiskFinding,
} from "@/lib/types/domain";
import {
  FileDown,
  FileBarChart2,
  PiggyBank,
  GitCompare,
  ShieldAlert,
  Award,
  Printer,
} from "lucide-react";

export default function ReportsPage() {
  const { toast } = useToast();
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchComparisons(), fetchAllRecommendations(), fetchAllRisks()])
      .then(([cmpList, recList, riskList]) => {
        setComparisons(cmpList);
        setRecommendations(recList);
        setRisks(riskList);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load reports"))
      .finally(() => setLoading(false));
  }, []);

  const totalSavings = useMemo(() => {
    const recSum = recommendations.reduce(
      (sum, r) => sum + (r.cost_savings_estimate ?? 0),
      0
    );
    return recSum > 0
      ? recSum
      : comparisons.reduce((sum, c) => sum + c.deterministic_summary.spread_amount, 0);
  }, [recommendations, comparisons]);

  const riskDistribution = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    risks.forEach((r) => {
      if (r.severity in counts) counts[r.severity as keyof typeof counts] += 1;
    });
    return counts;
  }, [risks]);

  const monthlyTrends = useMemo(() => {
    const map: Record<string, number> = {};
    comparisons.forEach((c) => {
      const d = new Date(c.created_at);
      const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      map[label] = (map[label] ?? 0) + 1;
    });
    return Object.entries(map);
  }, [comparisons]);

  const downloadPdfReport = async (cmp: ComparisonResult) => {
    setError(null);
    try {
      const res = await fetch(`/api/reports/${cmp.id}/generate?format=pdf`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to generate PDF report");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quotewise-report-${cmp.id.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "PDF report downloaded", variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF generation failed");
    }
  };

  const downloadFile = async (id: string, format: "markdown" | "json" | "csv") => {
    setError(null);
    try {
      const res = await fetch(`/api/reports/${id}/generate?format=${format}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to generate report");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "json" ? "json" : format === "csv" ? "csv" : "md";
      a.download = `quotewise-report-${id.slice(0, 8)}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()} report`, variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  };

  return (
    <AppShell
      title="Reports"
      subtitle="Procurement summaries, estimated savings, risk distribution, and downloadable PDF reports"
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading procurement reports..." />
        ) : (
          <>
            <StatsCards
              items={[
                {
                  label: "Comparison Reports",
                  value: comparisons.length,
                  hint: `${comparisons.filter((c) => c.status === "decided").length} finalized awards`,
                  icon: <GitCompare className="h-4 w-4" />,
                  tone: "accent",
                },
                {
                  label: "Estimated Savings",
                  value: `₹${totalSavings.toLocaleString("en-IN")}`,
                  hint: "Across evaluated comparisons",
                  icon: <PiggyBank className="h-4 w-4" />,
                  tone: "positive",
                },
                {
                  label: "Suppliers Recommended",
                  value: recommendations.length,
                  hint: "Evidence-backed awards",
                  icon: <Award className="h-4 w-4" />,
                  tone: "default",
                },
                {
                  label: "Risks Audited",
                  value: risks.length,
                  hint: `${riskDistribution.critical + riskDistribution.high} high or critical`,
                  icon: <ShieldAlert className="h-4 w-4" />,
                  tone: "warning",
                },
              ]}
            />

            {/* Risk Distribution + Monthly Comparison Trends */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Risk Distribution
                  </h2>
                  <p className="text-xs text-slate-500">
                    Breakdown of detected commercial and delivery risks by severity
                  </p>
                </div>
                <div className="space-y-2.5">
                  {(
                    [
                      ["Critical", riskDistribution.critical, "bg-rose-600"],
                      ["High", riskDistribution.high, "bg-orange-500"],
                      ["Medium", riskDistribution.medium, "bg-amber-400"],
                      ["Low", riskDistribution.low, "bg-emerald-500"],
                    ] as const
                  ).map(([label, count, color]) => {
                    const pct = risks.length > 0 ? Math.round((count / risks.length) * 100) : 0;
                    return (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{label}</span>
                          <span className="tabular-nums text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Monthly Comparison Trends &amp; Selection History
                  </h2>
                  <p className="text-xs text-slate-500">
                    Comparisons completed by month and top recommended suppliers
                  </p>
                </div>

                {monthlyTrends.length === 0 ? (
                  <p className="text-xs text-slate-500">No trend data yet.</p>
                ) : (
                  <div className="space-y-3">
                    {monthlyTrends.map(([month, count]) => (
                      <div key={month} className="flex items-center gap-3 text-xs">
                        <span className="w-16 font-medium text-slate-600">{month}</span>
                        <div className="flex-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-indigo-600"
                            style={{
                              width: `${Math.min(100, count * 35)}%`,
                            }}
                          />
                        </div>
                        <span className="w-20 text-right font-semibold text-slate-800 tabular-nums">
                          {count} review{count === 1 ? "" : "s"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {recommendations.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Recent Supplier Selections
                    </p>
                    {recommendations.slice(0, 3).map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-800">
                          {rec.recommended_supplier_name}
                        </span>
                        <span className="text-slate-500">
                          Score {rec.overall_score}/100
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Individual Comparison Reports Table */}
            {comparisons.length === 0 ? (
              <EmptyState
                icon={<FileBarChart2 className="h-8 w-8" />}
                title="No reports available yet"
                description="Create a supplier comparison to generate downloadable procurement reports."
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
                rows={comparisons}
                columns={[
                  {
                    key: "title",
                    header: "Comparison Summary",
                    sortValue: (c) => c.title,
                    render: (c) => (
                      <Link
                        href={`/comparisons/${c.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {c.title}
                      </Link>
                    ),
                  },
                  {
                    key: "suppliers",
                    header: "Suppliers",
                    sortValue: (c) => c.deterministic_summary.rows.length,
                    render: (c) => `${c.deterministic_summary.rows.length} vendors`,
                  },
                  {
                    key: "lowest",
                    header: "Lowest Quote",
                    sortValue: (c) => c.deterministic_summary.lowest_total_amount,
                    render: (c) => (
                      <span className="text-xs tabular-nums">
                        {c.deterministic_summary.lowest_total_supplier ?? "N/A"} (
                        {c.deterministic_summary.currency}{" "}
                        {c.deterministic_summary.lowest_total_amount.toLocaleString()})
                      </span>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    sortValue: (c) => c.status,
                    render: (c) => <StatusBadge status={c.status} />,
                  },
                  {
                    key: "actions",
                    header: "Download Report",
                    render: (c) => (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadPdfReport(c)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0e0e0e] px-2.5 py-1 text-xs font-semibold text-[#f3f4ef] hover:bg-[#d72424] transition-colors"
                        >
                          <Printer className="h-3 w-3" />
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFile(c.id, "csv")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileDown className="h-3 w-3" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFile(c.id, "markdown")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileDown className="h-3 w-3" />
                          MD
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFile(c.id, "json")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileDown className="h-3 w-3" />
                          JSON
                        </button>
                      </div>
                    ),
                  },
                ]}
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
