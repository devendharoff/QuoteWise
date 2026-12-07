"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchAllRisks } from "@/lib/api/client";
import type { RiskFinding } from "@/lib/types/domain";
import { ShieldAlert, ArrowRight } from "lucide-react";

export default function RiskAnalysisPage() {
  const [risks, setRisks] = useState<RiskFinding[]>([]);
  const [severityFilter, setSeverityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAllRisks()
      .then(setRisks)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load risk findings"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = severityFilter
    ? risks.filter((r) => r.severity === severityFilter)
    : risks;

  return (
    <AppShell
      title="AI Risk Analysis"
      subtitle="Commercial, delivery, quantity, and pricing discrepancies flagged across supplier comparisons"
      actions={
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      }
    >
      <div className="space-y-4">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
        {loading ? (
          <LoadingState message="Loading risk findings..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8" />}
            title="No risk findings recorded"
            description="Open a supplier comparison and run AI Risk Analysis to inspect commercial and delivery risks."
            action={
              <Link
                href="/comparisons/new"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Go to Comparisons
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      {r.category} • {r.supplier_name}
                    </span>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{r.title}</h3>
                  </div>
                  <StatusBadge status={r.severity} />
                </div>
                <p className="mt-2 text-sm text-slate-600">{r.description}</p>
                <p className="mt-3 rounded-lg bg-indigo-50 p-2.5 text-xs font-medium text-indigo-800">
                  Mitigation: {r.mitigation}
                </p>
                <div className="mt-3 flex justify-end">
                  <Link
                    href={`/comparisons/${r.comparison_id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    View Comparison <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
