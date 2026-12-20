-- ==============================================================================
-- Incremental Migration 003: Legacy ID Preservation Columns for JSON Migration
-- Safe & Idempotent for existing Supabase deployments
-- ==============================================================================

ALTER TABLE public.income_records
  ADD COLUMN IF NOT EXISTS legacy_id TEXT;

ALTER TABLE public.expense_records
  ADD COLUMN IF NOT EXISTS legacy_id TEXT;

ALTER TABLE public.monthly_accounts
  ADD COLUMN IF NOT EXISTS legacy_id TEXT;

ALTER TABLE public.construction_records
  ADD COLUMN IF NOT EXISTS legacy_id TEXT;

CREATE INDEX IF NOT EXISTS idx_income_legacy_id ON public.income_records (legacy_id) WHERE legacy_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_expense_legacy_id ON public.expense_records (legacy_id) WHERE legacy_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_monthly_legacy_id ON public.monthly_accounts (legacy_id) WHERE legacy_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_construction_legacy_id ON public.construction_records (legacy_id) WHERE legacy_id IS NOT NULL;
