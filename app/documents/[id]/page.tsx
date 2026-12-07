"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { FilePreviewModal } from "@/components/files/FilePreviewModal";
import {
  extractQuotationApi,
  fetchQuotationDetail,
  updateExtractedQuoteApi,
} from "@/lib/api/client";
import type { ExtractedQuote, QuoteLineItem, QuotationDocument } from "@/lib/types/domain";
import { Sparkles, Save, Eye, Download, Plus, Trash2, CheckCircle2 } from "lucide-react";

export default function DocumentReviewPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Document Review & Extraction">
          <LoadingState message="Loading document..." />
        </AppShell>
      }
    >
      <DocumentReviewContent />
    </Suspense>
  );
}

function DocumentReviewContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [document, setDocument] = useState<QuotationDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable form state
  const [quoteNumber, setQuoteNumber] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [deliveryDays, setDeliveryDays] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [warrantyTerms, setWarrantyTerms] = useState("");
  const [taxAmount, setTaxAmount] = useState("0");
  const [shippingCost, setShippingCost] = useState("0");
  const [otherCharges, setOtherCharges] = useState("0");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([]);
  const [verified, setVerified] = useState(false);

  const populateForm = (eq: ExtractedQuote | null) => {
    if (!eq) return;
    setQuoteNumber(eq.quote_number ?? "");
    setCurrency(eq.currency || "USD");
    setDeliveryDays(eq.delivery_days != null ? String(eq.delivery_days) : "");
    setPaymentTerms(eq.payment_terms ?? "");
    setWarrantyTerms(eq.warranty_terms ?? "");
    setTaxAmount(String(eq.tax_amount ?? 0));
    setShippingCost(String(eq.shipping_cost ?? 0));
    setOtherCharges(String(eq.other_charges ?? 0));
    setNotes(eq.notes ?? "");
    setLineItems(eq.line_items ?? []);
    setVerified(eq.verified_by_user);
  };

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetchQuotationDetail(id);
      setDocument(res.document);
      setPreviewUrl(res.previewUrl);
      setDownloadUrl(res.downloadUrl);
      populateForm(res.extractedQuote);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load document");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchQuotationDetail(id)
      .then((res) => {
        if (!active) return;
        setDocument(res.document);
        setPreviewUrl(res.previewUrl);
        setDownloadUrl(res.downloadUrl);
        populateForm(res.extractedQuote);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load document");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleExtract = async () => {
    setExtracting(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await extractQuotationApi(id);
      populateForm(res.extractedQuote);
      await load();
      setSavedNotice("Gemini extraction completed and financial totals recalculated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setExtracting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const updated = await updateExtractedQuoteApi(id, {
        quote_number: quoteNumber || null,
        currency,
        delivery_days: deliveryDays ? Number(deliveryDays) : null,
        payment_terms: paymentTerms || null,
        warranty_terms: warrantyTerms || null,
        tax_amount: Number(taxAmount) || 0,
        shipping_cost: Number(shippingCost) || 0,
        other_charges: Number(otherCharges) || 0,
        notes: notes || null,
        line_items: lineItems.map((item) => ({
          ...item,
          quantity: Number(item.quantity) || 0,
          unit_price: Number(item.unit_price) || 0,
          line_total: (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
        })),
        verified_by_user: true,
      });
      populateForm(updated);
      setSavedNotice("Extracted quotation fields saved and verified.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save extracted fields");
    } finally {
      setSaving(false);
    }
  };

  const computedSubtotal = lineItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0
  );
  const computedTotal =
    computedSubtotal +
    (Number(taxAmount) || 0) +
    (Number(shippingCost) || 0) +
    (Number(otherCharges) || 0);

  return (
    <AppShell
      title="Document Review & Extraction"
      subtitle={document ? `${document.file_name} • ${document.supplier_name}` : "Inspect and verify extracted quotation fields"}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            disabled={!document}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            Preview File
          </button>
          {downloadUrl && (
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Download
            </a>
          )}
          <button
            type="button"
            onClick={handleExtract}
            disabled={extracting || !document}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {extracting ? "Extracting..." : "Run AI Extraction"}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{savedNotice}</span>
          </div>
        )}

        {loading || !document ? (
          <LoadingState message="Loading quotation document..." />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <div>
                  <span className="text-xs text-slate-500">Purchase Request</span>
                  <p className="font-medium text-slate-900">
                    {document.purchase_request_title} ({document.purchase_request_code})
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Supplier</span>
                  <p className="font-medium text-slate-900">{document.supplier_name}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Status</span>
                  <div className="mt-0.5 flex items-center gap-2">
                    <StatusBadge status={document.processing_status} />
                    {verified && <StatusBadge status="Completed" label="User Verified" />}
                  </div>
                </div>
              </div>
              <Link
                href={`/comparisons/new?pr=${document.purchase_request_id}`}
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Compare Quotes for this PR
              </Link>
            </div>

            {lineItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No extracted quotation data yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Run AI Extraction&rdquo; above or add line items manually.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleExtract}
                    disabled={extracting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    <Sparkles className="h-4 w-4" />
                    Extract with Gemini AI
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([
                        {
                          description: "Quoted Item",
                          quantity: 1,
                          unit: "unit",
                          unit_price: 0,
                          line_total: 0,
                        },
                      ])
                    }
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Add Line Item Manually
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-6">
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Quote Number</label>
                    <input
                      type="text"
                      value={quoteNumber}
                      onChange={(e) => setQuoteNumber(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Currency</label>
                    <input
                      type="text"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Delivery Lead Time (days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={deliveryDays}
                      onChange={(e) => setDeliveryDays(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Payment Terms</label>
                    <input
                      type="text"
                      value={paymentTerms}
                      onChange={(e) => setPaymentTerms(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Warranty Terms</label>
                    <input
                      type="text"
                      value={warrantyTerms}
                      onChange={(e) => setWarrantyTerms(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Notes</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">Line Items</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setLineItems((prev) => [
                          ...prev,
                          {
                            description: "",
                            quantity: 1,
                            unit: "unit",
                            unit_price: 0,
                            line_total: 0,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Row
                    </button>
                  </div>

                  <div className="space-y-2">
                    {lineItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 items-center gap-2 rounded-lg bg-slate-50 p-2"
                      >
                        <input
                          type="text"
                          placeholder="Description"
                          value={item.description}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setLineItems(next);
                          }}
                          required
                          className="col-span-5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                        <input
                          type="number"
                          min={0}
                          step="any"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx] = { ...next[idx], quantity: Number(e.target.value) };
                            setLineItems(next);
                          }}
                          className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="Unit Price"
                          value={item.unit_price}
                          onChange={(e) => {
                            const next = [...lineItems];
                            next[idx] = { ...next[idx], unit_price: Number(e.target.value) };
                            setLineItems(next);
                          }}
                          className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                        <div className="col-span-2 text-right font-mono text-sm font-medium text-slate-800">
                          {((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)).toFixed(2)}
                        </div>
                        <button
                          type="button"
                          onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                          disabled={lineItems.length <= 1}
                          className="col-span-1 flex justify-center text-rose-600 hover:text-rose-700 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 md:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Tax Amount</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={taxAmount}
                        onChange={(e) => setTaxAmount(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Shipping Cost</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={shippingCost}
                        onChange={(e) => setShippingCost(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Other Charges</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={otherCharges}
                        onChange={(e) => setOtherCharges(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="rounded-lg bg-slate-900 p-3 text-white">
                      <span className="text-xs text-slate-300">Deterministic Total</span>
                      <p className="text-lg font-bold">
                        {currency} {computedTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save & Verify Extracted Data"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>

      <FilePreviewModal
        open={previewOpen}
        document={document}
        previewUrl={previewUrl}
        downloadUrl={downloadUrl}
        onClose={() => setPreviewOpen(false)}
      />
    </AppShell>
  );
}
