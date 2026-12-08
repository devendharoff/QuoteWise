"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  analyzeComparisonApi,
  createComparisonApi,
  createPurchaseRequestApi,
  extractQuotationApi,
  fetchAppStatus,
  recommendComparisonApi,
  uploadQuotationWithProgress,
} from "@/lib/api/client";
import {
  buildSamplePurchaseRequestPayload,
  createSampleQuoteFiles,
} from "@/lib/demo/sample-quotes";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Play,
  Sparkles,
} from "lucide-react";

type StepStatus = "pending" | "running" | "done" | "error";

interface SimStep {
  id: string;
  label: string;
  detail: string;
  status: StepStatus;
}

const INITIAL_STEPS: SimStep[] = [
  { id: "pr", label: "Auto-fill & Create Purchase Request", detail: "12x Managed Switches, ₹18,00,000 budget", status: "pending" },
  { id: "upload", label: "Upload & Extract 5 Vendor Quotes", detail: "TechNova, Kaveri, Apex, Vanguard, Meridian", status: "pending" },
  { id: "compare", label: "Build Landed Cost Comparison", detail: "Base price + 18% GST + freight & surcharges", status: "pending" },
  { id: "risk", label: "Run 5-Pillar AI Risk Analysis", detail: "Hidden charges, warranties, payment & delivery", status: "pending" },
  { id: "recommend", label: "Generate AI Recommendation", detail: "Weighted scoring & executive rationale", status: "pending" },
  { id: "report", label: "Generate Executive PDF Report", detail: "Downloadable PDF, CSV & Markdown audit", status: "pending" },
];

export function JudgeSimulationRunner({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [isDemoUser, setIsDemoUser] = useState(false);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [steps, setSteps] = useState<SimStep[]>(INITIAL_STEPS);
  const [comparisonId, setComparisonId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAppStatus()
      .then((res) => {
        if (active) {
          setIsDemoUser(Boolean(res.user?.isDemo));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!isDemoUser) {
    return null;
  }

  const setStepStatus = (id: string, status: StepStatus, detail?: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status, detail: detail ?? s.detail } : s))
    );
  };

  const triggerDownload = (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const runSimulation = async () => {
    setRunning(true);
    setExpanded(true);
    setError(null);
    setComparisonId(null);
    setSteps(INITIAL_STEPS);

    try {
      // 1. Create Purchase Request
      setStepStatus("pr", "running");
      const prPayload = buildSamplePurchaseRequestPayload();
      const pr = await createPurchaseRequestApi(prPayload);
      setStepStatus("pr", "done", `${pr.reference_code} • ${pr.title}`);

      // 2. Upload & Extract 5 Demo Quotations
      setStepStatus("upload", "running", "Uploading 0 / 5 vendor quotes...");
      const sampleFiles = createSampleQuoteFiles(prPayload.required_quantity);
      const uploadedIds: string[] = [];

      for (let i = 0; i < sampleFiles.length; i++) {
        const item = sampleFiles[i];
        setStepStatus("upload", "running", `Uploading & extracting ${i + 1} / ${sampleFiles.length}: ${item.supplierName}`);
        const fd = new FormData();
        fd.append("purchase_request_id", pr.id);
        fd.append("supplier_name", item.supplierName);
        fd.append("files", item.file);

        const uploadRes = await uploadQuotationWithProgress(fd, () => {});
        const doc = uploadRes.data?.[0];
        if (!doc) {
          throw new Error(uploadRes.errors?.[0]?.error || `Failed to upload ${item.supplierName}`);
        }
        await extractQuotationApi(doc.id);
        uploadedIds.push(doc.id);
      }
      setStepStatus("upload", "done", `${uploadedIds.length} vendor quotes extracted`);

      // 3. Create Side-by-Side Comparison
      setStepStatus("compare", "running");
      const cmp = await createComparisonApi({
        purchase_request_id: pr.id,
        title: `${pr.title} — Evaluation`,
        quotation_ids: uploadedIds,
      });
      setComparisonId(cmp.id);
      setStepStatus("compare", "done", `${uploadedIds.length} suppliers compared side-by-side`);

      // 4. Run 5-Pillar AI Risk Analysis
      setStepStatus("risk", "running");
      const riskRes = await analyzeComparisonApi(cmp.id);
      setStepStatus("risk", "done", `${riskRes.findings.length} risk findings audited`);

      // 5. Generate AI Recommendation
      setStepStatus("recommend", "running");
      const rec = await recommendComparisonApi(cmp.id);
      setStepStatus(
        "recommend",
        "done",
        `Recommended: ${rec.recommended_supplier_name} (${rec.overall_score}/100)`
      );

      // 6. Generate & Download PDF Report
      setStepStatus("report", "running");
      const pdfUrl = `/api/reports/${cmp.id}/generate?format=pdf`;
      const checkRes = await fetch(pdfUrl);
      if (!checkRes.ok) throw new Error("Failed to generate PDF report");
      const blob = await checkRes.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `QuoteWise_Report_${cmp.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setStepStatus("report", "done", "PDF report generated & downloaded");

      toast({
        title: "Judge Simulation Complete",
        description: "All 5 quotes extracted, compared, risk-audited, and exported to PDF.",
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Simulation failed";
      setError(msg);
      setSteps((prev) =>
        prev.map((s) => (s.status === "running" ? { ...s, status: "error", detail: msg } : s))
      );
      toast({ title: "Simulation error", description: msg, variant: "error" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#0e0e0e]/15 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0e0e0e] text-[#afff4e]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#0e0e0e]">
                Judge Auto-Simulation
              </h3>
              <span className="rounded-full bg-[#afff4e]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0e0e0e]">
                Live Pipeline
              </span>
            </div>
            {!compact && (
              <p className="mt-0.5 text-xs text-[#696a65]">
                1-click walkthrough: creates a purchase request, uploads &amp; extracts 5 vendor quotes, runs risk &amp; recommendation AI, and downloads the PDF report.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {comparisonId && (
            <>
              <button
                type="button"
                onClick={() => triggerDownload(`/api/reports/${comparisonId}/generate?format=pdf`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0e0e0e]/20 bg-[#f3f4ef] px-3 py-2 text-xs font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => triggerDownload(`/api/reports/${comparisonId}/generate?format=csv`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0e0e0e]/20 bg-[#f3f4ef] px-3 py-2 text-xs font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
              >
                <FileText className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => router.push(`/comparisons/${comparisonId}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#afff4e] px-3.5 py-2 text-xs font-semibold text-[#0e0e0e] hover:brightness-95"
              >
                Open Comparison
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={runSimulation}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-[#f3f4ef] transition-colors hover:bg-[#d72424] disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running Simulation...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                {comparisonId ? "Re-run Simulation" : "Run Full Judge Simulation"}
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, idx) => (
            <div
              key={step.id}
              className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs ${
                step.status === "done"
                  ? "border-emerald-200 bg-emerald-50/50"
                  : step.status === "running"
                  ? "border-[#0e0e0e] bg-[#f3f4ef]"
                  : step.status === "error"
                  ? "border-rose-200 bg-rose-50"
                  : "border-slate-200 bg-white opacity-70"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {step.status === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : step.status === "running" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#0e0e0e]" />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                    {idx + 1}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#0e0e0e]">{step.label}</p>
                <p className="truncate text-[11px] text-[#696a65]">{step.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-rose-600">{error}</p>
      )}
    </div>
  );
}
