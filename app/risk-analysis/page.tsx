"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  fetchAllRisks,
  fetchComparisons,
  fetchQuotations,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  QuotationDocument,
  RiskFinding,
  SupplierComparisonRow,
} from "@/lib/types/domain";
import {
  ShieldAlert,
  ArrowRight,
  FileText,
  CheckSquare,
  Search,
} from "lucide-react";

const RISK_CATEGORIES = [
  "Hidden Charges",
  "Missing Information",
  "Specification Mismatch",
  "Delivery Risk",
  "Payment-Term Risk",
] as const;

export default function RiskAnalysisPage() {
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [severityFilter, setSeverityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchAllRisks(), fetchQuotations(), fetchComparisons()])
      .then(([riskList, docList, cmpList]) => {
        setRisks(riskList);
        setDocs(docList);
        setComparisons(cmpList);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load risk findings"))
      .finally(() => setLoading(false));
  }, []);

  const docMap = useMemo(() => {
    const map: Record<string, QuotationDocument> = {};
    docs.forEach((d) => {
      map[d.id] = d;
    });
    return map;
  }, [docs]);

  const cmpMap = useMemo(() => {
    const map: Record<string, ComparisonResult> = {};
    comparisons.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [comparisons]);

  const getSupportingValue = (r: RiskFinding): string | null => {
    const cmp = cmpMap[r.comparison_id];
    if (!cmp) return null;
    const row: SupplierComparisonRow | undefined = cmp.deterministic_summary.rows.find(
      (rowItem) =>
        rowItem.quotation_id === r.quotation_document_id ||
        rowItem.supplier_name === r.supplier_name
    );
    if (!row) return null;

    const cat = r.category.toLowerCase();
    if (cat.includes("hidden") || cat.includes("charge") || cat.includes("pric")) {
      return `Shipping ${row.currency} ${row.shipping_cost.toLocaleString()} + Other ${row.currency} ${row.other_charges.toLocaleString()} (Landed: ${row.currency} ${row.computed_total.toLocaleString()})`;
    }
    if (cat.includes("missing") || cat.includes("warranty")) {
      return `Warranty: ${row.warranty_terms ?? "Not specified in document"}`;
    }
    if (cat.includes("payment")) {
      return `Payment Terms: ${row.payment_terms ?? "Not specified"}`;
    }
    if (cat.includes("delivery")) {
      return `Lead Time: ${row.delivery_days != null ? `${row.delivery_days} days` : "Not specified"}`;
    }
    if (cat.includes("spec") || cat.includes("quantity")) {
      return `Quoted Qty: ${row.total_quantity} vs Required: ${row.required_quantity} • ${row.line_items[0]?.description ?? ""}`;
    }
    return `Landed Total: ${row.currency} ${row.computed_total.toLocaleString()}`;
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    RISK_CATEGORIES.forEach((c) => (counts[c] = 0));
    risks.forEach((r) => {
      const matched = RISK_CATEGORIES.find(
        (c) => c.toLowerCase() === r.category.toLowerCase()
      );
      if (matched) counts[matched] += 1;
    });
    return counts;
  }, [risks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return risks.filter((r) => {
      if (severityFilter && r.severity !== severityFilter) return false;
      if (categoryFilter && r.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.supplier_name.toLowerCase().includes(q) &&
        !r.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [risks, severityFilter, categoryFilter, search]);

  return (
    <AppShell
      title="AI Risk Analysis"
      subtitle="Structured audit of hidden charges, missing terms, spec mismatches, delivery, and payment risks"
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {/* Category Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {RISK_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(active ? "" : cat)}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? "border-indigo-400 bg-indigo-50/70"
                    : "border-slate-200/90 bg-white hover:border-slate-300"
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500">{cat}</p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {categoryCounts[cat] ?? 0}
                </p>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search risks by supplier, title, or explanation..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Risk Categories</option>
            {RISK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading risk analysis..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8" />}
            title="No risk findings match your filters"
            description="Open a supplier comparison and run AI Risk Analysis to inspect commercial and delivery risks."
            action={
              <Link
                href="/comparisons"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                View Comparisons
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((r) => {
              const sourceDoc = r.quotation_document_id
                ? docMap[r.quotation_document_id]
                : undefined;
              const supportingValue = getSupportingValue(r);

              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {r.category} • {r.supplier_name}
                        </span>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">
                          {r.title}
                        </h3>
                      </div>
                      <StatusBadge status={r.severity} />
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {r.description}
                    </p>

                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-500">Source Document:</span>
                        {sourceDoc ? (
                          <Link
                            href={`/documents/${sourceDoc.id}`}
                            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline truncate"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            {sourceDoc.file_name}
                          </Link>
                        ) : (
                          <span className="text-slate-600">Comparison analysis</span>
                        )}
                      </div>
                      {supportingValue && (
                        <div className="flex items-start justify-between gap-2 border-t border-slate-200/60 pt-2">
                          <span className="shrink-0 font-medium text-slate-500">
                            Extracted Value:
                          </span>
                          <span className="text-right font-mono text-[11px] font-medium text-slate-800">
                            {supportingValue}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/60 p-3 text-xs text-indigo-950">
                      <div className="flex items-center gap-1.5 font-semibold text-indigo-800">
                        <CheckSquare className="h-3.5 w-3.5" />
                        Recommended Verification
                      </div>
                      <p className="mt-1 text-indigo-900/90">{r.mitigation}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-400">
                      Detected {new Date(r.created_at).toLocaleDateString()}
                    </span>
                    <Link
                      href={`/comparisons/${r.comparison_id}`}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                    >
                      Open Comparison <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
