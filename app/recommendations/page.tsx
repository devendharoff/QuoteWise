"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import {
  fetchAllRecommendations,
  fetchAllRisks,
  fetchComparisons,
  saveDecisionApi,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  Recommendation,
  RiskFinding,
  SupplierComparisonRow,
} from "@/lib/types/domain";
import {
  Sparkles,
  Award,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  FileDown,
  ArrowRight,
  X,
} from "lucide-react";

interface PriorityWeights {
  cost: number;
  delivery: number;
  quality: number;
  warranty: number;
  payment: number;
}

function scoreRow(
  row: SupplierComparisonRow,
  allRows: SupplierComparisonRow[],
  risks: RiskFinding[],
  weights: PriorityWeights
) {
  const minCost = Math.min(...allRows.map((r) => r.computed_total));
  const maxCost = Math.max(...allRows.map((r) => r.computed_total));
  const costScore =
    maxCost === minCost
      ? 95
      : Math.round(100 - ((row.computed_total - minCost) / (maxCost - minCost)) * 35);

  const deliveryScore =
    row.delivery_days == null
      ? 40
      : row.delivery_days <= 10
      ? 96
      : row.delivery_days <= 18
      ? 78
      : 52;

  const specRisks = risks.filter(
    (r) =>
      r.supplier_name === row.supplier_name &&
      r.category.toLowerCase().includes("spec")
  ).length;
  const qualityScore = Math.max(30, (row.quantity_match ? 95 : 60) - specRisks * 20);

  const wText = (row.warranty_terms ?? "").toLowerCase();
  const warrantyScore = !row.warranty_terms
    ? 20
    : wText.includes("5-year") || wText.includes("onsite")
    ? 96
    : wText.includes("3-year")
    ? 85
    : 65;

  const pText = (row.payment_terms ?? "").toLowerCase();
  const paymentScore = !row.payment_terms
    ? 40
    : pText.includes("net 45") || pText.includes("net 60")
    ? 96
    : pText.includes("net 30")
    ? 85
    : pText.includes("upfront")
    ? 38
    : 70;

  const totalWeight =
    weights.cost + weights.delivery + weights.quality + weights.warranty + weights.payment || 1;

  const weighted = Math.round(
    (costScore * weights.cost +
      deliveryScore * weights.delivery +
      qualityScore * weights.quality +
      warrantyScore * weights.warranty +
      paymentScore * weights.payment) /
      totalWeight
  );

  return {
    weighted,
    breakdown: {
      cost: costScore,
      delivery: deliveryScore,
      quality: qualityScore,
      warranty: warrantyScore,
      payment: paymentScore,
    },
  };
}

