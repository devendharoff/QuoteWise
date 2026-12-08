"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createComparisonApi,
  createPurchaseRequestApi,
  deleteQuotationApi,
  extractQuotationApi,
  fetchPurchaseRequests,
  fetchQuotationDetail,
  fetchQuotations,
  fetchSuppliers,
  replaceQuotationFileApi,
  updateExtractedQuoteApi,
  uploadQuotationWithProgress,
} from "@/lib/api/client";
import type {
  ExtractedQuote,
  PurchaseRequest,
  QuotationDocument,
  Supplier,
} from "@/lib/types/domain";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  UploadCloud,
  FileText,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  GitCompare,
  Plus,
  CheckCircle2,
} from "lucide-react";

type WizardStep = 1 | 2 | 3;

interface UploadCardItem {
  localId: string;
  file: File;
  supplierName: string;
  progress: number;
  status: "queued" | "uploading" | "extracting" | "ready" | "error";
  error?: string;
  document?: QuotationDocument;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function NewComparisonPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="New Comparison">
          <LoadingState message="Loading comparison wizard..." />
        </AppShell>
      }
    >
      <NewComparisonWizard />
    </Suspense>
  );
}

function NewComparisonWizard() {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<WizardStep>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [prMode, setPrMode] = useState<"existing" | "new">("new");
  const [selectedPrId, setSelectedPrId] = useState("");

  // Step 1 form fields
  const [purchaseTitle, setPurchaseTitle] = useState("");
  const [productOrService, setProductOrService] = useState("");
  const [requiredQuantity, setRequiredQuantity] = useState("10");
  const [expectedBudget, setExpectedBudget] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [requiredSpecs, setRequiredSpecs] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [savingPr, setSavingPr] = useState(false);

  // Step 2 quotations
  const [existingDocs, setExistingDocs] = useState<QuotationDocument[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [uploadCards, setUploadCards] = useState<UploadCardItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceTargetDocId, setReplaceTargetDocId] = useState<string | null>(null);

  // Step 3 review & edits
  const [extractedMap, setExtractedMap] = useState<Record<string, ExtractedQuote | null>>({});
  const [loadingReview, setLoadingReview] = useState(false);
  const [savingQuoteId, setSavingQuoteId] = useState<string | null>(null);
  const [comparisonTitle, setComparisonTitle] = useState("");
  const [creatingComparison, setCreatingComparison] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prParam = params.get("pr");
    Promise.all([fetchPurchaseRequests(), fetchSuppliers()])
      .then(([prList, supList]) => {
        setPrs(prList);
        setSuppliers(supList);
        if (prParam && prList.some((p) => p.id === prParam)) {
          setPrMode("existing");
          setSelectedPrId(prParam);
        } else if (prList.length > 0) {
          setSelectedPrId(prList[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load workspace"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedPrId || prMode !== "existing") return;
    let active = true;
    fetchQuotations({ purchaseRequestId: selectedPrId })
      .then((list) => {
        if (!active) return;
        setExistingDocs(list);
        setSelectedDocIds(
          list.filter((d) => d.processing_status === "Completed").map((d) => d.id)
        );
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load quotations");
      });
    return () => {
      active = false;
    };
  }, [selectedPrId, prMode]);

  const fillSampleStep1 = () => {
    const nextMonth = new Date(Date.now() + 25 * 86400_000).toISOString().slice(0, 10);
    setPrMode("new");
    setPurchaseTitle("Q1 Network Switches & Rack UPS Refresh");
    setProductOrService("IT Infrastructure");
    setRequiredQuantity("12");
    setExpectedBudget("1800000");
    setCurrency("INR");
    setRequiredSpecs(
      "12x 48-Port PoE+ Managed L3 Switches with 3-Year Onsite Replacement Warranty & Net 30 terms."
    );
    setExpectedDeliveryDate(nextMonth);
    setAdditionalNotes("Include rack-mount rails and GST breakdown.");
  };

  const loadSampleStep2Quotes = () => {
    const stamp = Date.now().toString().slice(-4);
    const qty = Math.max(1, Number(requiredQuantity) || 12);
    const sampleSpecs = [
      {
        supplier: "TechNova India Pvt Ltd",
        fileName: `TechNova_Quote_${stamp}.csv`,
        sku: "TN-SW48",
        desc: "TechNova 48-Port PoE+ L3 Switch (INR)",
        unitPrice: 118000,
        freight: 15000,
        terms: "Insured Freight (10 days Net 45 3-Year Onsite Warranty)",
      },
      {
        supplier: "Kaveri Network Systems",
        fileName: `Kaveri_Quote_${stamp}.csv`,
        sku: "KV-SW48",
        desc: "Kaveri 48-Port PoE+ Switch (INR)",
        unitPrice: 112000,
        freight: 68000,
        terms: "Freight & Handling (22 days 50% Advance 1-Year Depot Warranty)",
      },
      {
        supplier: "Apex Enterprise Hardware",
        fileName: `Apex_Quote_${stamp}.csv`,
        sku: "AX-SW48",
        desc: "Apex Pro 48-Port PoE+ Managed Switch (INR)",
        unitPrice: 123500,
        freight: 8500,
        terms: "Express Delivery (7 days Net 30 3-Year Onsite Warranty)",
      },
      {
        supplier: "Vanguard Global Logistics",
        fileName: `Vanguard_Quote_${stamp}.csv`,
        sku: "VG-SW48",
        desc: "Vanguard Imported 48-Port PoE+ Switch (INR)",
        unitPrice: 106000,
        freight: 95000,
        terms: "Customs & Liftgate Surcharge (28 days 50% Advance No Warranty)",
      },
      {
        supplier: "Meridian IT Solutions",
        fileName: `Meridian_Quote_${stamp}.csv`,
        sku: "MD-SW48",
        desc: "Meridian 48-Port PoE+ Switch + Rack Rails (INR)",
        unitPrice: 116500,
        freight: 18000,
        terms: "Standard Freight (14 days Net 30 2-Year Onsite Warranty)",
      },
    ];

    const newCards: UploadCardItem[] = sampleSpecs.map((spec, idx) => {
      const gst = Math.round(qty * spec.unitPrice * 0.18);
      const csv = [
        "SKU,Description,Qty,Unit Price",
        `${spec.sku},${spec.desc},${qty},${spec.unitPrice}`,
        `GST-18,18% GST Tax,1,${gst}`,
        `FRT-01,${spec.terms},1,${spec.freight}`,
      ].join("\n");
      const file = new File([csv], spec.fileName, { type: "text/csv" });
      return {
        localId: `sample-${idx + 1}-${stamp}`,
        file,
        supplierName: spec.supplier,
        progress: 0,
        status: "queued",
      };
    });

    setUploadCards((prev) => [...prev, ...newCards]);
    toast({
      title: "5 sample vendor quotes queued",
      description: 'Click "Upload & Extract All Queued" to process and compare them.',
      variant: "info",
    });
  };

  const handleStep1Next = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (prMode === "existing") {
      if (!selectedPrId) {
        setError("Select a purchase request or create a new one.");
        return;
      }
      const chosen = prs.find((p) => p.id === selectedPrId);
      if (chosen && !comparisonTitle) {
        setComparisonTitle(`${chosen.title} — Comparison`);
      }
      setStep(2);
      return;
    }

    if (purchaseTitle.trim().length < 3) {
      setError("Purchase title must be at least 3 characters.");
      return;
    }
    const qty = Number(requiredQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Required quantity must be greater than 0.");
      return;
    }

    setSavingPr(true);
    try {
      const specsCombined = [
        productOrService ? `Product/Service: ${productOrService}` : "",
        requiredSpecs,
        additionalNotes ? `Notes: ${additionalNotes}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const created = await createPurchaseRequestApi({
        title: purchaseTitle.trim(),
        department: productOrService.trim() || "Procurement",
        budget_amount: expectedBudget ? Number(expectedBudget) : null,
        currency,
        required_quantity: qty,
        target_delivery_date: expectedDeliveryDate || undefined,
        specifications: specsCombined || undefined,
      });

      setPrs((prev) => [created, ...prev]);
      setSelectedPrId(created.id);
      setPrMode("existing");
      setExistingDocs([]);
      setSelectedDocIds([]);
      setComparisonTitle(`${created.title} — Comparison`);
      toast({
        title: "Purchase requirements saved",
        description: `${created.reference_code} is ready for supplier quotations.`,
        variant: "success",
      });
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save purchase request");
    } finally {
      setSavingPr(false);
    }
  };

  const handleAddFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newCards: UploadCardItem[] = Array.from(files).map((file, idx) => {
      const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
      const defaultSup =
        suppliers[idx % Math.max(1, suppliers.length)]?.name || baseName || "Supplier";
      return {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        supplierName: baseName.split(" ")[0] ? `${baseName.split(" ")[0]} Supply` : defaultSup,
        progress: 0,
        status: "queued",
      };
    });
    setUploadCards((prev) => [...prev, ...newCards]);
  };

  const uploadSingleCard = async (card: UploadCardItem) => {
    if (!selectedPrId) {
      setError("Missing Purchase Request. Return to Step 1.");
      return;
    }

    setUploadCards((prev) =>
      prev.map((c) =>
        c.localId === card.localId ? { ...c, status: "uploading", progress: 10, error: undefined } : c
      )
    );

    try {
      const fd = new FormData();
      fd.append("purchaseRequestId", selectedPrId);
      fd.append("supplierName", card.supplierName.trim() || "Unnamed Supplier");
      fd.append("files", card.file);

      const result = await uploadQuotationWithProgress(fd, (pct) => {
        setUploadCards((prev) =>
          prev.map((c) => (c.localId === card.localId ? { ...c, progress: pct } : c))
        );
      });

      const uploadedDoc = result.data?.[0];
      if (!uploadedDoc) {
        const errMsg = result.errors?.[0]?.error || "Upload failed";
        throw new Error(errMsg);
      }

      setUploadCards((prev) =>
        prev.map((c) =>
          c.localId === card.localId
            ? { ...c, status: "extracting", progress: 100, document: uploadedDoc }
            : c
        )
      );

      await extractQuotationApi(uploadedDoc.id);
      const refreshed = await fetchQuotations({ purchaseRequestId: selectedPrId });
      setExistingDocs(refreshed);
      setSelectedDocIds((prev) => Array.from(new Set([...prev, uploadedDoc.id])));

      setUploadCards((prev) =>
        prev.map((c) =>
          c.localId === card.localId
            ? {
                ...c,
                status: "ready",
                document: refreshed.find((d) => d.id === uploadedDoc.id) ?? uploadedDoc,
              }
            : c
        )
      );
      toast({
        title: "Quotation uploaded & extracted",
        description: `${card.file.name} is ready for review.`,
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setUploadCards((prev) =>
        prev.map((c) => (c.localId === card.localId ? { ...c, status: "error", error: msg } : c))
      );
      toast({ title: "Upload error", description: msg, variant: "error" });
    }
  };

  const uploadAllQueued = async () => {
    const queued = uploadCards.filter((c) => c.status === "queued" || c.status === "error");
    for (const card of queued) {
      await uploadSingleCard(card);
    }
  };

  const handleRemoveExistingDoc = async (docId: string) => {
    try {
      await deleteQuotationApi(docId);
      setExistingDocs((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      setUploadCards((prev) => prev.filter((c) => c.document?.id !== docId));
      toast({ title: "Quotation removed", variant: "info" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete document");
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetDocId) return;
    try {
      const updated = await replaceQuotationFileApi(replaceTargetDocId, file);
      await extractQuotationApi(updated.id);
      const refreshed = await fetchQuotations({ purchaseRequestId: selectedPrId });
      setExistingDocs(refreshed);
      toast({
        title: "Document replaced & re-extracted",
        description: file.name,
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to replace document");
    } finally {
      setReplaceTargetDocId(null);
      e.target.value = "";
    }
  };

  const goToReviewStep = async () => {
    setError(null);
    if (selectedDocIds.length < 2) {
      setError("Upload and select at least 2 extracted supplier quotations to compare.");
      return;
    }
    setStep(3);
    setLoadingReview(true);
    try {
      const details = await Promise.all(
        selectedDocIds.map(async (id) => {
          const res = await fetchQuotationDetail(id);
          return [id, res.extractedQuote] as const;
        })
      );
      const map: Record<string, ExtractedQuote | null> = {};
      details.forEach(([id, eq]) => {
        map[id] = eq;
      });
      setExtractedMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load extracted quotation details");
    } finally {
      setLoadingReview(false);
    }
  };

  const updateField = (docId: string, field: keyof ExtractedQuote, value: unknown) => {
    setExtractedMap((prev) => {
      const current = prev[docId];
      if (!current) return prev;
      return {
        ...prev,
        [docId]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleSaveExtractedEdits = async (docId: string) => {
    const quote = extractedMap[docId];
    if (!quote) return;
    setSavingQuoteId(docId);
    try {
      const updated = await updateExtractedQuoteApi(docId, {
        quote_number: quote.quote_number,
        currency: quote.currency,
        line_items: quote.line_items,
        tax_amount: Number(quote.tax_amount) || 0,
        shipping_cost: Number(quote.shipping_cost) || 0,
        other_charges: Number(quote.other_charges) || 0,
        delivery_days: quote.delivery_days != null ? Number(quote.delivery_days) : null,
        payment_terms: quote.payment_terms,
        warranty_terms: quote.warranty_terms,
        notes: quote.notes,
        verified_by_user: true,
      });
      setExtractedMap((prev) => ({ ...prev, [docId]: updated }));
      toast({
        title: "Extracted values updated",
        description: "Totals recalculated and verified.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save changes",
        variant: "error",
      });
    } finally {
      setSavingQuoteId(null);
    }
  };

  const handleStartComparison = async () => {
    setError(null);
    setCreatingComparison(true);
    try {
      const created = await createComparisonApi({
        purchase_request_id: selectedPrId,
        title: comparisonTitle.trim() || undefined,
        quotation_ids: selectedDocIds,
      });
      toast({
        title: "Comparison created",
        description: "Redirecting to side-by-side comparison...",
        variant: "success",
      });
      router.push(`/comparisons/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create comparison");
      setCreatingComparison(false);
    }
  };

  const selectedDocs = useMemo(
    () => existingDocs.filter((d) => selectedDocIds.includes(d.id)),
    [existingDocs, selectedDocIds]
  );

  return (
    <AppShell
      title="New Supplier Comparison"
      subtitle="Guided 3-step workflow to define requirements, upload quotes, and verify extracted values"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Stepper */}
        <nav
          aria-label="Comparison steps"
          className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs"
        >
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { num: 1 as WizardStep, title: "Purchase Requirements", desc: "Scope, quantity & budget" },
              { num: 2 as WizardStep, title: "Supplier Quotations", desc: "Upload 2+ vendor quotes" },
              { num: 3 as WizardStep, title: "Review & Verify", desc: "Check missing fields & confirm" },
            ].map((item) => {
              const active = step === item.num;
              const done = step > item.num;
              return (
                <li
                  key={item.num}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${
                    active
                      ? "border-[#0e0e0e]/25 bg-[#f3f4ef]"
                      : done
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-slate-200/70 bg-slate-50/40"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                        ? "bg-[#0e0e0e] text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : item.num}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <p className="truncate text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </nav>

        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingState message="Loading purchase requests..." />
        ) : step === 1 ? (
          /* STEP 1: PURCHASE REQUIREMENTS */
          <form
            onSubmit={handleStep1Next}
            className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Step 1: Purchase Requirements
                </h2>
                <p className="text-xs text-slate-500">
                  Define what you are buying so QuoteWise can flag quantity and spec mismatches.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {prMode === "new" && (
                  <button
                    type="button"
                    onClick={fillSampleStep1}
                    className="rounded-xl border border-[#0e0e0e]/15 bg-[#f3f4ef] px-3 py-1.5 text-xs font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
                  >
                    Fill Sample Requirements
                  </button>
                )}
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setPrMode("new")}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    prMode === "new"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Create New Request
                </button>
                <button
                  type="button"
                  onClick={() => setPrMode("existing")}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    prMode === "existing"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Use Existing ({prs.length})
                </button>
              </div>
              </div>
            </div>

            {prMode === "existing" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Select Purchase Request *
                  </label>
                  <select
                    value={selectedPrId}
                    onChange={(e) => setSelectedPrId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  >
                    {prs.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.reference_code} — {pr.title} (Qty: {pr.required_quantity}
                        {pr.budget_amount ? ` • Budget: ${pr.currency} ${pr.budget_amount.toLocaleString()}` : ""})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedPrId && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
                    {(() => {
                      const pr = prs.find((p) => p.id === selectedPrId);
                      if (!pr) return null;
                      return (
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-900">{pr.title}</p>
                          <p>{pr.specifications || "No specifications recorded."}</p>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Purchase Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseTitle}
                    onChange={(e) => setPurchaseTitle(e.target.value)}
                    placeholder="e.g., Q1 Warehouse Forklift Battery Fleet"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Product or Service
                  </label>
                  <input
                    type="text"
                    value={productOrService}
                    onChange={(e) => setProductOrService(e.target.value)}
                    placeholder="e.g., Industrial Lithium-Ion Batteries / IT Hardware"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Required Quantity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={requiredQuantity}
                    onChange={(e) => setRequiredQuantity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Expected Budget
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={expectedBudget}
                      onChange={(e) => setExpectedBudget(e.target.value)}
                      placeholder="25000"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Expected Delivery Date
                  </label>
                  <input
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Additional Notes
                  </label>
                  <input
                    type="text"
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="e.g., Must include onsite installation & Net 30 terms"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Required Specifications
                  </label>
                  <textarea
                    rows={3}
                    value={requiredSpecs}
                    onChange={(e) => setRequiredSpecs(e.target.value)}
                    placeholder="List mandatory technical specs, warranty minimums, certifications..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={savingPr}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0e0e0e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
              >
                {savingPr ? "Saving..." : "Continue to Supplier Quotations"}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : step === 2 ? (
          /* STEP 2: SUPPLIER QUOTATIONS */
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Step 2: Upload Supplier Quotations
                  </h2>
                  <p className="text-xs text-slate-500">
                    Upload PDF, XLSX, CSV, JPG, or PNG quotations. Each supplier quote is extracted automatically.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={loadSampleStep2Quotes}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0e0e0e]/15 bg-[#f3f4ef] px-3.5 py-2 text-xs font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Load 5 Sample Quotes (CSV)
                  </button>
                  {uploadCards.some((c) => c.status === "queued" || c.status === "error") && (
                    <button
                      type="button"
                      onClick={uploadAllQueued}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424]"
                    >
                      <UploadCloud className="h-4 w-4" />
                      Upload &amp; Extract All Queued
                    </button>
                  )}
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleAddFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  dragActive
                    ? "border-[#0e0e0e] bg-[#f3f4ef]"
                    : "border-slate-300 bg-slate-50/60 hover:border-[#0e0e0e]/40"
                }`}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-[#0e0e0e]" />
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  Drag &amp; drop supplier quotations here, or click to browse
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports PDF, XLSX, CSV, JPG, PNG up to 20 MB per file
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => {
                    handleAddFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>

              {/* Queued / Uploading Cards */}
              {uploadCards.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Upload Queue
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {uploadCards.map((card) => (
                      <div
                        key={card.localId}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="h-4 w-4 shrink-0 text-[#0e0e0e]" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-900">
                                {card.file.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {formatBytes(card.file.size)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setUploadCards((prev) =>
                                prev.filter((c) => c.localId !== card.localId)
                              )
                            }
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-600"
                            title="Remove card"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600">
                            Supplier Name
                          </label>
                          <input
                            type="text"
                            disabled={card.status === "ready" || card.status === "uploading"}
                            value={card.supplierName}
                            onChange={(e) =>
                              setUploadCards((prev) =>
                                prev.map((c) =>
                                  c.localId === card.localId
                                    ? { ...c, supplierName: e.target.value }
                                    : c
                                )
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                          />
                        </div>

                        {(card.status === "uploading" || card.status === "extracting") && (
                          <div>
                            <div className="flex justify-between text-[11px] text-slate-600">
                              <span>
                                {card.status === "uploading" ? "Uploading..." : "Extracting quote data..."}
                              </span>
                              <span>{card.progress}%</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full bg-[#0e0e0e] transition-all"
                                style={{ width: `${card.progress}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {card.status === "error" && (
                          <p className="text-xs text-rose-600">{card.error}</p>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          {card.status === "ready" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Extracted &amp; Selected
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => uploadSingleCard(card)}
                              disabled={card.status === "uploading" || card.status === "extracting"}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Upload &amp; Extract
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Attached Quotations for PR */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Available Quotations for this Request ({existingDocs.length})
                  </h3>
                  <span className="text-xs font-medium text-[#0e0e0e]">
                    {selectedDocIds.length} selected (min 2 required)
                  </span>
                </div>

                {existingDocs.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500">
                    No quotations uploaded for this purchase request yet. Add 2 or more files above.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {existingDocs.map((doc) => {
                      const checked = selectedDocIds.includes(doc.id);
                      const ready = doc.processing_status === "Completed";
                      return (
                        <div
                          key={doc.id}
                          className={`rounded-xl border p-4 transition-colors ${
                            checked
                              ? "border-[#0e0e0e]/40 bg-[#f3f4ef]/40"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!ready}
                                onChange={() =>
                                  setSelectedDocIds((prev) =>
                                    prev.includes(doc.id)
                                      ? prev.filter((x) => x !== doc.id)
                                      : [...prev, doc.id]
                                  )
                                }
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0e0e0e]"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {doc.supplier_name ?? "Supplier"}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {doc.file_name} • {formatBytes(doc.file_size)}
                                </p>
                              </div>
                            </label>
                            <StatusBadge status={doc.processing_status} />
                          </div>

                          <div className="mt-3 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReplaceTargetDocId(doc.id);
                                replaceInputRef.current?.click();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Replace
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveExistingDoc(doc.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <input
                ref={replaceInputRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
                className="hidden"
                onChange={handleReplaceFile}
              />

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={goToReviewStep}
                  disabled={selectedDocIds.length < 2}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0e0e0e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
                >
                  Review Extracted Details ({selectedDocIds.length})
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* STEP 3: REVIEW & CORRECT EXTRACTED VALUES */
          <div className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Step 3: Review &amp; Verify Extracted Supplier Details
              </h2>
              <p className="text-xs text-slate-500">
                Missing fields are highlighted below. Correct any extracted values before running the comparison.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Comparison Title
              </label>
              <input
                type="text"
                value={comparisonTitle}
                onChange={(e) => setComparisonTitle(e.target.value)}
                placeholder="e.g., Q4 Developer Workstations Comparison"
                className="mt-1 w-full max-w-lg rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
              />
            </div>

            {loadingReview ? (
              <LoadingState message="Loading extracted quotation data..." />
            ) : (
              <div className="space-y-4">
                {selectedDocs.map((doc) => {
                  const eq = extractedMap[doc.id];
                  const missingFields: string[] = [];
                  if (!eq?.delivery_days) missingFields.push("Delivery Days");
                  if (!eq?.payment_terms) missingFields.push("Payment Terms");
                  if (!eq?.warranty_terms) missingFields.push("Warranty Terms");

                  return (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/40 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {doc.supplier_name ?? "Supplier"}
                          </h3>
                          <p className="text-xs text-slate-500">{doc.file_name}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {missingFields.length > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              Missing: {missingFields.join(", ")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              All key fields present
                            </span>
                          )}
                        </div>
                      </div>

                      {eq ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Tax ({eq.currency})
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={eq.tax_amount}
                              onChange={(e) =>
                                updateField(doc.id, "tax_amount", Number(e.target.value))
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Shipping ({eq.currency})
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={eq.shipping_cost}
                              onChange={(e) =>
                                updateField(doc.id, "shipping_cost", Number(e.target.value))
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Other Charges ({eq.currency})
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={eq.other_charges}
                              onChange={(e) =>
                                updateField(doc.id, "other_charges", Number(e.target.value))
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Delivery Days {!eq.delivery_days && <span className="text-amber-600">*</span>}
                            </label>
                            <input
                              type="number"
                              min={0}
                              placeholder="Missing"
                              value={eq.delivery_days ?? ""}
                              onChange={(e) =>
                                updateField(
                                  doc.id,
                                  "delivery_days",
                                  e.target.value ? Number(e.target.value) : null
                                )
                              }
                              className={`mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs ${
                                eq.delivery_days == null
                                  ? "border-amber-300 bg-amber-50/40"
                                  : "border-slate-300"
                              }`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Payment Terms {!eq.payment_terms && <span className="text-amber-600">*</span>}
                            </label>
                            <input
                              type="text"
                              placeholder="e.g., Net 30"
                              value={eq.payment_terms ?? ""}
                              onChange={(e) =>
                                updateField(doc.id, "payment_terms", e.target.value || null)
                              }
                              className={`mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs ${
                                !eq.payment_terms
                                  ? "border-amber-300 bg-amber-50/40"
                                  : "border-slate-300"
                              }`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              Warranty {!eq.warranty_terms && <span className="text-amber-600">*</span>}
                            </label>
                            <input
                              type="text"
                              placeholder="Missing"
                              value={eq.warranty_terms ?? ""}
                              onChange={(e) =>
                                updateField(doc.id, "warranty_terms", e.target.value || null)
                              }
                              className={`mt-1 w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs ${
                                !eq.warranty_terms
                                  ? "border-amber-300 bg-amber-50/40"
                                  : "border-slate-300"
                              }`}
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-amber-700">
                          Extraction record not found. Try re-extracting in File Manager.
                        </p>
                      )}

                      {eq && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <span className="text-slate-600">
                            Line Items Subtotal:{" "}
                            <strong className="text-slate-900">
                              {eq.currency} {eq.subtotal.toLocaleString()}
                            </strong>{" "}
                            • Computed Total:{" "}
                            <strong className="text-slate-900">
                              {eq.currency}{" "}
                              {(
                                eq.subtotal +
                                (Number(eq.tax_amount) || 0) +
                                (Number(eq.shipping_cost) || 0) +
                                (Number(eq.other_charges) || 0)
                              ).toLocaleString()}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSaveExtractedEdits(doc.id)}
                            disabled={savingQuoteId === doc.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[#0e0e0e]" />
                            {savingQuoteId === doc.id ? "Saving..." : "Save Corrections"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Back to Quotations
              </button>
              <button
                type="button"
                onClick={handleStartComparison}
                disabled={creatingComparison || selectedDocIds.length < 2}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0e0e0e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
              >
                <GitCompare className="h-4 w-4" />
                {creatingComparison ? "Building Comparison..." : "Confirm & Start Comparison"}
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
