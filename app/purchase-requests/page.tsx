"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { createPurchaseRequestApi, fetchPurchaseRequests } from "@/lib/api/client";
import type { PurchaseRequest } from "@/lib/types/domain";
import { Plus, UploadCloud } from "lucide-react";

export default function PurchaseRequestsPage() {
  const [items, setItems] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Operations");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [quantity, setQuantity] = useState("10");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [specifications, setSpecifications] = useState("");

  useEffect(() => {
    let active = true;
    fetchPurchaseRequests()
      .then((data) => {
        if (active) setItems(data);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await createPurchaseRequestApi({
        title,
        department,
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Purchase Requests"
      subtitle="Create and track procurement requests before collecting supplier quotations"
    >
      <div className="space-y-6">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />

        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            New Purchase Request
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Request Title *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Cloud Backup Storage Nodes"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Required Qty *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="INR">INR</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Budget
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g., 50000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Delivery Date
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Specifications
              </label>
              <input
                type="text"
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                placeholder="Key technical & SLA requirements"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? "Creating..." : "Create Purchase Request"}
            </button>
          </div>
        </form>

        {loading ? (
          <LoadingState message="Loading purchase requests..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No purchase requests"
            description="Use the form above to create your first purchase request."
          />
        ) : (
          <DataTable
            rowKey={(r) => r.id}
            rows={items}
            columns={[
              {
                key: "ref",
                header: "Reference",
                render: (r) => (
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {r.reference_code}
                  </span>
                ),
              },
              {
                key: "title",
                header: "Title",
                render: (r) => (
                  <div>
                    <p className="font-medium text-slate-900">{r.title}</p>
                    {r.department && (
                      <p className="text-xs text-slate-500">{r.department}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "qty",
                header: "Req Qty",
                render: (r) => r.required_quantity,
              },
              {
                key: "budget",
                header: "Budget",
                render: (r) =>
                  r.budget_amount != null
                    ? `${r.currency} ${r.budget_amount.toLocaleString()}`
                    : "—",
              },
              {
                key: "status",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "actions",
                header: "Actions",
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/upload?pr=${r.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      Upload Quotes
                    </Link>
                    <Link
                      href={`/comparisons/new?pr=${r.id}`}
                      className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      Compare
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>
    </AppShell>
  );
}