export default function RecommendationsPage() {
  const { toast } = useToast();
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [selectedCmpId, setSelectedCmpId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [weights, setWeights] = useState<PriorityWeights>({
    cost: 25,
    delivery: 20,
    quality: 25,
    warranty: 15,
    payment: 15,
  });

  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [approvedBy, setApprovedBy] = useState("Alex Morgan");
  const [savingDecision, setSavingDecision] = useState(false);

  useEffect(() => {
    Promise.all([fetchAllRecommendations(), fetchComparisons(), fetchAllRisks()])
      .then(([recList, cmpList, riskList]) => {
        setRecs(recList);
        setComparisons(cmpList);
        setRisks(riskList);
        const defaultCmp =
          cmpList.find((c) => recList.some((r) => r.comparison_id === c.id)) ?? cmpList[0];
        if (defaultCmp) setSelectedCmpId(defaultCmp.id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load recommendations"))
      .finally(() => setLoading(false));
  }, []);

  const activeCmp = useMemo(
    () => comparisons.find((c) => c.id === selectedCmpId) ?? null,
    [comparisons, selectedCmpId]
  );

  const activeRec = useMemo(
    () => recs.find((r) => r.comparison_id === selectedCmpId) ?? null,
    [recs, selectedCmpId]
  );

  const activeRisks = useMemo(
    () => risks.filter((r) => r.comparison_id === selectedCmpId),
    [risks, selectedCmpId]
  );

  const scoredSuppliers = useMemo(() => {
    if (!activeCmp) return [];
    const rows = activeCmp.deterministic_summary.rows;
    return rows
      .map((row) => ({
        row,
        ...scoreRow(row, rows, activeRisks, weights),
      }))
      .sort((a, b) => b.weighted - a.weighted);
  }, [activeCmp, activeRisks, weights]);

  const topSimulated = scoredSuppliers[0] ?? null;

  const missingInfoList = useMemo(() => {
    if (!activeCmp) return [];
    const list: string[] = [];
    activeCmp.deterministic_summary.rows.forEach((r) => {
      const missing: string[] = [];
      if (r.delivery_days == null) missing.push("delivery lead time");
      if (!r.warranty_terms) missing.push("warranty terms");
      if (!r.payment_terms) missing.push("payment terms");
      if (missing.length > 0) {
        list.push(`${r.supplier_name}: missing ${missing.join(", ")}`);
      }
    });
    return list;
  }, [activeCmp]);

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCmp || !topSimulated) return;
    setSavingDecision(true);
    try {
      await saveDecisionApi(activeCmp.id, {
        selected_quotation_id: topSimulated.row.quotation_id,
        selected_supplier_id: topSimulated.row.supplier_id,
        selected_supplier_name: topSimulated.row.supplier_name,
        final_agreed_amount: topSimulated.row.computed_total,
        currency: topSimulated.row.currency,
        decision_notes:
          decisionNotes ||
          `Approved based on weighted decision priorities (Score ${topSimulated.weighted}/100).`,
        approved_by: approvedBy || "Alex Morgan",
      });
      setDecisionOpen(false);
      toast({
        title: "Decision saved",
        description: `Awarded to ${topSimulated.row.supplier_name}.`,
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save decision");
    } finally {
      setSavingDecision(false);
    }
  };

  const handleExportReport = async () => {
    if (!activeCmp) return;
    try {
      const res = await fetch(`/api/reports/${activeCmp.id}/generate?format=markdown`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quotewise-recommendation-${activeCmp.id.slice(0, 8)}.md`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Recommendation report exported", variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  return (
    <AppShell
      title="AI Recommendation"
      subtitle="Executive decision summary with configurable procurement priorities and evidence-backed scoring"
      actions={
        comparisons.length > 0 && (
          <select
            value={selectedCmpId}
            onChange={(e) => setSelectedCmpId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            {comparisons.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading executive recommendations..." />
        ) : !activeCmp ? (
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="No comparisons available"
            description="Create a supplier comparison first to review AI recommendations and priority scoring."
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
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left 2 Columns: Executive Summary + Score Breakdown */}
            <div className="lg:col-span-2 space-y-6">
              {/* Executive Decision Card */}
              <section className="rounded-xl border border-indigo-200/90 bg-white p-6 shadow-2xs space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      <Award className="h-3.5 w-3.5" />
                      Executive Recommendation
                    </span>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">
                      {topSimulated?.row.supplier_name ?? activeRec?.recommended_supplier_name ?? "—"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Based on your current priority weights • Never invents missing supplier data
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2 text-center">
                      <span className="block text-[10px] font-semibold uppercase text-indigo-700">
                        Suitability
                      </span>
                      <span className="text-xl font-bold text-indigo-950 tabular-nums">
                        {topSimulated?.weighted ?? activeRec?.overall_score ?? 0}/100
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-center">
                      <span className="block text-[10px] font-semibold uppercase text-slate-500">
                        Estimated Total
                      </span>
                      <span className="text-xl font-bold text-slate-900 tabular-nums">
                        {topSimulated
                          ? `${topSimulated.row.currency} ${topSimulated.row.computed_total.toLocaleString()}`
                          : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Key Reasons */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Key Reasons
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    {activeRec?.rationale ??
                      `${topSimulated?.row.supplier_name} achieves the highest weighted suitability score (${topSimulated?.weighted}/100) across cost, delivery speed, spec compliance, warranty, and payment terms.`}
                  </p>
                </div>

                {/* Trade-offs, Detected Risks, Missing Info */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                    <h4 className="text-xs font-semibold text-slate-900">
                      Potential Trade-offs
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                      {(activeRec?.key_trade_offs?.length
                        ? activeRec.key_trade_offs
                        : ["Review price vs warranty and lead-time balance across bids."]
                      ).map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3.5">
                    <h4 className="text-xs font-semibold text-rose-900">
                      Detected Risks ({activeRisks.length})
                    </h4>
                    {activeRisks.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No risks logged yet.</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 text-xs text-rose-900/90">
                        {activeRisks.slice(0, 3).map((r) => (
                          <li key={r.id} className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-600" />
                            <span>
                              <strong>{r.supplier_name}:</strong> {r.title}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5">
                    <h4 className="text-xs font-semibold text-amber-900">
                      Missing Information
                    </h4>
                    {missingInfoList.length === 0 ? (
                      <p className="mt-2 flex items-center gap-1 text-xs text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        All core terms present.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 text-xs text-amber-900/90 list-disc pl-4">
                        {missingInfoList.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <Link
                    href={`/comparisons/${activeCmp.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Review Recommendation
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleExportReport}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Export Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Save Decision
                  </button>
                </div>
              </section>

              {/* Supplier Comparison Score Breakdown */}
              <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Supplier Comparison Score Breakdown
                  </h3>
                  <p className="text-xs text-slate-500">
                    Scores adjust live based on your priority weights on the right.
                  </p>
                </div>

                <div className="space-y-4">
                  {scoredSuppliers.map((item, idx) => (
                    <div
                      key={item.row.quotation_id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        idx === 0
                          ? "border-indigo-300 bg-indigo-50/30"
                          : "border-slate-200/80 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.row.supplier_name}
                          </span>
                          {idx === 0 && <StatusBadge status="recommended" label="Top Match" />}
                        </div>
                        <div className="flex items-center gap-3 text-xs tabular-nums">
                          <span className="text-slate-600">
                            {item.row.currency} {item.row.computed_total.toLocaleString()}
                          </span>
                          <span className="font-bold text-indigo-700">
                            {item.weighted}/100
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                        {(
                          [
                            ["Cost", item.breakdown.cost],
                            ["Delivery", item.breakdown.delivery],
                            ["Quality", item.breakdown.quality],
                            ["Warranty", item.breakdown.warranty],
                            ["Payment", item.breakdown.payment],
                          ] as const
                        ).map(([label, val]) => (
                          <div key={label} className="space-y-1">
                            <div className="flex justify-between text-[11px] text-slate-600">
                              <span>{label}</span>
                              <span className="font-semibold tabular-nums">{val}</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full ${
                                  val >= 80
                                    ? "bg-emerald-500"
                                    : val >= 55
                                    ? "bg-indigo-500"
                                    : "bg-amber-500"
                                }`}
                                style={{ width: `${val}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Right Column: Decision Priorities Configurator */}
            <aside className="space-y-4">
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Decision Priorities
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Adjust weights to see how priorities shift the recommendation
                    </p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {(
                    [
                      ["cost", "Cost Efficiency"],
                      ["delivery", "Delivery Speed"],
                      ["quality", "Quality & Spec Match"],
                      ["warranty", "Warranty Coverage"],
                      ["payment", "Payment Flexibility"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{label}</span>
                        <span className="font-mono font-semibold text-indigo-600">
                          {weights[key]}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        step={5}
                        value={weights[key]}
                        onChange={(e) =>
                          setWeights((prev) => ({
                            ...prev,
                            [key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-1.5">
                  <p className="font-semibold text-slate-900">
                    How priorities affect this recommendation
                  </p>
                  <p>
                    {weights.cost >= 35
                      ? "High cost weighting favors lower landed totals, even if warranty or payment terms carry higher risk."
                      : weights.warranty >= 25 || weights.quality >= 30
                      ? "Emphasizing quality and warranty penalizes suppliers with missing warranty terms or spec mismatches."
                      : "Balanced weights reward suppliers with strong spec compliance, predictable delivery, and zero hidden-fee surprises."}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Save Decision Modal */}
        {decisionOpen && topSimulated && activeCmp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Save Supplier Award Decision
                </h3>
                <button
                  type="button"
                  onClick={() => setDecisionOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveDecision} className="mt-4 space-y-4">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs">
                  <p className="font-semibold text-indigo-950">
                    Selected: {topSimulated.row.supplier_name}
                  </p>
                  <p className="text-indigo-800">
                    Total Landed Cost: {topSimulated.row.currency}{" "}
                    {topSimulated.row.computed_total.toLocaleString()}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Approved By
                  </label>
                  <input
                    type="text"
                    required
                    value={approvedBy}
                    onChange={(e) => setApprovedBy(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Approval Notes
                  </label>
                  <textarea
                    rows={3}
                    value={decisionNotes}
                    onChange={(e) => setDecisionNotes(e.target.value)}
                    placeholder="Document why this supplier was selected..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDecisionOpen(false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDecision}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {savingDecision ? "Saving..." : "Confirm & Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
