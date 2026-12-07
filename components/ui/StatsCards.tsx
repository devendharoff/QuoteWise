import React from "react";

export interface StatCardItem {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "positive" | "warning" | "accent";
}

const TONE_ICON_BG: Record<NonNullable<StatCardItem["tone"]>, string> = {
  default: "bg-[#f3f4ef] text-[#0e0e0e] border border-[#0e0e0e]/15",
  positive: "bg-[#afff4e]/60 text-[#0e0e0e] border border-[#0e0e0e]/15",
  warning: "bg-[#d72424]/10 text-[#d72424] border border-[#d72424]/20",
  accent: "bg-[#0e0e0e] text-[#afff4e]",
};

export function StatsCards({ items }: { items: StatCardItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-[#0e0e0e]/15 bg-white p-5 transition-colors hover:border-[#0e0e0e]/40"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#696a65]">
              {item.label}
            </span>
            {item.icon && (
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  TONE_ICON_BG[item.tone ?? "default"]
                }`}
              >
                {item.icon}
              </span>
            )}
          </div>
          <div className="mt-2.5 font-display text-3xl font-bold tracking-tight text-[#0e0e0e] tabular-nums">
            {item.value}
          </div>
          {item.hint && <p className="mt-1 text-xs text-[#696a65]">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}
