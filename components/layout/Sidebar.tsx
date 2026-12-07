"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  UploadCloud,
  FolderOpen,
  GitCompare,
  ShieldAlert,
  Sparkles,
  FileBarChart2,
  Settings,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/purchase-requests", label: "Purchase Requests", icon: ClipboardList },
  { href: "/upload", label: "File Upload", icon: UploadCloud },
  { href: "/files", label: "File Manager", icon: FolderOpen },
  { href: "/comparisons/new", label: "New Comparison", icon: GitCompare },
  { href: "/risk-analysis", label: "AI Risk Analysis", icon: ShieldAlert },
  { href: "/recommendations", label: "AI Recommendation", icon: Sparkles },
  { href: "/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-950 text-slate-100">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
          QW
        </div>
        <div>
          <span className="text-base font-semibold tracking-tight text-white">QuoteWise</span>
          <p className="text-[11px] text-slate-400">Procurement Intelligence</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
        <p className="font-medium text-slate-300">Private Storage & RLS</p>
        <p className="mt-0.5">Signed URLs • Deterministic Math</p>
      </div>
    </aside>
  );
}
