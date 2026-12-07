"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchComparisons } from "@/lib/api/client";
import type { ComparisonResult } from "@/lib/types/domain";
import { FileDown, FileBarChart2 } from "lucide-react";

export default function ReportsPage() {
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchComparisons()
      .then(setComparisons)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load reports"))
      .finally(() => setLoading(false));
  }, []);

  const downloadReport = async (id: string, format: "markdown" | "json") => {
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
      a.download = `quotewise-report-${id.slice(0, 8)}.${format === "json" ? "json" : "md"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  };

  return (
    <AppShell
      title="Procurement Reports"
      subtitle="Generate and download audit-ready procurement comparison and approval reports"
    >
      <div className="space-y-4">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
        {loading ? (
          <LoadingState message="Loading available comparison reports..." />
        ) : comparisons.length === 0 ? (
          <EmptyState
            icon={<FileBarChart2 className="h-8 w-8" />}
            title="No reports available yet"
            description="Create a supplier comparison to generate downloadable procurement reports."
            action={
              <Link
                href="/comparisons/new"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                New Comparison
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
                header: "Comparison",
                render: (c) => (
                  <Link
                    href={`/comparisons/${c.id}`}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {c.title}
                  </Link>
                ),
              },
              {
                key: "suppliers",
                header: "Suppliers",
                render: (c) => c.deterministic_summary.rows.length,
              },
              {
                key: "lowest",
                header: "Lowest Quote",
                render: (c) =>
                  `${c.deterministic_summary.lowest_total_supplier ?? "N/A"} (${c.deterministic_summary.currency} ${c.deterministic_summary.lowest_total_amount.toLocaleString()})`,
              },
              {
                key: "status",
                header: "Status",
                render: (c) => <StatusBadge status={c.status} />,
              },
              {
                key: "actions",
                header: "Export",
                render: (c) => (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadReport(c.id, "markdown")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadReport(c.id, "json")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      JSON
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>
    </AppShell>
  );
}
