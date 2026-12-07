import React from "react";

export interface StatCardItem {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}

export function StatsCards({ items }: { items: StatCardItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {item.label}
            </span>
            {item.icon && <span className="text-slate-400">{item.icon}</span>}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{item.value}</div>
          {item.hint && <p className="mt-1 text-xs text-slate-500">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}
