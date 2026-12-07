"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/LoadingState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchAppStatus } from "@/lib/api/client";
import {
  User,
  Building2,
  Sliders,
  Bell,
  ShieldCheck,
  Save,
} from "lucide-react";

interface UserSettingsState {
  fullName: string;
  email: string;
  role: string;
  workspaceName: string;
  defaultCurrency: string;
  priorityPreset: string;
  notifyHighRisks: boolean;
  notifyExtractions: boolean;
  notifyWeeklyDigest: boolean;
}

const DEFAULT_SETTINGS: UserSettingsState = {
  fullName: "Alex Morgan",
  email: "alex.morgan@acmeprocurement.io",
  role: "Procurement Lead",
  workspaceName: "Acme Procurement",
  defaultCurrency: "INR",
  priorityPreset: "balanced",
  notifyHighRisks: true,
  notifyExtractions: true,
  notifyWeeklyDigest: false,
};

export default function SettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<UserSettingsState>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<{
    authenticated: boolean;
    user: { id: string; email: string; fullName: string; isDemo: boolean } | null;
    supabaseConfigured: boolean;
    geminiConfigured: boolean;
    demoMode: boolean;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("qw_user_settings");
      if (saved) {
        setSettings((prev) => ({ ...prev, ...JSON.parse(saved) }));
      }
    } catch {
      // ignore
    }

    fetchAppStatus()
      .then((res) => {
        setStatus(res);
        if (res.user && !res.user.isDemo) {
          setSettings((prev) => ({
            ...prev,
            fullName: res.user?.fullName || prev.fullName,
            email: res.user?.email || prev.email,
          }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem("qw_user_settings", JSON.stringify(settings));
      toast({
        title: "Settings saved",
        description: "Your profile, workspace, and notification preferences are updated.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Could not persist settings",
        variant: "error",
      });
    }
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Manage your profile, workspace, preferences, notifications, and environment status"
    >
      {loading ? (
        <LoadingState message="Loading settings..." />
      ) : (
        <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6">
          {/* Profile */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  value={settings.fullName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, fullName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Work Email
                </label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, email: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Role
                </label>
                <input
                  type="text"
                  value={settings.role}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, role: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Workspace & Preferences */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Building2 className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">Workspace</h2>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Workspace Name
                  </label>
                  <input
                    type="text"
                    value={settings.workspaceName}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, workspaceName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Default Currency
                  </label>
                  <select
                    value={settings.defaultCurrency}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, defaultCurrency: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="INR">INR — Indian Rupee (₹)</option>
                    <option value="USD">USD — US Dollar ($)</option>
                    <option value="EUR">EUR — Euro (€)</option>
                    <option value="GBP">GBP — British Pound (£)</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Sliders className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  User Preferences
                </h2>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Default Recommendation Priority
                  </label>
                  <select
                    value={settings.priorityPreset}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, priorityPreset: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="balanced">Balanced (Cost + Quality + Risk)</option>
                    <option value="cost">Cost-Focused</option>
                    <option value="speed">Fastest Delivery</option>
                    <option value="warranty">Warranty &amp; Compliance</option>
                  </select>
                </div>
              </div>
            </section>
          </div>

          {/* Notifications */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bell className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Notification Settings
              </h2>
            </div>
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    High &amp; Critical Risk Alerts
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Notify when hidden charges, missing warranties, or upfront payment risks are found
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyHighRisks}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, notifyHighRisks: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer border-t border-slate-100 pt-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Quotation Extraction Updates
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Alert when uploaded PDF/XLSX/CSV files finish extraction
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyExtractions}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, notifyExtractions: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer border-t border-slate-100 pt-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Weekly Procurement Summary
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Receive a weekly digest of savings and pending comparison reviews
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyWeeklyDigest}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, notifyWeeklyDigest: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
              </label>
            </div>
          </section>

          {/* Account & Integrations */}
          {status && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Account &amp; Integration Status
                </h2>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">Database &amp; Private Storage</p>
                    <p className="text-slate-500">Supabase PostgreSQL + RLS</p>
                  </div>
                  <StatusBadge
                    status={status.supabaseConfigured ? "Completed" : "Processing"}
                    label={status.supabaseConfigured ? "Connected" : "Demo Mode"}
                  />
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">AI Extraction &amp; Risk Engine</p>
                    <p className="text-slate-500">Server-side Google Gemini API</p>
                  </div>
                  <StatusBadge
                    status={status.geminiConfigured ? "Completed" : "Processing"}
                    label={status.geminiConfigured ? "Connected" : "Demo Fallback"}
                  />
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">Session</p>
                    <p className="text-slate-500">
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
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </form>
      )}
    </AppShell>
  );
}
