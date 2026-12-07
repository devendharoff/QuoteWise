import { z } from "zod";

export const ALLOWED_FILE_TYPES = ["PDF", "XLSX", "CSV", "JPG", "PNG"] as const;
export type AllowedFileType = (typeof ALLOWED_FILE_TYPES)[number];

export const PROCESSING_STATUSES = ["Uploaded", "Processing", "Completed", "Failed"] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export const PR_STATUSES = ["draft", "collecting_quotes", "comparing", "decided", "closed"] as const;
export type PurchaseRequestStatus = (typeof PR_STATUSES)[number];

export const RISK_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type RiskSeverity = (typeof RISK_SEVERITIES)[number];

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_MIME_TYPES: Record<string, AllowedFileType> = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "application/vnd.ms-excel": "XLSX",
  "text/csv": "CSV",
  "application/csv": "CSV",
  "image/jpeg": "JPG",
  "image/jpg": "JPG",
  "image/png": "PNG",
};

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface PurchaseRequest {
  id: string;
  owner_id: string;
  title: string;
  reference_code: string;
  department: string | null;
  budget_amount: number | null;
  currency: string;
  required_quantity: number;
  target_delivery_date: string | null;
  specifications: string | null;
  status: PurchaseRequestStatus;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  owner_id: string;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  country: string | null;
  payment_terms_default: string | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface QuotationDocument {
  id: string;
  owner_id: string;
  purchase_request_id: string;
  supplier_id: string;
  file_name: string;
  file_type: AllowedFileType;
  mime_type: string;
  file_size: number;
  storage_path: string;
  sha256_hash: string;
  processing_status: ProcessingStatus;
  extraction_error: string | null;
  version: number;
  uploaded_at: string;
  updated_at: string;
  supplier_name?: string;
  purchase_request_title?: string;
  purchase_request_code?: string;
}

export const LineItemSchema = z.object({
  sku: z.string().optional().nullable(),
  description: z.string().min(1),
  quantity: z.number().nonnegative(),
  unit: z.string().default("unit"),
  unit_price: z.number().nonnegative(),
  line_total: z.number().nonnegative(),
});

export type QuoteLineItem = z.infer<typeof LineItemSchema>;

export interface ExtractedQuote {
  id: string;
  owner_id: string;
  quotation_document_id: string;
  quote_number: string | null;
  quote_date: string | null;
  validity_date: string | null;
  currency: string;
  line_items: QuoteLineItem[];
  subtotal: number;
  tax_amount: number;
  shipping_cost: number;
  other_charges: number;
  total_amount: number;
  delivery_days: number | null;
  payment_terms: string | null;
  warranty_terms: string | null;
  notes: string | null;
  confidence_score: number | null;
  verified_by_user: boolean;
  extracted_at: string;
  updated_at: string;
}

export interface SupplierComparisonRow {
  quotation_id: string;
  supplier_id: string;
  supplier_name: string;
  file_name: string;
  currency: string;
  subtotal: number;
  tax_amount: number;
  shipping_cost: number;
  other_charges: number;
  computed_total: number;
  reported_total: number;
  total_discrepancy: number;
  total_quantity: number;
  required_quantity: number;
  quantity_match: boolean;
  quantity_delta: number;
  price_delta_from_lowest: number;
  price_delta_pct: number;
  budget_delta: number | null;
  within_budget: boolean | null;
  delivery_days: number | null;
  payment_terms: string | null;
  warranty_terms: string | null;
  line_items: QuoteLineItem[];
}

export interface DeterministicComparisonSummary {
  purchase_request_id: string;
  purchase_request_title: string;
  required_quantity: number;
  budget_amount: number | null;
  currency: string;
  lowest_total_quotation_id: string | null;
  lowest_total_supplier: string | null;
  lowest_total_amount: number;
  highest_total_amount: number;
  average_total_amount: number;
  spread_amount: number;
  spread_pct: number;
  fastest_delivery_days: number | null;
  fastest_delivery_supplier: string | null;
  rows: SupplierComparisonRow[];
}

export interface ComparisonResult {
  id: string;
  owner_id: string;
  purchase_request_id: string;
  title: string;
  quotation_ids: string[];
  deterministic_summary: DeterministicComparisonSummary;
  spec_comparison_notes: string | null;
  status: "created" | "analyzed" | "recommended" | "decided";
  created_at: string;
  updated_at: string;
}

export interface RiskFinding {
  id: string;
  owner_id: string;
  comparison_id: string;
  quotation_document_id: string | null;
  supplier_name: string;
  severity: RiskSeverity;
  category: string;
  title: string;
  description: string;
  mitigation: string;
  created_at: string;
}

export interface Recommendation {
  id: string;
  owner_id: string;
  comparison_id: string;
  recommended_supplier_id: string | null;
  recommended_quotation_id: string | null;
  recommended_supplier_name: string;
  overall_score: number;
  rationale: string;
  cost_savings_estimate: number | null;
  key_trade_offs: string[];
  next_steps: string[];
  created_at: string;
}

export interface FinalDecision {
  id: string;
  owner_id: string;
  comparison_id: string;
  purchase_request_id: string;
  selected_supplier_id: string | null;
  selected_quotation_id: string | null;
  selected_supplier_name: string;
  final_agreed_amount: number;
  currency: string;
  decision_notes: string;
  approved_by: string;
  approved_at: string;
}

// Validation Schemas
export const CreatePurchaseRequestSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  reference_code: z.string().min(2).max(50).optional(),
  department: z.string().max(100).optional().nullable(),
  budget_amount: z.coerce.number().positive().optional().nullable(),
  currency: z.string().min(3).max(6).default("INR"),
  required_quantity: z.coerce.number().int().positive().default(1),
  target_delivery_date: z.string().optional().nullable(),
  specifications: z.string().max(4000).optional().nullable(),
});

export const UpdateExtractedQuoteSchema = z.object({
  quote_number: z.string().max(100).optional().nullable(),
  quote_date: z.string().optional().nullable(),
  validity_date: z.string().optional().nullable(),
  currency: z.string().min(3).max(6).default("INR"),
  line_items: z.array(LineItemSchema).min(1, "At least one line item is required"),
  tax_amount: z.coerce.number().nonnegative().default(0),
  shipping_cost: z.coerce.number().nonnegative().default(0),
  other_charges: z.coerce.number().nonnegative().default(0),
  delivery_days: z.coerce.number().int().nonnegative().optional().nullable(),
  payment_terms: z.string().max(300).optional().nullable(),
  warranty_terms: z.string().max(300).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  verified_by_user: z.boolean().optional(),
});

export const CreateComparisonSchema = z.object({
  purchase_request_id: z.string().min(1, "Purchase request is required"),
  title: z.string().min(3).max(200).optional(),
  quotation_ids: z.array(z.string().min(1)).min(2, "Select at least 2 quotations to compare"),
});

export const SaveFinalDecisionSchema = z.object({
  selected_quotation_id: z.string().min(1),
  selected_supplier_id: z.string().optional().nullable(),
  selected_supplier_name: z.string().min(1),
  final_agreed_amount: z.coerce.number().nonnegative(),
  currency: z.string().min(3).max(6).default("INR"),
  decision_notes: z.string().min(3, "Decision rationale is required").max(3000),
  approved_by: z.string().min(2).max(120).default("Procurement Lead"),
});
