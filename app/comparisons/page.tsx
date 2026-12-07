"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchComparisons } from "@/lib/api/client";
import type { ComparisonResult } from "@/lib/types/domain";
import { GitCompare, Plus, Search, ArrowRight } from "lucide-react";

export default function ComparisonsIndexPage() {
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    fetchComparisons()
      .then(setComparisons)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load comparisons"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comparisons.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (q && !c.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [comparisons, search, statusFilter]);

  return (
    <AppShell
      title="Comparisons"
      subtitle="Side-by-side supplier quotation comparisons, landed cost breakdowns, and award decisions"
      actions={
        <Link
          href="/comparisons/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Comparison
        </Link>
      }
    >
      <div className="space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search comparisons..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="created">Created</option>
            <option value="analyzed">Analyzed</option>
            <option value="recommended">Recommended</option>
            <option value="decided">Decided</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading comparisons..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<GitCompare className="h-8 w-8" />}
            title="No comparisons found"
            description="Start a new comparison to evaluate multiple supplier quotations side by side."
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
            rows={filtered}
            columns={[
              {
                key: "title",
                header: "Comparison Title",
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
                render: (c) => (
                  <span className="text-xs font-medium text-slate-700">
                    {c.deterministic_summary.rows.length} quotes
                  </span>
                ),
              },
              {
                key: "lowest",
                header: "Lowest Landed Quote",
                sortValue: (c) => c.deterministic_summary.lowest_total_amount,
                render: (c) => (
                  <span className="text-xs tabular-nums font-medium text-slate-800">
                    {c.deterministic_summary.currency}{" "}
                    {c.deterministic_summary.lowest_total_amount.toLocaleString()} (
                    {c.deterministic_summary.lowest_total_supplier ?? "—"})
                  </span>
                ),
              },
              {
                key: "spread",
                header: "Price Spread",
                sortValue: (c) => c.deterministic_summary.spread_amount,
                render: (c) => (
                  <span className="text-xs tabular-nums text-slate-600">
                    {c.deterministic_summary.currency}{" "}
                    {c.deterministic_summary.spread_amount.toLocaleString()} (
                    {c.deterministic_summary.spread_pct}%)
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
                key: "created_at",
                header: "Created",
                sortValue: (c) => c.created_at,
                render: (c) => (
                  <span className="text-xs text-slate-500">
                    {new Date(c.created_at).toLocaleDateString()}
                  </span>
                ),
              },
              {
                key: "open",
                header: "",
                render: (c) => (
                  <Link
                    href={`/comparisons/${c.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Compare <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ),
              },
            ]}
          />
        )}
      </div>
    </AppShell>
  );
}
