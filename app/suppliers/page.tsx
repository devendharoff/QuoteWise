"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import {
  fetchComparisons,
  fetchQuotations,
  fetchSuppliers,
} from "@/lib/api/client";
import type {
  ComparisonResult,
  QuotationDocument,
  Supplier,
} from "@/lib/types/domain";
import { Building2, Plus, Search, Mail, Phone, Globe, X } from "lucide-react";

export default function SuppliersPage() {
  const { toast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [comparisons, setComparisons] = useState<ComparisonResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [country, setCountry] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([fetchSuppliers(), fetchQuotations(), fetchComparisons()])
      .then(([supList, docList, cmpList]) => {
        setSuppliers(supList);
        setDocs(docList);
        setComparisons(cmpList);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load suppliers"))
      .finally(() => setLoading(false));
  }, []);

  const enrichedSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.contact_name ?? "").toLowerCase().includes(q) ||
          (s.contact_email ?? "").toLowerCase().includes(q) ||
          (s.country ?? "").toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const supDocs = docs.filter((d) => d.supplier_id === s.id);
        const history = comparisons.filter((c) =>
          c.deterministic_summary.rows.some((r) => r.supplier_id === s.id)
        );
        const totals = history
          .map(
            (c) =>
              c.deterministic_summary.rows.find((r) => r.supplier_id === s.id)
                ?.computed_total
          )
          .filter((v): v is number => typeof v === "number");
        const avgPrice =
          totals.length > 0
            ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length)
            : null;
        return {
          ...s,
          quoteCount: supDocs.length,
          avgPrice,
          history,
        };
      });
  }, [suppliers, docs, comparisons, search]);

  const fillSampleSupplier = () => {
    setName("Deccan Precision Systems Pvt Ltd");
    setContactName("Kiran Kulkarni");
    setContactEmail("rfq@deccanprecision.in");
    setCountry("India (Pune)");
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Supplier name must be at least 2 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          contact_name: contactName.trim() || null,
          contact_email: contactEmail.trim() || null,
          country: country.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add supplier");
      setSuppliers((prev) => [json.data, ...prev]);
      setName("");
      setContactName("");
      setContactEmail("");
      setCountry("");
      setAddOpen(false);
      toast({ title: "Supplier added", description: json.data.name, variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add supplier");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Suppliers"
      subtitle="Supplier directory with quotation counts, average quoted price, and historical comparisons"
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424]"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      }
    >
      <div className="space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers by name, contact, or country..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-[#0e0e0e] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading supplier directory..." />
        ) : enrichedSuppliers.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-8 w-8" />}
            title="No suppliers found"
            description="Add a supplier or upload a quotation to populate the directory."
          />
        ) : (
          <DataTable
            rowKey={(s) => s.id}
            rows={enrichedSuppliers}
            columns={[
              {
                key: "name",
                header: "Supplier Name",
                sortValue: (s) => s.name,
                render: (s) => (
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Globe className="h-3 w-3" />
                      {s.country ?? "Not specified"} •{" "}
                      {s.payment_terms_default ?? "Standard terms"}
                    </p>
                  </div>
                ),
              },
              {
                key: "contact",
                header: "Contact Information",
                render: (s) => (
                  <div className="space-y-0.5 text-xs">
                    <p className="font-medium text-slate-800">
                      {s.contact_name ?? "—"}
                    </p>
                    {s.contact_email && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Mail className="h-3 w-3" />
                        {s.contact_email}
                      </p>
                    )}
                    {s.contact_phone && (
                      <p className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Phone className="h-3 w-3" />
                        {s.contact_phone}
                      </p>
                    )}
                  </div>
                ),
              },
              {
                key: "quotes",
                header: "Quotations",
                sortValue: (s) => s.quoteCount,
                render: (s) => (
                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                    {s.quoteCount}
                  </span>
                ),
              },
              {
                key: "avg_price",
                header: "Average Quoted Price",
                sortValue: (s) => s.avgPrice ?? 0,
                render: (s) => (
                  <span className="text-xs font-semibold text-slate-900 tabular-nums">
                    {s.avgPrice != null ? `₹${s.avgPrice.toLocaleString("en-IN")}` : "No data yet"}
                  </span>
                ),
              },
              {
                key: "history",
                header: "Comparison History",
                render: (s) =>
                  s.history.length === 0 ? (
                    <span className="text-xs text-slate-400">No comparisons</span>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {s.history.slice(0, 2).map((c) => (
                        <Link
                          key={c.id}
                          href={`/comparisons/${c.id}`}
                          className="text-xs font-medium text-[#0e0e0e] hover:underline truncate max-w-[220px]"
                        >
                          {c.title}
                        </Link>
                      ))}
                    </div>
                  ),
              },
            ]}
          />
        )}

        {addOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Add Supplier
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fillSampleSupplier}
                    className="rounded-lg border border-[#0e0e0e]/15 bg-[#f3f4ef] px-2.5 py-1 text-[11px] font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
                  >
                    Fill Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <form onSubmit={handleAddSupplier} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Supplier Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Pacific Precision Hardware"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Name
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
                  >
                    {submitting ? "Adding..." : "Save Supplier"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
