import React from "react";

const STATUS_STYLES: Record<string, string> = {
  Uploaded: "bg-slate-100 text-slate-700 border-slate-200",
  Processing: "bg-amber-50 text-amber-700 border-amber-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Failed: "bg-rose-50 text-rose-700 border-rose-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  collecting_quotes: "bg-[#f3f4ef] text-[#0e0e0e] border-[#0e0e0e]/15",
  comparing: "bg-[#f3f4ef] text-[#0e0e0e] border-[#0e0e0e]/15",
  decided: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-200 text-slate-700 border-slate-300",
  created: "bg-slate-100 text-slate-700 border-slate-200",
  analyzed: "bg-amber-50 text-amber-700 border-amber-200",
  recommended: "bg-[#f3f4ef] text-[#0e0e0e] border-[#0e0e0e]/15",
  low: "bg-emerald-50 text-emerald-700 border-emerald-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  high: "bg-orange-50 text-orange-700 border-orange-200",
  critical: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const style =
    STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  const display =
    label ?? status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {display}
    </span>
  );
}
