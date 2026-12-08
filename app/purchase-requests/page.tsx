"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createPurchaseRequestApi,
  fetchPurchaseRequests,
  fetchQuotations,
} from "@/lib/api/client";
import type { PurchaseRequest, QuotationDocument } from "@/lib/types/domain";
import { ClipboardList, Plus, Search, X, ArrowRight } from "lucide-react";

export default function PurchaseRequestsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<PurchaseRequest[]>([]);
  const [docs, setDocs] = useState<QuotationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Operations");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [quantity, setQuantity] = useState("10");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [specifications, setSpecifications] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchPurchaseRequests(), fetchQuotations()])
      .then(([prList, docList]) => {
        if (!active) return;
        setItems(prList);
        setDocs(docList);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load purchase requests");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const quoteCounts = useMemo(() => {
    const map: Record<string, number> = {};
    docs.forEach((d) => {
      map[d.purchase_request_id] = (map[d.purchase_request_id] ?? 0) + 1;
    });
    return map;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((pr) => {
      if (statusFilter && pr.status !== statusFilter) return false;
      if (
        q &&
        !pr.title.toLowerCase().includes(q) &&
        !pr.reference_code.toLowerCase().includes(q) &&
        !(pr.department ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, statusFilter]);

  const fillSamplePr = () => {
    const nextMonth = new Date(Date.now() + 25 * 86400_000).toISOString().slice(0, 10);
    setTitle("Cloud GPU Compute Nodes — AI Lab");
    setDepartment("Engineering");
    setQuantity("8");
    setBudget("2400000");
    setCurrency("INR");
    setDeliveryDate(nextMonth);
    setSpecifications(
      "8x Dual-GPU Rackmount Servers: 128GB ECC RAM, 4TB NVMe RAID, 3-Year Onsite SLA Warranty."
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError("Purchase title must be at least 3 characters.");
      return;
    }
    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum < 1) {
      setError("Required quantity must be at least 1.");
      return;
    }
    if (budget && (!Number.isFinite(Number(budget)) || Number(budget) <= 0)) {
      setError("Expected budget must be a positive number.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createPurchaseRequestApi({
        title: title.trim(),
        department: department.trim() || undefined,
        budget_amount: budget ? Number(budget) : null,
        currency,
        required_quantity: Number(quantity) || 1,
        target_delivery_date: deliveryDate || undefined,
        specifications: specifications || undefined,
      });
      setItems((prev) => [created, ...prev]);
      setTitle("");
      setBudget("");
      setSpecifications("");
      setCreateOpen(false);
      toast({
        title: "Purchase request created",
        description: `${created.reference_code} — ${created.title}`,
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Purchase Requests"
      subtitle="Track procurement requests, budgets, specifications, and attached supplier quotations"
      actions={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424]"
        >
          <Plus className="h-4 w-4" />
          New Purchase Request
        </button>
      }
    >
      <div className="space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        {/* Search & Status Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Request ID, title, or department..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-[#0e0e0e] focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0e0e0e] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="collecting_quotes">Collecting Quotes</option>
            <option value="comparing">Comparing</option>
            <option value="decided">Decided</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        {loading ? (
          <LoadingState message="Loading purchase requests..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-8 w-8" />}
            title="No purchase requests found"
            description="Create a new purchase request or adjust your search filters."
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424]"
              >
                + New Purchase Request
              </button>
            }
          />
        ) : (
          <DataTable
            rowKey={(pr) => pr.id}
            rows={filtered}
            columns={[
              {
                key: "reference_code",
                header: "Request ID",
                sortValue: (pr) => pr.reference_code,
                render: (pr) => (
                  <Link
                    href={`/purchase-requests/${pr.id}`}
                    className="font-mono text-xs font-semibold text-[#0e0e0e] hover:underline"
                  >
                    {pr.reference_code}
                  </Link>
                ),
              },
              {
                key: "title",
                header: "Purchase Title",
                sortValue: (pr) => pr.title,
                render: (pr) => (
                  <div>
                    <Link
                      href={`/purchase-requests/${pr.id}`}
                      className="font-medium text-slate-900 hover:text-[#d72424]"
                    >
                      {pr.title}
                    </Link>
                    {pr.department && (
                      <p className="text-[11px] text-slate-500">{pr.department}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "quantity",
                header: "Quantity",
                sortValue: (pr) => pr.required_quantity,
                render: (pr) => (
                  <span className="tabular-nums text-xs font-medium text-slate-800">
                    {pr.required_quantity}
                  </span>
                ),
              },
              {
                key: "budget",
                header: "Budget",
                sortValue: (pr) => pr.budget_amount ?? 0,
                render: (pr) => (
                  <span className="tabular-nums text-xs font-medium text-slate-800">
                    {pr.budget_amount != null
                      ? `${pr.currency} ${pr.budget_amount.toLocaleString()}`
                      : "—"}
                  </span>
                ),
              },
              {
                key: "quotes",
                header: "Quotations",
                sortValue: (pr) => quoteCounts[pr.id] ?? 0,
                render: (pr) => (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
                    {quoteCounts[pr.id] ?? 0}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                sortValue: (pr) => pr.status,
                render: (pr) => <StatusBadge status={pr.status} />,
              },
              {
                key: "created_at",
                header: "Created Date",
                sortValue: (pr) => pr.created_at,
                render: (pr) => (
                  <span className="text-xs text-slate-500">
                    {new Date(pr.created_at).toLocaleDateString()}
                  </span>
                ),
              },
              {
                key: "actions",
                header: "",
                render: (pr) => (
                  <Link
                    href={`/purchase-requests/${pr.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0e0e0e] hover:underline"
                  >
                    Details <ArrowRight className="h-3 w-3" />
                  </Link>
                ),
              },
            ]}
          />
        )}

        {/* Create Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  New Purchase Request
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fillSamplePr}
                    className="rounded-lg border border-[#0e0e0e]/15 bg-[#f3f4ef] px-2.5 py-1 text-[11px] font-semibold text-[#0e0e0e] hover:bg-[#0e0e0e]/10"
                  >
                    Fill Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Purchase Title *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Cloud Backup Storage Nodes"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Department
                    </label>
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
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
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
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
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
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
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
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
                      Target Delivery Date
                    </label>
                    <input
                      type="date"
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Specifications
                    </label>
                    <textarea
                      rows={3}
                      value={specifications}
                      onChange={(e) => setSpecifications(e.target.value)}
                      placeholder="Technical specs, warranty requirements, delivery instructions..."
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0e0e0e] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#0e0e0e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d72424] disabled:opacity-50"
                  >
                    {submitting ? "Creating..." : "Create Request"}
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
