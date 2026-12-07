"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/LoadingState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchAppStatus } from "@/lib/api/client";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<{
    authenticated: boolean;
    user: { id: string; email: string; fullName: string; isDemo: boolean } | null;
    supabaseConfigured: boolean;
    geminiConfigured: boolean;
    demoMode: boolean;
  } | null>(null);

  useEffect(() => {
    fetchAppStatus()
      .then(setStatus)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Settings & Integrations"
      subtitle="Verify Supabase PostgreSQL/Storage, Gemini AI, and security configuration"
    >
      {loading || !status ? (
        <LoadingState message="Checking environment configuration..." />
      ) : (
        <div className="mx-auto max-w-3xl space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Integration Status
            </h2>
            <div className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">Supabase Database & Private Storage</p>
                  <p className="text-xs text-slate-500">
                    Requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </p>
                </div>
                <StatusBadge
                  status={status.supabaseConfigured ? "Completed" : "Processing"}
                  label={status.supabaseConfigured ? "Connected" : "Demo Mode"}
                />
              </div>

              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">Google Gemini AI (Server-Side)</p>
                  <p className="text-xs text-slate-500">
                    Requires GEMINI_API_KEY in .env.local
                  </p>
                </div>
                <StatusBadge
                  status={status.geminiConfigured ? "Completed" : "Processing"}
                  label={status.geminiConfigured ? "Connected" : "Demo Fallback"}
                />
              </div>

              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">Active Session</p>
                  <p className="text-xs text-slate-500">
                    {status.user ? `${status.user.fullName} (${status.user.email})` : "Not signed in"}
                  </p>
                </div>
                <StatusBadge
                  status={status.authenticated ? "Completed" : "Failed"}
                  label={status.authenticated ? "Authenticated" : "Unauthenticated"}
                />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Required Environment Variables
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Copy <code className="rounded bg-slate-100 px-1 py-0.5">.env.example</code> to{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code> and apply{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                supabase/migrations/001_initial_schema.sql
              </code>{" "}
              in your Supabase project.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash`}
            </pre>
          </section>
        </div>
      )}
    </AppShell>
  );
}
