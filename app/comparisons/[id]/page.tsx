"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { useToast } from "@/components/ui/ToastProvider";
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
  SupplierComparisonRow,
} from "@/lib/types/domain";
import {
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  FileDown,
  AlertTriangle,
  Truck,
  ShieldCheck,
  DollarSign,
  Award,
  Layers,
  Table2,
  BarChart3,
  Printer,
} from "lucide-react";

type ViewMode = "summary" | "detailed" | "cost";

function warrantyScore(warranty: string | null): number {
  if (!warranty) return 0;
  const lower = warranty.toLowerCase();
  const yearsMatch = lower.match(/(\d+)\s*-?\s*year/);
  const years = yearsMatch ? Number(yearsMatch[1]) : 1;
  const onsiteBonus = lower.includes("onsite") ? 2 : 0;
  return years * 10 + onsiteBonus;
}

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
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [decision, setDecision] = useState<FinalDecision | null>(null);
  const [pr, setPr] = useState<PurchaseRequest | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("summary");
  const [analyzing, setAnalyzing] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);

  const [selectedQuotationId, setSelectedQuotationId] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [approvedBy, setApprovedBy] = useState("Alex Morgan");

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await fetchComparisonDetail(id);
      setComparison(data.comparison);
      setRisks(data.riskFindings);
      setRecommendation(data.recommendation);
      setDecision(data.decision);
      setPr(data.purchaseRequest);

      if (data.decision) {
        setSelectedQuotationId(data.decision.selected_quotation_id ?? "");
        setDecisionNotes(data.decision.decision_notes);
        setApprovedBy(data.decision.approved_by);
      } else if (data.recommendation?.recommended_quotation_id) {
        setSelectedQuotationId(data.recommendation.recommended_quotation_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comparison");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(
    () => comparison?.deterministic_summary.rows ?? [],
    [comparison]
  );

  const highlights = useMemo(() => {
    if (rows.length === 0) {
      return {
        bestCostId: null as string | null,
        fastestDeliveryId: null as string | null,
        bestWarrantyId: null as string | null,
      };
    }
    const bestCostId = comparison?.deterministic_summary.lowest_total_quotation_id ?? null;

    const withDelivery = rows.filter((r) => r.delivery_days != null);
    const fastestDeliveryId =
      withDelivery.length > 0
        ? [...withDelivery].sort((a, b) => (a.delivery_days ?? 999) - (b.delivery_days ?? 999))[0]
            .quotation_id
        : null;

    const withWarranty = rows.filter((r) => r.warranty_terms != null);
    const bestWarrantyId =
      withWarranty.length > 0
        ? [...withWarranty].sort(
            (a, b) => warrantyScore(b.warranty_terms) - warrantyScore(a.warranty_terms)
          )[0].quotation_id
        : null;

    return { bestCostId, fastestDeliveryId, bestWarrantyId };
  }, [rows, comparison]);

  const handleAnalyzeRisks = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      await analyzeComparisonApi(id);
      await load();
      toast({
        title: "AI Risk Analysis complete",
        description: "Hidden charges, missing fields, and term risks updated.",
        variant: "success",
      });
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
      toast({
        title: "AI Recommendation generated",
        description: "Review rationale and trade-offs below.",
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recommendation failed");
    } finally {
      setRecommending(false);
    }
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comparison || !selectedQuotationId) {
      setError("Select a supplier before approving the decision.");
      return;
    }
    const row = rows.find((r) => r.quotation_id === selectedQuotationId);
    if (!row) return;

    setSavingDecision(true);
    setError(null);
    try {
      await saveDecisionApi(id, {
        selected_quotation_id: row.quotation_id,
        selected_supplier_id: row.supplier_id,
        selected_supplier_name: row.supplier_name,
        final_agreed_amount: row.computed_total,
        currency: row.currency,
        decision_notes: decisionNotes || "Approved after side-by-side comparison and risk review.",
        approved_by: approvedBy || "Alex Morgan",
      });
      await load();
      toast({
        title: "Decision saved",
        description: `Awarded to ${row.supplier_name}.`,
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save decision");
    } finally {
      setSavingDecision(false);
    }
  };

  const handleDownloadReport = async (format: "markdown" | "json" | "csv" | "pdf") => {
    try {
      const res = await fetch(`/api/reports/${id}/generate?format=${format}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to generate report");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext =
        format === "json"
          ? "json"
          : format === "csv"
          ? "csv"
          : format === "pdf"
          ? "pdf"
          : "md";
      a.download = `quotewise-comparison-${id.slice(0, 8)}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()} report`, variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  const getRowMissingCount = (row: SupplierComparisonRow) => {
    let count = 0;
    if (row.delivery_days == null) count++;
    if (!row.payment_terms) count++;
    if (!row.warranty_terms) count++;
    return count;
  };

  const getRowSpecMismatch = (row: SupplierComparisonRow) => {
    if (!row.quantity_match) return true;
    const riskMatch = risks.some(
      (r) =>
        r.supplier_name === row.supplier_name &&
        r.category.toLowerCase().includes("spec")
    );
    return riskMatch;
  };

  const maxTotal = useMemo(
    () => Math.max(...rows.map((r) => r.computed_total), 1),
    [rows]
  );

  return (
    <AppShell
      title={comparison ? comparison.title : "Supplier Comparison"}
      subtitle={
        pr
          ? `${pr.reference_code} • Required Qty: ${pr.required_quantity}${
              pr.budget_amount
                ? ` • Budget: ${pr.currency} ${pr.budget_amount.toLocaleString()}`
                : ""
            }`
          : "Side-by-side supplier quotation matrix"
      }
      actions={
        comparison && (
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleAnalyzeRisks}
              disabled={analyzing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              {analyzing ? "Analyzing..." : "Run Risk Analysis"}
            </button>
            <button
              type="button"
              onClick={handleRecommend}
              disabled={recommending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e0e0e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {recommending ? "Generating..." : "AI Recommendation"}
            </button>
            <button
              type="button"
              onClick={() => handleDownloadReport("pdf")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => handleDownloadReport("csv")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => handleDownloadReport("markdown")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              Markdown
            </button>
          </div>
        )
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Building side-by-side comparison matrix..." />
        ) : !comparison ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Comparison not found.
          </div>
        ) : (
          <>
            {/* Executive Highlight Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Lowest Landed Cost
                </span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {comparison.deterministic_summary.currency}{" "}
                  {comparison.deterministic_summary.lowest_total_amount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500">
                  {comparison.deterministic_summary.lowest_total_supplier ?? "—"} (not auto-selected)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Fastest Delivery
                </span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {comparison.deterministic_summary.fastest_delivery_days != null
                    ? `${comparison.deterministic_summary.fastest_delivery_days} days`
                    : "Not stated"}
                </p>
                <p className="text-xs text-slate-500">
                  {comparison.deterministic_summary.fastest_delivery_supplier ?? "—"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Quote Spread
                </span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {comparison.deterministic_summary.currency}{" "}
                  {comparison.deterministic_summary.spread_amount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500">
                  {comparison.deterministic_summary.spread_pct}% variance across {rows.length} vendors
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Detected Risks
                </span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {risks.length} findings
                </p>
                <p className="text-xs text-slate-500">
                  {risks.filter((r) => r.severity === "critical" || r.severity === "high").length}{" "}
                  high/critical
                </p>
              </div>
            </div>

            {/* View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                {[
                  { id: "summary" as ViewMode, label: "Summary View", icon: Table2 },
                  { id: "detailed" as ViewMode, label: "Detailed Comparison", icon: Layers },
                  { id: "cost" as ViewMode, label: "Cost Breakdown", icon: BarChart3 },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[#0e0e0e] text-white"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  <DollarSign className="h-3 w-3" /> Best Cost
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f4ef] px-2 py-0.5 text-[11px] font-medium text-[#0e0e0e]">
                  <Truck className="h-3 w-3" /> Fastest
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                  <AlertTriangle className="h-3 w-3" /> Missing / Mismatch
                </span>
              </div>
            </div>

            {/* VIEW 1 & 2: SIDE-BY-SIDE SUPPLIER COMPARISON MATRIX */}
            {(viewMode === "summary" || viewMode === "detailed") && (
              <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-2xs">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50/90">
                    <tr>
                      <th className="w-52 px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 align-top">
                        Comparison Criteria
                      </th>
                      {rows.map((row) => {
                        const isBestCost = row.quotation_id === highlights.bestCostId;
                        const isFastest = row.quotation_id === highlights.fastestDeliveryId;
                        const isBestWarranty = row.quotation_id === highlights.bestWarrantyId;
                        const isRecommended =
                          recommendation?.recommended_quotation_id === row.quotation_id;
                        const isSelected = selectedQuotationId === row.quotation_id;
                        const missingCount = getRowMissingCount(row);
                        const hasSpecMismatch = getRowSpecMismatch(row);

                        return (
                          <th
                            key={row.quotation_id}
                            className={`min-w-[230px] border-l border-slate-200/80 px-4 py-4 text-left align-top ${
                              isRecommended ? "bg-[#f3f4ef]/40" : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {row.supplier_name}
                                </p>
                                <Link
                                  href={`/documents/${row.quotation_id}`}
                                  className="text-[11px] font-normal text-[#0e0e0e] hover:underline"
                                >
                                  {row.file_name}
                                </Link>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedQuotationId(row.quotation_id)}
                                className={`no-print shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  isSelected
                                    ? "bg-[#0e0e0e] text-white"
                                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {isSelected ? "Selected" : "Select"}
                              </button>
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {isRecommended && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#0e0e0e] px-2 py-0.5 text-[10px] font-semibold text-white">
                                  <Award className="h-3 w-3" />
                                  AI Recommended
                                </span>
                              )}
                              {isBestCost && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Best Total Cost
                                </span>
                              )}
                              {isFastest && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#0e0e0e]/15 bg-[#f3f4ef] px-2 py-0.5 text-[10px] font-semibold text-[#0e0e0e]">
                                  Fastest Delivery
                                </span>
                              )}
                              {isBestWarranty && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  <ShieldCheck className="h-3 w-3" />
                                  Best Warranty
                                </span>
                              )}
                              {missingCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  {missingCount} Missing Info
                                </span>
                              )}
                              {hasSpecMismatch && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                  Spec Mismatch
                                </span>
                              )}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {/* Base Price */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Base Price (Subtotal)
                      </td>
                      {rows.map((r) => (
                        <td
                          key={r.quotation_id}
                          className="border-l border-slate-100 px-4 py-3 tabular-nums text-slate-800"
                        >
                          {r.currency} {r.subtotal.toLocaleString()}
                        </td>
                      ))}
                    </tr>

                    {/* Tax */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Tax
                      </td>
                      {rows.map((r) => (
                        <td
                          key={r.quotation_id}
                          className="border-l border-slate-100 px-4 py-3 tabular-nums text-slate-700"
                        >
                          {r.currency} {r.tax_amount.toLocaleString()}
                        </td>
                      ))}
                    </tr>

                    {/* Additional Charges */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Additional Charges
                        <span className="block text-[11px] font-normal text-slate-400">
                          Shipping + handling/other
                        </span>
                      </td>
                      {rows.map((r) => {
                        const addl = r.shipping_cost + r.other_charges;
                        return (
                          <td
                            key={r.quotation_id}
                            className="border-l border-slate-100 px-4 py-3 tabular-nums"
                          >
                            <span
                              className={
                                addl > r.subtotal * 0.05
                                  ? "font-semibold text-amber-700"
                                  : "text-slate-700"
                              }
                            >
                              {r.currency} {addl.toLocaleString()}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              Ship {r.currency} {r.shipping_cost.toLocaleString()} • Other{" "}
                              {r.currency} {r.other_charges.toLocaleString()}
                            </span>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Total Landed Cost */}
                    <tr className="bg-slate-50/60">
                      <td className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                        Total Landed Cost
                      </td>
                      {rows.map((r) => {
                        const isBest = r.quotation_id === highlights.bestCostId;
                        return (
                          <td
                            key={r.quotation_id}
                            className="border-l border-slate-200/70 px-4 py-3.5 tabular-nums"
                          >
                            <div className="flex items-baseline gap-2">
                              <span className="text-base font-bold text-slate-900">
                                {r.currency} {r.computed_total.toLocaleString()}
                              </span>
                              {!isBest && r.price_delta_from_lowest > 0 && (
                                <span className="text-xs text-slate-500">
                                  (+{r.currency} {r.price_delta_from_lowest.toLocaleString()} / +
                                  {r.price_delta_pct}%)
                                </span>
                              )}
                            </div>
                            {r.within_budget != null && (
                              <span
                                className={`mt-0.5 inline-block text-[11px] font-medium ${
                                  r.within_budget ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {r.within_budget ? "Within budget" : "Exceeds budget"}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Delivery Time */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Delivery Time
                      </td>
                      {rows.map((r) => (
                        <td
                          key={r.quotation_id}
                          className="border-l border-slate-100 px-4 py-3"
                        >
                          {r.delivery_days != null ? (
                            <span className="font-medium text-slate-800 tabular-nums">
                              {r.delivery_days} days
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                              <AlertTriangle className="h-3 w-3" /> Missing
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>

                    {/* Warranty */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Warranty
                      </td>
                      {rows.map((r) => (
                        <td
                          key={r.quotation_id}
                          className="border-l border-slate-100 px-4 py-3 text-xs"
                        >
                          {r.warranty_terms ? (
                            <span className="font-medium text-slate-800">
                              {r.warranty_terms}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                              <AlertTriangle className="h-3 w-3" /> Missing Warranty
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>

                    {/* Payment Terms */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        Payment Terms
                      </td>
                      {rows.map((r) => {
                        const upfrontRisk = (r.payment_terms ?? "")
                          .toLowerCase()
                          .includes("upfront");
                        return (
                          <td
                            key={r.quotation_id}
                            className="border-l border-slate-100 px-4 py-3 text-xs"
                          >
                            {r.payment_terms ? (
                              <span
                                className={`font-medium ${
                                  upfrontRisk ? "text-amber-700" : "text-slate-800"
                                }`}
                              >
                                {r.payment_terms}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                                <AlertTriangle className="h-3 w-3" /> Missing
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Product Specifications */}
                    <tr>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600 align-top">
                        Product Specifications
                      </td>
                      {rows.map((r) => {
                        const mismatch = getRowSpecMismatch(r);
                        return (
                          <td
                            key={r.quotation_id}
                            className="border-l border-slate-100 px-4 py-3 text-xs align-top space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  r.quantity_match
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                Qty: {r.total_quantity} / {r.required_quantity}
                              </span>
                              {mismatch && (
                                <span className="inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                  Mismatch
                                </span>
                              )}
                            </div>

                            {viewMode === "detailed" ? (
                              <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                                {r.line_items.map((item, idx) => (
                                  <li key={idx} className="text-[11px] text-slate-600">
                                    <span className="font-medium text-slate-800">
                                      {item.description}
                                    </span>
                                    <span className="block text-slate-500 tabular-nums">
                                      {item.quantity} {item.unit} × {r.currency}{" "}
                                      {item.unit_price.toLocaleString()} = {r.currency}{" "}
                                      {item.line_total.toLocaleString()}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-[11px] text-slate-500">
                                {r.line_items[0]?.description ?? "See detailed view"}
                              </p>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {/* VIEW 3: COST BREAKDOWN */}
            {viewMode === "cost" && (
              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Landed Cost Breakdown
                  </h2>
                  <p className="text-xs text-slate-500">
                    Compare base subtotal against taxes, shipping, and hidden surcharges.
                  </p>
                </div>

                <div className="space-y-4">
                  {rows.map((r) => {
                    const basePct = (r.subtotal / maxTotal) * 100;
                    const taxPct = (r.tax_amount / maxTotal) * 100;
                    const addl = r.shipping_cost + r.other_charges;
                    const addlPct = (addl / maxTotal) * 100;

                    return (
                      <div
                        key={r.quotation_id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {r.supplier_name}
                          </span>
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {r.currency} {r.computed_total.toLocaleString()}
                          </span>
                        </div>

                        <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            style={{ width: `${basePct}%` }}
                            className="bg-[#0e0e0e]"
                            title={`Base: ${r.currency} ${r.subtotal.toLocaleString()}`}
                          />
                          <div
                            style={{ width: `${taxPct}%` }}
                            className="bg-slate-400"
                            title={`Tax: ${r.currency} ${r.tax_amount.toLocaleString()}`}
                          />
                          <div
                            style={{ width: `${addlPct}%` }}
                            className="bg-amber-500"
                            title={`Additional Charges: ${r.currency} ${addl.toLocaleString()}`}
                          />
                        </div>

                        <div className="flex flex-wrap gap-4 text-[11px] text-slate-600 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-[#0e0e0e]" />
                            Base: {r.currency} {r.subtotal.toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-slate-400" />
                            Tax: {r.currency} {r.tax_amount.toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-amber-500" />
                            Shipping &amp; Other: {r.currency} {addl.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Risk Findings & AI Recommendation Summary */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    AI Risk Findings ({risks.length})
                  </h2>
                  <Link
                    href="/risk-analysis"
                    className="text-xs font-medium text-[#0e0e0e] hover:underline"
                  >
                    Full Risk Analysis
                  </Link>
                </div>

                {risks.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">
                    No risks analyzed yet. Click &ldquo;Run Risk Analysis&rdquo; above to inspect hidden charges and missing terms.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {risks.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              {r.category} • {r.supplier_name}
                            </span>
                            <p className="text-xs font-semibold text-slate-900">{r.title}</p>
                          </div>
                          <StatusBadge status={r.severity} />
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{r.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    AI Executive Recommendation &amp; Award
                  </h2>
                  <Link
                    href="/recommendations"
                    className="text-xs font-medium text-[#0e0e0e] hover:underline"
                  >
                    Priority Simulator
                  </Link>
                </div>

                {recommendation ? (
                  <div className="rounded-xl border border-[#0e0e0e]/15 bg-[#f3f4ef]/50 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0e0e0e]">
                        Recommended: {recommendation.recommended_supplier_name}
                      </span>
                      <span className="rounded-full bg-[#0e0e0e] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {recommendation.overall_score}/100
                      </span>
                    </div>
                    <p className="text-xs text-indigo-950/90 leading-relaxed">
                      {recommendation.rationale}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Click &ldquo;AI Recommendation&rdquo; above to generate an evidence-backed supplier suitability summary.
                  </p>
                )}

                {decision ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" />
                      Award Approved: {decision.selected_supplier_name} (
                      {decision.currency} {decision.final_agreed_amount.toLocaleString()})
                    </div>
                    <p className="text-xs text-emerald-900">{decision.decision_notes}</p>
                    <p className="text-[11px] text-emerald-700">
                      Approved by {decision.approved_by} on{" "}
                      {new Date(decision.approved_at).toLocaleDateString()}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSaveDecision} className="space-y-3 border-t border-slate-100 pt-3 no-print">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600">
                          Selected Supplier
                        </label>
                        <select
                          value={selectedQuotationId}
                          onChange={(e) => setSelectedQuotationId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Choose supplier...</option>
                          {rows.map((r) => (
                            <option key={r.quotation_id} value={r.quotation_id}>
                              {r.supplier_name} ({r.currency} {r.computed_total.toLocaleString()})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600">
                          Approved By
                        </label>
                        <input
                          type="text"
                          value={approvedBy}
                          onChange={(e) => setApprovedBy(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-[11px] font-medium text-slate-600">
                          Decision Notes
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const targetRow =
                              rows.find((r) => r.quotation_id === recommendation?.recommended_quotation_id) ??
                              rows[0];
                            if (targetRow && !selectedQuotationId) {
                              setSelectedQuotationId(targetRow.quotation_id);
                            }
                            setApprovedBy("Judge Evaluator (Procurement)");
                            setDecisionNotes(
                              `Approved ${targetRow?.supplier_name ?? "selected supplier"} after deterministic landed-cost comparison, 5-pillar risk audit, and warranty/payment-term verification.`
                            );
                          }}
                          className="text-[11px] font-semibold text-[#0e0e0e] underline underline-offset-2 hover:text-[#d72424]"
                        >
                          Fill Sample Decision
                        </button>
                      </div>
                      <input
                        type="text"
                        value={decisionNotes}
                        onChange={(e) => setDecisionNotes(e.target.value)}
                        placeholder="Reason for awarding this supplier..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingDecision || !selectedQuotationId}
                      className="w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {savingDecision ? "Saving Decision..." : "Approve & Save Final Decision"}
                    </button>
                  </form>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
