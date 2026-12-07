"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import {
  analyzeComparisonApi,
  fetchComparisonDetail,
  recommendComparisonApi,
  saveDecisionApi,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  FinalDecision,
  PurchaseRequest,
  Recommendation,
  RiskFinding,
} from "@/lib/types/domain";
import { ShieldAlert, Sparkles, CheckCircle2, FileDown } from "lucide-react";

export default function ComparisonDetailPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Supplier Comparison">
          <LoadingState message="Loading comparison..." />
        </AppShell>
      }
    >
      <ComparisonDetailContent />
    </Suspense>
  );
}

function ComparisonDetailContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [decision, setDecision] = useState<FinalDecision | null>(null);
  const [pr, setPr] = useState<PurchaseRequest | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);

  const [selectedQuotationId, setSelectedQuotationId] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [approvedBy, setApprovedBy] = useState("Procurement Lead");

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await fetchComparisonDetail(id);
      setComparison(data.comparison);
      setRisks(data.riskFindings);
      setRecommendation(data.recommendation);
      setDecision(data.decision);
      setPr(data.purchaseRequest);

      const defaultRow =
        data.comparison.deterministic_summary.rows.find(
          (r) => r.quotation_id === data.recommendation?.recommended_quotation_id
        ) ?? data.comparison.deterministic_summary.rows[0];
      if (defaultRow) {
        setSelectedQuotationId(defaultRow.quotation_id);
      }
      if (data.decision) {
        setDecisionNotes(data.decision.decision_notes);
        setApprovedBy(data.decision.approved_by);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comparison");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    if (!id) return;
    fetchComparisonDetail(id)
      .then((data) => {
        if (!active) return;
        setComparison(data.comparison);
        setRisks(data.riskFindings);
        setRecommendation(data.recommendation);
        setDecision(data.decision);
        setPr(data.purchaseRequest);
        const defaultRow =
          data.comparison.deterministic_summary.rows.find(
            (r) => r.quotation_id === data.recommendation?.recommended_quotation_id
          ) ?? data.comparison.deterministic_summary.rows[0];
        if (defaultRow) setSelectedQuotationId(defaultRow.quotation_id);
        if (data.decision) {
          setDecisionNotes(data.decision.decision_notes);
          setApprovedBy(data.decision.approved_by);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load comparison");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleAnalyzeRisks = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      await analyzeComparisonApi(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Risk analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRecommend = async () => {
    setRecommending(true);
    setError(null);
    try {
      await recommendComparisonApi(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recommendation failed");
    } finally {
      setRecommending(false);
    }
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comparison) return;
    const chosen = comparison.deterministic_summary.rows.find(
      (r) => r.quotation_id === selectedQuotationId
    );
    if (!chosen) return;

    setSavingDecision(true);
    setError(null);
    try {
      await saveDecisionApi(id, {
        selected_quotation_id: chosen.quotation_id,
        selected_supplier_id: chosen.supplier_id,
        selected_supplier_name: chosen.supplier_name,
        final_agreed_amount: chosen.computed_total,
        currency: chosen.currency,
        decision_notes: decisionNotes,
        approved_by: approvedBy,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save decision");
    } finally {
      setSavingDecision(false);
    }
  };

  const handleDownloadReport = async () => {
    const res = await fetch(`/api/reports/${id}/generate?format=markdown`, {
      method: "POST",
    });
    if (!res.ok) {
      setError("Failed to generate report");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `quotewise-report-${id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !comparison) {
    return (
      <AppShell title="Supplier Comparison">
        <LoadingState message="Loading comparison details..." />
      </AppShell>
    );
  }

  const summary = comparison.deterministic_summary;

  return (
    <AppShell
      title={comparison.title}
      subtitle={`${pr?.reference_code ?? ""} • Deterministic financial comparison, AI risk analysis, and final award`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAnalyzeRisks}
            disabled={analyzing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            {analyzing ? "Analyzing..." : "Run AI Risk Analysis"}
          </button>
          <button
            type="button"
            onClick={handleRecommend}
            disabled={recommending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {recommending ? "Generating..." : "Generate AI Recommendation"}
          </button>
          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <FileDown className="h-4 w-4" />
            Download Report
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {/* Deterministic Summary Table */}
        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-slate-900">
              Deterministic Supplier Matrix
            </h2>
            <StatusBadge status={comparison.status} />
          </div>
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Subtotal</th>
                <th className="px-4 py-3">Tax + Ship + Other</th>
                <th className="px-4 py-3">Computed Total</th>
                <th className="px-4 py-3">Vs Lowest</th>
                <th className="px-4 py-3">Qty Check</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3">Payment / Warranty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.rows.map((row) => (
                <tr key={row.quotation_id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {row.supplier_name}
                    <p className="text-xs font-normal text-slate-500">{row.file_name}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {row.currency} {row.subtotal.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {(row.tax_amount + row.shipping_cost + row.other_charges).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">
                    {row.currency} {row.computed_total.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {row.price_delta_from_lowest === 0 ? (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                        Lowest
                      </span>
                    ) : (
                      `+${row.currency} ${row.price_delta_from_lowest.toLocaleString()} (+${row.price_delta_pct}%)`
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={row.quantity_match ? "Completed" : "Failed"}
                      label={`${row.total_quantity}/${row.required_quantity}`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {row.delivery_days != null ? `${row.delivery_days} days` : "N/A"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p>{row.payment_terms ?? "—"}</p>
                    <p className="text-slate-400">{row.warranty_terms ?? "—"}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Risk Findings & AI Recommendation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              AI Risk Findings ({risks.length})
            </h3>
            {comparison.spec_comparison_notes && (
              <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                {comparison.spec_comparison_notes}
              </p>
            )}
            <div className="mt-4 space-y-3">
              {risks.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Click &ldquo;Run AI Risk Analysis&rdquo; to evaluate commercial, delivery, and compliance risks.
                </p>
              ) : (
                risks.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {r.supplier_name}: {r.title}
                      </span>
                      <StatusBadge status={r.severity} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{r.description}</p>
                    <p className="mt-1.5 text-xs font-medium text-indigo-700">
                      Mitigation: {r.mitigation}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              AI Recommendation
            </h3>
            {!recommendation ? (
              <p className="mt-3 text-sm text-slate-500">
                Click &ldquo;Generate AI Recommendation&rdquo; to score suppliers and explain trade-offs.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-indigo-50 p-3.5">
                  <div>
                    <span className="text-xs font-medium text-indigo-700">
                      Recommended Supplier
                    </span>
                    <p className="text-lg font-bold text-indigo-950">
                      {recommendation.recommended_supplier_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-indigo-700">Score</span>
                    <p className="text-lg font-bold text-indigo-950">
                      {recommendation.overall_score}/100
                    </p>
                  </div>
                </div>
                <p className="text-slate-700">{recommendation.rationale}</p>
                {recommendation.key_trade_offs.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">
                      Key Trade-offs
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600">
                      {recommendation.key_trade_offs.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Final Decision */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Final Procurement Decision
            </h3>
            {decision && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Approved by {decision.approved_by}
              </span>
            )}
          </div>

          <form onSubmit={handleSaveDecision} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Selected Supplier *
              </label>
              <select
                value={selectedQuotationId}
                onChange={(e) => setSelectedQuotationId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {summary.rows.map((r) => (
                  <option key={r.quotation_id} value={r.quotation_id}>
                    {r.supplier_name} ({r.currency} {r.computed_total.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Approved By *
              </label>
              <input
                type="text"
                required
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Decision Rationale *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="Reason for final award"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={savingDecision}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingDecision ? "Saving Decision..." : "Save Final Decision"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
