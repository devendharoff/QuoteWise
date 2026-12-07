-- QuoteWise Initial Database Schema & Storage Setup
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.
-- It creates all core tables, Row Level Security (RLS) policies, indexes,
-- and the private `quotation-documents` storage bucket.

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  company_name TEXT,
  role TEXT DEFAULT 'procurement_manager',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Purchase Requests
CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  reference_code TEXT NOT NULL,
  department TEXT,
  budget_amount NUMERIC(14, 2),
  currency TEXT NOT NULL DEFAULT 'USD',
  required_quantity INTEGER NOT NULL DEFAULT 1,
  target_delivery_date DATE,
  specifications TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'collecting_quotes', 'comparing', 'decided', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, reference_code)
);

-- 3. Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  country TEXT,
  payment_terms_default TEXT,
  rating NUMERIC(3, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, name)
);

-- 4. Quotation Documents (metadata only; binaries stored in private Supabase Storage)
CREATE TABLE IF NOT EXISTS public.quotation_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purchase_request_id UUID NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'XLSX', 'CSV', 'JPG', 'PNG')),
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0),
  storage_path TEXT NOT NULL UNIQUE,
  sha256_hash TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'Uploaded' CHECK (processing_status IN ('Uploaded', 'Processing', 'Completed', 'Failed')),
  extraction_error TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Extracted Quotes
CREATE TABLE IF NOT EXISTS public.extracted_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quotation_document_id UUID NOT NULL UNIQUE REFERENCES public.quotation_documents(id) ON DELETE CASCADE,
  quote_number TEXT,
  quote_date DATE,
  validity_date DATE,
  currency TEXT NOT NULL DEFAULT 'USD',
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  shipping_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
  other_charges NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  delivery_days INTEGER,
  payment_terms TEXT,
  warranty_terms TEXT,
  notes TEXT,
  confidence_score NUMERIC(4, 3),
  verified_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Comparison Results
CREATE TABLE IF NOT EXISTS public.comparison_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purchase_request_id UUID NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  quotation_ids UUID[] NOT NULL DEFAULT '{}',
  deterministic_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  spec_comparison_notes TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'analyzed', 'recommended', 'decided')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Risk Findings
CREATE TABLE IF NOT EXISTS public.risk_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  comparison_id UUID NOT NULL REFERENCES public.comparison_results(id) ON DELETE CASCADE,
  quotation_document_id UUID REFERENCES public.quotation_documents(id) ON DELETE SET NULL,
  supplier_name TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  mitigation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Recommendations
CREATE TABLE IF NOT EXISTS public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  comparison_id UUID NOT NULL UNIQUE REFERENCES public.comparison_results(id) ON DELETE CASCADE,
  recommended_supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  recommended_quotation_id UUID REFERENCES public.quotation_documents(id) ON DELETE SET NULL,
  recommended_supplier_name TEXT NOT NULL,
  overall_score NUMERIC(5, 2) NOT NULL,
  rationale TEXT NOT NULL,
  cost_savings_estimate NUMERIC(14, 2),
  key_trade_offs JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Final Decisions
