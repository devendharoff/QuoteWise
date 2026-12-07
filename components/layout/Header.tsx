"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAppStatus } from "@/lib/api/client";
import { ShieldCheck, FlaskConical } from "lucide-react";

export function Header({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const [status, setStatus] = useState<{
    demoMode: boolean;
    geminiConfigured: boolean;
    userEmail?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAppStatus()
      .then((res) => {
        if (!active) return;
        setStatus({
          demoMode: res.demoMode,
          geminiConfigured: res.geminiConfigured,
          userEmail: res.user?.email,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-3">
        {status && (
          <Link
            href="/settings"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              status.demoMode
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
            title="View integration & environment status"
          >
            {status.demoMode ? (
              <>
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Demo Mode {status.geminiConfigured ? "• Gemini Live" : ""}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Supabase Live</span>
              </>
            )}
          </Link>
        )}
        {actions}
      </div>
    </header>
  );
}
