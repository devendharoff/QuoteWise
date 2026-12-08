"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlaskConical, ArrowRight } from "lucide-react";

export function JudgeGuestButton() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect_url") || "/dashboard";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGuestDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/demo-auth", { method: "POST" });
      if (!res.ok) throw new Error("Failed to start guest demo session");
      router.push(redirectUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start guest demo");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[400px] rounded-2xl border border-[#0e0e0e]/15 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0e0e0e]">
            Judge / Guest Access
          </p>
          <p className="mt-0.5 text-xs text-[#696a65]">
            Explore the pre-seeded procurement workspace without creating an account.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#afff4e]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0e0e0e]">
          <FlaskConical className="h-3 w-3" />
          Guest
        </span>
      </div>

      {error && (
        <p className="mt-2 text-xs text-rose-600">{error}</p>
      )}

      <button
        type="button"
        onClick={handleGuestDemo}
        disabled={loading}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0e0e0e] px-4 py-2.5 text-xs font-semibold text-[#f3f4ef] transition-colors hover:bg-[#d72424] disabled:opacity-60"
      >
        <span>{loading ? "Opening Guest Workspace..." : "Continue as Judge (Guest Demo)"}</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
