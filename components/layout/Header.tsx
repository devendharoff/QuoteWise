"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import {
  fetchAllRisks,
  fetchAppStatus,
  fetchComparisons,
  fetchPurchaseRequests,
  fetchQuotations,
  fetchSuppliers,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  PurchaseRequest,
  QuotationDocument,
  RiskFinding,
  Supplier,
} from "@/lib/types/domain";
import {
  Bell,
  ChevronRight,
  FlaskConical,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  AlertTriangle,
  FileText,
  GitCompare,
  ClipboardList,
  Building2,
} from "lucide-react";

const ROUTE_LABELS: Record<string, string> = {
  "": "Overview",
  "comparisons": "Comparisons",
  "new": "New Comparison",
  "purchase-requests": "Purchase Requests",
  "files": "File Manager",
  "suppliers": "Suppliers",
  "reports": "Reports",
  "settings": "Settings",
  "risk-analysis": "AI Risk Analysis",
  "recommendations": "AI Recommendation",
  "documents": "Document Details",
  "upload": "Upload",
};

export function Header({
  title,
  subtitle,
  actions,
  onOpenMobileMenu,
  userName = "Alex Morgan",
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onOpenMobileMenu: () => void;
  userName?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [status, setStatus] = useState<{
    authenticated: boolean;
    demoMode: boolean;
    geminiConfigured: boolean;
    userEmail?: string;
    isDemoUser?: boolean;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchData, setSearchData] = useState<{
    prs: PurchaseRequest[];
    comparisons: ComparisonResult[];
    docs: QuotationDocument[];
    suppliers: Supplier[];
    risks: RiskFinding[];
  }>({ prs: [], comparisons: [], docs: [], suppliers: [], risks: [] });

  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchAppStatus()
      .then((res) => {
        if (!active) return;
        setStatus({
          authenticated: res.authenticated,
          demoMode: res.demoMode,
          geminiConfigured: res.geminiConfigured,
          userEmail: res.user?.email,
          isDemoUser: Boolean(res.user?.isDemo),
        });
      })
      .catch(() => {});

    Promise.all([
      fetchPurchaseRequests().catch(() => []),
      fetchComparisons().catch(() => []),
      fetchQuotations().catch(() => []),
      fetchSuppliers().catch(() => []),
      fetchAllRisks().catch(() => []),
    ]).then(([prs, comparisons, docs, suppliers, risks]) => {
      if (!active) return;
      setSearchData({ prs, comparisons, docs, suppliers, risks });
    });

    const handleExitGuestDemo = async () => {
    await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});
    router.push("/sign-in");
    router.refresh();
  };

  return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    const handleExitGuestDemo = async () => {
    await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});
    router.push("/sign-in");
    router.refresh();
  };

  return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const breadcrumbs = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 0 || (segments.length === 1 && segments[0] === "dashboard")) {
      return [{ label: "Overview", href: "/dashboard" }];
    }
    const items: Array<{ label: string; href: string }> = [
      { label: "Overview", href: "/dashboard" },
    ];
    let current = "";
    segments.forEach((seg, idx) => {
      current += `/${seg}`;
      const label =
        ROUTE_LABELS[seg] ??
        (idx === segments.length - 1 ? title : seg.slice(0, 10));
      items.push({ label, href: current });
    });
    return items;
  }, [pathname, title]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      type: string;
      label: string;
      sub: string;
      href: string;
    }> = [];

    searchData.comparisons
      .filter((c) => c.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) =>
        results.push({
          id: `cmp-${c.id}`,
          type: "Comparison",
          label: c.title,
          sub: `${c.deterministic_summary.rows.length} suppliers • ${c.status}`,
          href: `/comparisons/${c.id}`,
        })
      );

    searchData.prs
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.reference_code.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((p) =>
        results.push({
          id: `pr-${p.id}`,
          type: "Request",
          label: p.title,
          sub: p.reference_code,
          href: `/purchase-requests/${p.id}`,
        })
      );

    searchData.docs
      .filter(
        (d) =>
          d.file_name.toLowerCase().includes(q) ||
          (d.supplier_name ?? "").toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((d) =>
        results.push({
          id: `doc-${d.id}`,
          type: "File",
          label: d.file_name,
          sub: d.supplier_name ?? d.file_type,
          href: `/documents/${d.id}`,
        })
      );

    searchData.suppliers
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((s) =>
        results.push({
          id: `sup-${s.id}`,
          type: "Supplier",
          label: s.name,
          sub: s.contact_email ?? s.country ?? "Supplier",
          href: `/suppliers`,
        })
      );

    return results.slice(0, 8);
  }, [searchQuery, searchData]);

  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      href: string;
      tone: "risk" | "pending" | "info";
    }> = [];

    searchData.risks
      .filter((r) => r.severity === "critical" || r.severity === "high")
      .slice(0, 3)
      .forEach((r) =>
        items.push({
          id: r.id,
          title: `${r.severity.toUpperCase()} risk: ${r.title}`,
          detail: r.supplier_name,
          href: `/comparisons/${r.comparison_id}`,
          tone: "risk",
        })
      );

    searchData.comparisons
      .filter((c) => c.status !== "decided")
      .slice(0, 2)
      .forEach((c) =>
        items.push({
          id: `cmp-pend-${c.id}`,
          title: `Pending decision: ${c.title}`,
          detail: `${c.deterministic_summary.rows.length} quotes ready`,
          href: `/comparisons/${c.id}`,
          tone: "pending",
        })
      );

    return items;
  }, [searchData]);

  const handleExitGuestDemo = async () => {
    await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
      {/* Top Utility Bar */}
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              const handleExitGuestDemo = async () => {
    await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});
    router.push("/sign-in");
    router.refresh();
  };

  return (
                <React.Fragment key={crumb.href}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-300" />}
                  {isLast ? (
                    <span className="font-medium text-slate-900 truncate max-w-[200px]">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      href={crumb.href}
                      className="text-slate-500 hover:text-slate-800 transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Right Controls: Search, Notifications, Status, Avatar */}
        <div className="flex items-center gap-2.5">
          {/* Global Search */}
          <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search quotes, requests, suppliers..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-40">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500">
                    No matching records for &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {searchResults.map((res) => (
                      <Link
                        key={res.id}
                        href={res.href}
                        onClick={() => {
                          setSearchFocused(false);
                          setSearchQuery("");
                        }}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-slate-50"
                      >
                        <span className="rounded-md bg-slate-100 p-1.5 text-slate-500">
                          {res.type === "Comparison" && <GitCompare className="h-3.5 w-3.5" />}
                          {res.type === "Request" && <ClipboardList className="h-3.5 w-3.5" />}
                          {res.type === "File" && <FileText className="h-3.5 w-3.5" />}
                          {res.type === "Supplier" && <Building2 className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-slate-900">
                            {res.label}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {res.type} • {res.sub}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Notifications
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    {notifications.length} active
                  </span>
                </div>
                <div className="mt-2 space-y-1.5 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      All caught up. No pending alerts.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.href}
                        onClick={() => setNotifOpen(false)}
                        className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-slate-50"
                      >
                        <AlertTriangle
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            n.tone === "risk" ? "text-rose-600" : "text-amber-600"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 leading-snug">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-slate-500">{n.detail}</p>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Environment Pill */}
          {status && (
            <Link
              href="/settings"
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                status.demoMode || status.isDemoUser
                  ? "border-amber-200 bg-amber-50/80 text-amber-800"
                  : "border-emerald-200 bg-emerald-50/80 text-emerald-800"
              }`}
              title="Environment & data mode"
            >
              {status.isDemoUser ? (
                <>
                  <FlaskConical className="h-3 w-3" />
                  <span>Judge Demo</span>
                </>
              ) : status.demoMode ? (
                <>
                  <FlaskConical className="h-3 w-3" />
                  <span>Demo Workspace</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3 w-3" />
                  <span>Live Workspace</span>
                </>
              )}
            </Link>
          )}

          {/* Clerk Auth Controls */}
          <Show when="signed-out">
            {status?.isDemoUser ? (
              <button
                type="button"
                onClick={handleExitGuestDemo}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Exit Demo</span>
              </button>
            ) : (
              <>
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0e0e0e] px-2.5 py-1.5 text-xs font-medium text-[#f3f4ef] hover:bg-[#d72424] transition-colors"
                  >
                    <span>Sign Up</span>
                  </button>
                </SignUpButton>
              </>
            )}
          </Show>
          <Show when="signed-in">
            <UserButton />
          </Show>
        </div>
      </div>

      {/* Page Title Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 bg-[#f3f4ef]/60">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[#0e0e0e]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs sm:text-sm text-[#696a65]">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  );
}
