"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchAppStatus } from "@/lib/api/client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ShieldCheck, FlaskConical, LogIn, LogOut } from "lucide-react";

export function Header({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{
    authenticated: boolean;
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
          authenticated: res.authenticated,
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

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    }
  };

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
        {status && !status.demoMode && (
          status.authenticated ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )
        )}
        {actions}
      </div>
    </header>
  );
}
