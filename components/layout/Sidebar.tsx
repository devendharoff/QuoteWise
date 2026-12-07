"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  GitCompare,
  FolderOpen,
  Building2,
  FileBarChart2,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Mail,
} from "lucide-react";
import { DuoBracketMark } from "@/components/ui/DuoIcons";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/comparisons/new", label: "New Comparison", icon: PlusCircle },
  { href: "/purchase-requests", label: "Purchase Requests", icon: ClipboardList },
  { href: "/comparisons", label: "Comparisons", icon: GitCompare },
  { href: "/files", label: "File Manager", icon: FolderOpen },
  { href: "/suppliers", label: "Suppliers", icon: Building2 },
  { href: "/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userName = "Alex Morgan",
  workspaceName = "Acme Procurement",
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName?: string;
  workspaceName?: string;
}) {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/comparisons") {
      return (
        pathname === "/comparisons" ||
        (pathname.startsWith("/comparisons/") && !pathname.startsWith("/comparisons/new"))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;
    return (
      <div className="flex h-full flex-col bg-white text-slate-800">
        {/* Top Brand */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200/80 ${
            isCollapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <DuoBracketMark className="h-7 w-7 shrink-0 text-[#0e0e0e]" />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate font-display text-base font-bold uppercase tracking-tight text-[#0e0e0e]">
                  QuoteWise
                </span>
                <span className="block truncate text-[10px] uppercase tracking-wider text-[#696a65]">
                  Smart Supplier Decisions
                </span>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCollapsed && !isMobile && (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Primary Nav */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={isMobile ? onCloseMobile : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isCollapsed ? "justify-center px-2" : ""
                } ${
                  active
                    ? "bg-[#0e0e0e] text-[#f3f4ef]"
                    : "text-[#0e0e0e]/75 hover:bg-[#f3f4ef] hover:text-[#0e0e0e]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#afff4e]" : "text-[#696a65] group-hover:text-[#0e0e0e]"
                  }`}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          {!isCollapsed && (
            <div className="mt-4 pt-3 border-t border-slate-100">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Intelligence
              </p>
              <Link
                href="/risk-analysis"
                onClick={isMobile ? onCloseMobile : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  pathname.startsWith("/risk-analysis")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <ShieldCheck
                  className={`h-4 w-4 shrink-0 ${
                    pathname.startsWith("/risk-analysis")
                      ? "text-indigo-600"
                      : "text-slate-400 group-hover:text-slate-700"
                  }`}
                />
                <span className="truncate">AI Risk Analysis</span>
              </Link>
              <Link
                href="/recommendations"
                onClick={isMobile ? onCloseMobile : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  pathname.startsWith("/recommendations")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <Sparkles
                  className={`h-4 w-4 shrink-0 ${
                    pathname.startsWith("/recommendations")
                      ? "text-indigo-600"
                      : "text-slate-400 group-hover:text-slate-700"
                  }`}
                />
                <span className="truncate">AI Recommendation</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom Sidebar: Help, Profile, Workspace */}
        <div className="shrink-0 border-t border-slate-200/80 p-2.5 space-y-1.5">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            title={isCollapsed ? "Help and Support" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 ${
              isCollapsed ? "justify-center px-2" : ""
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" />
            {!isCollapsed && <span>Help &amp; Support</span>}
          </button>

          <Link
            href="/settings"
            onClick={isMobile ? onCloseMobile : undefined}
            title={isCollapsed ? `${userName} • ${workspaceName}` : undefined}
            className={`flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 hover:bg-slate-100/80 transition-colors ${
              isCollapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-semibold text-indigo-700">
              {userName
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900">{userName}</p>
                <p className="truncate text-[11px] text-slate-500">{workspaceName}</p>
              </div>
            )}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-200/80 bg-white transition-all duration-200 ${
          collapsed ? "w-[68px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Help & Support Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  QuoteWise Help &amp; Support
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Choose the right supplier, not just the cheapest one.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                  <span>Recommended Workflow</span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-600">
                  <li>Create a Purchase Request or start directly in New Comparison.</li>
                  <li>Upload 2+ supplier quotations (PDF, XLSX, CSV, JPG, PNG).</li>
                  <li>Review &amp; verify extracted line items, taxes, and delivery terms.</li>
                  <li>Inspect side-by-side landed cost, AI Risk Analysis, and Recommendation.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Mail className="h-4 w-4 text-indigo-600" />
                  <span>Procurement Support</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Need assistance with supplier onboarding or custom extraction schemas? Reach out to{" "}
                  <span className="font-medium text-indigo-600">support@quotewise.io</span>.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
