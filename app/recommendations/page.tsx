"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchAllRecommendations } from "@/lib/api/client";
import type { Recommendation } from "@/lib/types/domain";
import { Sparkles, ArrowRight } from "lucide-react";

export default function RecommendationsPage() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAllRecommendations()
      .then(setRecs)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load recommendations"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="AI Recommendations"
      subtitle="Supplier award recommendations grounded in deterministic cost totals and risk findings"
    >
      <div className="space-y-4">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
        {loading ? (
          <LoadingState message="Loading recommendations..." />
        ) : recs.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="No recommendations generated yet"
            description="Create a comparison and click Generate AI Recommendation to review trade-offs and savings."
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
          <div className="space-y-4">
            {recs.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-medium uppercase tracking-wider text-indigo-600">
                      Recommended Supplier
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">
                      {rec.recommended_supplier_name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="rounded-lg bg-indigo-50 px-3 py-1.5 text-center">
                      <span className="block text-[10px] font-medium uppercase text-indigo-700">
                        Score
                      </span>
                      <span className="text-base font-bold text-indigo-950">
                        {rec.overall_score}/100
                      </span>
                    </div>
                    <Link
                      href={`/comparisons/${rec.comparison_id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Open & Approve <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-700">{rec.rationale}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