CREATE TABLE IF NOT EXISTS public.final_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  comparison_id UUID NOT NULL UNIQUE REFERENCES public.comparison_results(id) ON DELETE CASCADE,
  purchase_request_id UUID NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  selected_supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  selected_quotation_id UUID REFERENCES public.quotation_documents(id) ON DELETE SET NULL,
  selected_supplier_name TEXT NOT NULL,
  final_agreed_amount NUMERIC(14, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  decision_notes TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_purchase_requests_owner ON public.purchase_requests(owner_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_owner ON public.suppliers(owner_id);
CREATE INDEX IF NOT EXISTS idx_quotation_docs_owner_pr ON public.quotation_documents(owner_id, purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_quotation_docs_hash ON public.quotation_documents(owner_id, purchase_request_id, sha256_hash);
CREATE INDEX IF NOT EXISTS idx_comparison_results_owner_pr ON public.comparison_results(owner_id, purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_risk_findings_comparison ON public.risk_findings(comparison_id);
CREATE INDEX IF NOT EXISTS idx_risk_findings_owner ON public.risk_findings(owner_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_owner ON public.recommendations(owner_id);
CREATE INDEX IF NOT EXISTS idx_final_decisions_owner ON public.final_decisions(owner_id);
CREATE INDEX IF NOT EXISTS idx_comparison_results_pr_id ON public.comparison_results(purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_extracted_quotes_owner_id ON public.extracted_quotes(owner_id);
CREATE INDEX IF NOT EXISTS idx_final_decisions_pr_id ON public.final_decisions(purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_final_decisions_quotation_id ON public.final_decisions(selected_quotation_id);
CREATE INDEX IF NOT EXISTS idx_final_decisions_supplier_id ON public.final_decisions(selected_supplier_id);
CREATE INDEX IF NOT EXISTS idx_quotation_documents_pr_id ON public.quotation_documents(purchase_request_id);
CREATE INDEX IF NOT EXISTS idx_quotation_documents_supplier_id ON public.quotation_documents(supplier_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_quotation_id ON public.recommendations(recommended_quotation_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_supplier_id ON public.recommendations(recommended_supplier_id);
CREATE INDEX IF NOT EXISTS idx_risk_findings_quotation_id ON public.risk_findings(quotation_document_id);

-- Functions & Triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data ->> 'full_name'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_dashboard_metrics()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'purchase_requests', (SELECT COUNT(*) FROM public.purchase_requests WHERE owner_id = (select auth.uid())),
    'quotation_documents', (SELECT COUNT(*) FROM public.quotation_documents WHERE owner_id = (select auth.uid())),
    'completed_extractions', (SELECT COUNT(*) FROM public.quotation_documents WHERE owner_id = (select auth.uid()) AND processing_status = 'Completed'),
    'comparisons', (SELECT COUNT(*) FROM public.comparison_results WHERE owner_id = (select auth.uid())),
    'risk_findings', (SELECT COUNT(*) FROM public.risk_findings WHERE owner_id = (select auth.uid())),
    'final_decisions', (SELECT COUNT(*) FROM public.final_decisions WHERE owner_id = (select auth.uid()))
  );
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics() TO authenticated;

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracted_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparison_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.final_decisions ENABLE ROW LEVEL SECURITY;

-- RLS Policies (idempotent via DROP IF EXISTS + CREATE)
DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Users manage own purchase_requests" ON public.purchase_requests;
CREATE POLICY "Users manage own purchase_requests" ON public.purchase_requests
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own suppliers" ON public.suppliers;
CREATE POLICY "Users manage own suppliers" ON public.suppliers
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own quotation_documents" ON public.quotation_documents;
CREATE POLICY "Users manage own quotation_documents" ON public.quotation_documents
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own extracted_quotes" ON public.extracted_quotes;
CREATE POLICY "Users manage own extracted_quotes" ON public.extracted_quotes
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own comparison_results" ON public.comparison_results;
CREATE POLICY "Users manage own comparison_results" ON public.comparison_results
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own risk_findings" ON public.risk_findings;
CREATE POLICY "Users manage own risk_findings" ON public.risk_findings
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own recommendations" ON public.recommendations;
CREATE POLICY "Users manage own recommendations" ON public.recommendations
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own final_decisions" ON public.final_decisions;
CREATE POLICY "Users manage own final_decisions" ON public.final_decisions
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- Private Storage Bucket: quotation-documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'quotation-documents',
  'quotation-documents',
  FALSE,
  20971520, -- 20MB
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'image/jpeg',
    'image/png'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS Policies: users can only access files under their own <owner_id>/ prefix
DROP POLICY IF EXISTS "Users upload own quotation files" ON storage.objects;
CREATE POLICY "Users upload own quotation files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'quotation-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users read own quotation files" ON storage.objects;
CREATE POLICY "Users read own quotation files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'quotation-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users update own quotation files" ON storage.objects;
CREATE POLICY "Users update own quotation files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'quotation-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own quotation files" ON storage.objects;
CREATE POLICY "Users delete own quotation files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'quotation-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
