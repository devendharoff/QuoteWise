-- Migration: Support Clerk string user IDs (e.g. "user_...") as owner_id
-- Drops auth.users(id) foreign keys and RLS policies that relied on Supabase Auth UUIDs,
-- and converts owner_id columns to TEXT.
-- Access control is enforced in the Next.js API layer via Clerk auth() + owner_id filtering.

DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  fk RECORD;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'purchase_requests',
      'suppliers',
      'quotation_documents',
      'extracted_quotes',
      'comparison_results',
      'risk_findings',
      'recommendations',
      'final_decisions'
    ])
  LOOP
    -- Drop existing RLS policies on table
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
    END LOOP;

    -- Drop foreign key constraints referencing auth.users on owner_id
    FOR fk IN
      SELECT tc.constraint_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND tc.table_name = tbl
        AND kcu.column_name = 'owner_id'
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', tbl, fk.constraint_name);
    END LOOP;

    -- Convert owner_id from UUID to TEXT
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN owner_id TYPE TEXT USING owner_id::text', tbl);
  END LOOP;
END $$;
