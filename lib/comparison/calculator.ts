import type {
  DeterministicComparisonSummary,
  ExtractedQuote,
  PurchaseRequest,
  QuoteLineItem,
  QuotationDocument,
  SupplierComparisonRow,
} from "@/lib/types/domain";

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function recalculateQuoteTotals(input: {
  line_items: QuoteLineItem[];
  tax_amount: number;
  shipping_cost: number;
  other_charges: number;
}): {
  line_items: QuoteLineItem[];
  subtotal: number;
  tax_amount: number;
  shipping_cost: number;
  other_charges: number;
  total_amount: number;
} {
  const normalizedItems = input.line_items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unit_price) || 0);
    const lineTotal = round2(qty * unitPrice);
    return {
      ...item,
      quantity: qty,
      unit_price: round2(unitPrice),
      line_total: lineTotal,
    };
  });

  const subtotal = round2(normalizedItems.reduce((sum, item) => sum + item.line_total, 0));
  const tax_amount = round2(Math.max(0, Number(input.tax_amount) || 0));
  const shipping_cost = round2(Math.max(0, Number(input.shipping_cost) || 0));
  const other_charges = round2(Math.max(0, Number(input.other_charges) || 0));
  const total_amount = round2(subtotal + tax_amount + shipping_cost + other_charges);

  return {
    line_items: normalizedItems,
    subtotal,
    tax_amount,
    shipping_cost,
    other_charges,
    total_amount,
  };
}

export function buildDeterministicComparison(
  purchaseRequest: PurchaseRequest,
  entries: Array<{ document: QuotationDocument; quote: ExtractedQuote }>
): DeterministicComparisonSummary {
  const rawRows = entries.map(({ document, quote }) => {
    const recalc = recalculateQuoteTotals({
      line_items: quote.line_items,
      tax_amount: quote.tax_amount,
      shipping_cost: quote.shipping_cost,
      other_charges: quote.other_charges,
    });

    const totalQuantity = recalc.line_items.reduce((sum, item) => sum + item.quantity, 0);
    const quantityDelta = totalQuantity - purchaseRequest.required_quantity;
    const reportedTotal = round2(quote.total_amount);
    const totalDiscrepancy = round2(recalc.total_amount - reportedTotal);
    const budgetDelta =
      purchaseRequest.budget_amount != null
        ? round2(recalc.total_amount - purchaseRequest.budget_amount)
        : null;

    return {
      quotation_id: document.id,
      supplier_id: document.supplier_id,
      supplier_name: document.supplier_name ?? "Unknown Supplier",
      file_name: document.file_name,
      currency: quote.currency || purchaseRequest.currency,
      subtotal: recalc.subtotal,
      tax_amount: recalc.tax_amount,
      shipping_cost: recalc.shipping_cost,
      other_charges: recalc.other_charges,
      computed_total: recalc.total_amount,
      reported_total: reportedTotal,
      total_discrepancy: totalDiscrepancy,
      total_quantity: totalQuantity,
      required_quantity: purchaseRequest.required_quantity,
      quantity_match: totalQuantity >= purchaseRequest.required_quantity,
      quantity_delta: quantityDelta,
      price_delta_from_lowest: 0,
      price_delta_pct: 0,
      budget_delta: budgetDelta,
      within_budget: budgetDelta != null ? budgetDelta <= 0 : null,
      delivery_days: quote.delivery_days,
      payment_terms: quote.payment_terms,
      warranty_terms: quote.warranty_terms,
      line_items: recalc.line_items,
    } satisfies SupplierComparisonRow;
  });

  const sortedByTotal = [...rawRows].sort((a, b) => a.computed_total - b.computed_total);
  const lowest = sortedByTotal[0] ?? null;
  const highest = sortedByTotal[sortedByTotal.length - 1] ?? null;
  const lowestAmount = lowest ? lowest.computed_total : 0;
  const highestAmount = highest ? highest.computed_total : 0;
  const averageAmount =
    rawRows.length > 0
      ? round2(rawRows.reduce((sum, r) => sum + r.computed_total, 0) / rawRows.length)
      : 0;

  const rows: SupplierComparisonRow[] = rawRows.map((row) => {
    const delta = round2(row.computed_total - lowestAmount);
    const pct = lowestAmount > 0 ? round2((delta / lowestAmount) * 100) : 0;
    return {
      ...row,
      price_delta_from_lowest: delta,
      price_delta_pct: pct,
    };
  });

  const withDelivery = rows.filter((r) => r.delivery_days != null);
  const fastest =
    withDelivery.sort((a, b) => (a.delivery_days ?? 9999) - (b.delivery_days ?? 9999))[0] ?? null;

  const spreadAmount = round2(highestAmount - lowestAmount);
  const spreadPct = lowestAmount > 0 ? round2((spreadAmount / lowestAmount) * 100) : 0;

  return {
    purchase_request_id: purchaseRequest.id,
    purchase_request_title: purchaseRequest.title,
    required_quantity: purchaseRequest.required_quantity,
    budget_amount: purchaseRequest.budget_amount,
    currency: purchaseRequest.currency,
    lowest_total_quotation_id: lowest ? lowest.quotation_id : null,
    lowest_total_supplier: lowest ? lowest.supplier_name : null,
    lowest_total_amount: lowestAmount,
    highest_total_amount: highestAmount,
    average_total_amount: averageAmount,
    spread_amount: spreadAmount,
    spread_pct: spreadPct,
    fastest_delivery_days: fastest?.delivery_days ?? null,
    fastest_delivery_supplier: fastest?.supplier_name ?? null,
    rows,
  };
}
