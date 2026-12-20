-- ==============================================================================
-- গয়েশপুর জামিয়া হাসানিয়া মমতাজুল উলূম কওমী মাদরাসা ও এতিমখানা
-- Supabase PostgreSQL Schema, RLS Policies, Audit Triggers & Realtime Setup
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. Core Helper Trigger: Timestamps & Actor Attribution
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_record_audit_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, now());
    NEW.updated_at := COALESCE(NEW.updated_at, now());
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := COALESCE(NEW.created_by, auth.uid());
      NEW.updated_by := COALESCE(NEW.updated_by, auth.uid());
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
    NEW.created_by := OLD.created_by;
    NEW.updated_at := now();
    IF auth.uid() IS NOT NULL THEN
      NEW.updated_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. Table 9: User Profiles (Created early so RLS helpers can reference it)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT 'নতুন ব্যবহারকারী',
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('super_admin', 'admin', 'accountant', 'viewer')),
  is_approved BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  permissions JSONB NOT NULL DEFAULT '{
    "can_create_income": false,
    "can_edit_income": false,
    "can_delete_income": false,
    "can_create_expense": false,
    "can_edit_expense": false,
    "can_delete_expense": false,
    "can_manage_monthly": false,
    "can_manage_construction": false,
    "can_manage_categories": false,
    "can_view_reports": true,
    "can_export_backup": false,
    "can_restore_backup": false
  }'::jsonb,
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

DROP TRIGGER IF EXISTS trg_user_profiles_audit_fields ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_audit_fields
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

-- ------------------------------------------------------------------------------
-- 3. Table 10: Audit Logs (Immutable Financial & Administrative Change Trail)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id UUID,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data JSONB,
  new_data JSONB,
  actor_id UUID,
  actor_email TEXT,
  actor_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID,
  updated_by UUID
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_name ON public.audit_logs (table_name);

-- ------------------------------------------------------------------------------
-- 4. Table 8: App Settings
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT UNIQUE NOT NULL DEFAULT 'default',
  institution_name TEXT NOT NULL DEFAULT 'গয়েশপুর জামিয়া হাসানিয়া মমতাজুল উলূম কওমী মাদরাসা ও এতিমখানা',
  short_name TEXT NOT NULL DEFAULT 'জামিয়া হাসানিয়া মমতাজুল উলূম',
  logo_url TEXT NOT NULL DEFAULT '/madrasah-logo.png',
  address TEXT NOT NULL DEFAULT 'গয়েশপুর, চরগোয়ালী, দাউদকান্দি, কুমিল্লা',
  mobile TEXT NOT NULL DEFAULT '০১৭১২-৭০০১০৩',
  office TEXT NOT NULL DEFAULT '০১৭৭৪২৬২৯৬৫',
  notice TEXT NOT NULL DEFAULT 'মাদ্রাসার আয়-ব্যয়ের হিসাব নিয়মিত সংরক্ষণ করুন এবং প্রতি সপ্তাহে একবার ব্যাকআপ ফাইল নিরাপদে সংরক্ষণ করুন।',
  print_options JSONB NOT NULL DEFAULT '{"showBismillah": true, "showWatermark": true, "showWords": true, "signatureCount": 3}'::jsonb,
  allow_public_signup BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

DROP TRIGGER IF EXISTS trg_app_settings_audit_fields ON public.app_settings;
CREATE TRIGGER trg_app_settings_audit_fields
  BEFORE INSERT OR UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

INSERT INTO public.app_settings (setting_key)
VALUES ('default')
ON CONFLICT (setting_key) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 5. Tables 5, 6, 7: Income, Expense & Construction Categories
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

DROP TRIGGER IF EXISTS trg_income_categories_audit_fields ON public.income_categories;
CREATE TRIGGER trg_income_categories_audit_fields
  BEFORE INSERT OR UPDATE ON public.income_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

DROP TRIGGER IF EXISTS trg_expense_categories_audit_fields ON public.expense_categories;
CREATE TRIGGER trg_expense_categories_audit_fields
  BEFORE INSERT OR UPDATE ON public.expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

CREATE TABLE IF NOT EXISTS public.construction_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

DROP TRIGGER IF EXISTS trg_construction_categories_audit_fields ON public.construction_categories;
CREATE TRIGGER trg_construction_categories_audit_fields
  BEFORE INSERT OR UPDATE ON public.construction_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

INSERT INTO public.income_categories (name, sort_order) VALUES
  ('দান / সদকা', 1),
  ('যাকাত', 2),
  ('মাসিক ফি', 3),
  ('পরীক্ষার ফি', 4),
  ('ভর্তি ফি', 5),
  ('বোর্ডিং চার্জ/খোরাকী', 6),
  ('অন্যান্য', 7)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.expense_categories (name, sort_order) VALUES
  ('বেতন ও ভাতা', 1),
  ('বিদ্যুৎ ও পানি বিল', 2),
  ('খাদ্য ও বন্টন', 3),
  ('মেরামত ও রক্ষণাবেক্ষণ', 4),
  ('অন্যান্য', 5)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.construction_categories (name, sort_order) VALUES
  ('ইট/বালু/সিমেন্ট', 1),
  ('রড ও স্টিল', 2),
  ('ফাউন্ডেশন', 3),
  ('ছাদ ঢালাই', 4),
  ('মিস্ত্রি/শ্রমিক', 5),
  ('বিদ্যুৎ/প্লাম্বিং', 6),
  ('দরজা-জানালা', 7),
  ('রং/টাইলস', 8),
  ('স্যানিটারি', 9),
  ('পরিবহন', 10),
  ('অন্যান্য', 11)
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 6. Tables 1, 2, 3, 4: Financial Transaction Tables
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date DATE NOT NULL,
  book_no TEXT NOT NULL,
  receipt_range TEXT NOT NULL,
  category_name TEXT NOT NULL,
  donor TEXT NOT NULL DEFAULT '-',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  legacy_id TEXT,
  client_tx_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  CONSTRAINT uq_income_date_book_receipt UNIQUE (entry_date, book_no, receipt_range)
);

CREATE INDEX IF NOT EXISTS idx_income_entry_date ON public.income_records (entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_income_category ON public.income_records (category_name);

DROP TRIGGER IF EXISTS trg_income_records_audit_fields ON public.income_records;
CREATE TRIGGER trg_income_records_audit_fields
  BEFORE INSERT OR UPDATE ON public.income_records
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

CREATE TABLE IF NOT EXISTS public.expense_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date DATE NOT NULL,
  category_name TEXT NOT NULL,
  receiver TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '-',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  legacy_id TEXT,
  client_tx_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_expense_entry_date ON public.expense_records (entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_expense_category ON public.expense_records (category_name);

DROP TRIGGER IF EXISTS trg_expense_records_audit_fields ON public.expense_records;
CREATE TRIGGER trg_expense_records_audit_fields
  BEFORE INSERT OR UPDATE ON public.expense_records
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

CREATE TABLE IF NOT EXISTS public.monthly_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date DATE NOT NULL,
  month_year TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('income', 'expense')),
  category_name TEXT NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  legacy_id TEXT,
  client_tx_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_monthly_entry_date ON public.monthly_accounts (entry_date DESC);

DROP TRIGGER IF EXISTS trg_monthly_accounts_audit_fields ON public.monthly_accounts;
CREATE TRIGGER trg_monthly_accounts_audit_fields
  BEFORE INSERT OR UPDATE ON public.monthly_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

CREATE TABLE IF NOT EXISTS public.construction_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_seq BIGINT GENERATED ALWAYS AS IDENTITY,
  voucher_no TEXT GENERATED ALWAYS AS ('CV-' || lpad(voucher_seq::text, 4, '0')) STORED,
  entry_date DATE NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('income', 'expense')),
  category_name TEXT NOT NULL,
  person TEXT NOT NULL DEFAULT '-',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '-',
  legacy_id TEXT,
  client_tx_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_construction_entry_date ON public.construction_records (entry_date DESC);

DROP TRIGGER IF EXISTS trg_construction_records_audit_fields ON public.construction_records;
CREATE TRIGGER trg_construction_records_audit_fields
  BEFORE INSERT OR UPDATE ON public.construction_records
  FOR EACH ROW EXECUTE FUNCTION public.set_record_audit_fields();

-- ------------------------------------------------------------------------------
-- 7. Automatic Audit Log Trigger Function
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_email TEXT;
  v_actor_role TEXT;
  v_record_id UUID;
BEGIN
  IF v_actor_id IS NOT NULL THEN
    SELECT email, role INTO v_actor_email, v_actor_role
    FROM public.user_profiles
    WHERE id = v_actor_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
    INSERT INTO public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_email, actor_role, created_by, updated_by)
    VALUES (TG_TABLE_NAME, v_record_id, 'DELETE', to_jsonb(OLD), NULL, v_actor_id, v_actor_email, v_actor_role, v_actor_id, v_actor_id);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := NEW.id;
    INSERT INTO public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_email, actor_role, created_by, updated_by)
    VALUES (TG_TABLE_NAME, v_record_id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), v_actor_id, v_actor_email, v_actor_role, v_actor_id, v_actor_id);
    RETURN NEW;
  ELSE
    v_record_id := NEW.id;
    INSERT INTO public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_email, actor_role, created_by, updated_by)
    VALUES (TG_TABLE_NAME, v_record_id, 'INSERT', NULL, to_jsonb(NEW), v_actor_id, v_actor_email, v_actor_role, v_actor_id, v_actor_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_income_records ON public.income_records;
CREATE TRIGGER trg_audit_income_records
  AFTER INSERT OR UPDATE OR DELETE ON public.income_records
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_expense_records ON public.expense_records;
CREATE TRIGGER trg_audit_expense_records
  AFTER INSERT OR UPDATE OR DELETE ON public.expense_records
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_monthly_accounts ON public.monthly_accounts;
CREATE TRIGGER trg_audit_monthly_accounts
  AFTER INSERT OR UPDATE OR DELETE ON public.monthly_accounts
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_construction_records ON public.construction_records;
CREATE TRIGGER trg_audit_construction_records
  AFTER INSERT OR UPDATE OR DELETE ON public.construction_records
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_income_categories ON public.income_categories;
CREATE TRIGGER trg_audit_income_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.income_categories
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_expense_categories ON public.expense_categories;
CREATE TRIGGER trg_audit_expense_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_construction_categories ON public.construction_categories;
CREATE TRIGGER trg_audit_construction_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.construction_categories
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_app_settings ON public.app_settings;
CREATE TRIGGER trg_audit_app_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_user_profiles ON public.user_profiles;
CREATE TRIGGER trg_audit_user_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- ------------------------------------------------------------------------------
-- 8. Auth User Trigger (Auto-profile on auth.users creation; unapproved by default)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_super_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_super_count
  FROM public.user_profiles
  WHERE role = 'super_admin' AND is_approved = true;

  -- Only if there is ZERO super_admin in the entire system AND raw_user_meta_data was not set by public signup,
  -- keep newly signed-up users unapproved (viewer, is_approved=false) unless explicitly created via Admin API
  INSERT INTO public.user_profiles (
    id,
    email,
    full_name,
    role,
    is_approved,
    is_active,
    created_by,
    updated_by
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'user'), '@', 1)),
    CASE WHEN v_super_count = 0 AND NEW.email = 'jamiahasania2018@gmail.com' THEN 'super_admin' ELSE 'viewer' END,
    CASE WHEN v_super_count = 0 AND NEW.email = 'jamiahasania2018@gmail.com' THEN true ELSE false END,
    true,
    NEW.id,
    NEW.id
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- One-time safe bootstrap helper if initial Super Admin needs manual promotion via SQL Editor
CREATE OR REPLACE FUNCTION public.bootstrap_super_admin(target_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_uid UUID;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.user_profiles WHERE role = 'super_admin' AND is_approved = true;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'একজন Super Admin ইতিমধ্যে নিবন্ধিত আছেন।';
  END IF;

  SELECT id INTO v_uid FROM auth.users WHERE lower(email) = lower(trim(target_email)) LIMIT 1;
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'এই ইমেইলে কোনো Auth User পাওয়া যায়নি: %', target_email;
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name, role, is_approved, is_active, approved_at, approved_by)
  VALUES (v_uid, lower(trim(target_email)), 'প্রধান মুহতামিম / সুপার অ্যাডমিন', 'super_admin', true, true, now(), v_uid)
  ON CONFLICT (id) DO UPDATE
    SET role = 'super_admin',
        is_approved = true,
        is_active = true,
        approved_at = now(),
        approved_by = v_uid;

  RETURN 'Super Admin সফলভাবে সক্রিয় হয়েছে।';
END;
$$;

-- ------------------------------------------------------------------------------
-- 9. SECURITY DEFINER RLS Helper Functions (Recursion-Safe)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_approved_active()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND is_approved = true AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_profiles
  WHERE id = auth.uid() AND is_approved = true AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() IN ('super_admin', 'admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.has_permission(perm_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid()
      AND is_approved = true
      AND is_active = true
      AND (
        role = 'super_admin'
        OR (
          role IN ('admin', 'accountant')
          AND COALESCE((permissions->>perm_key)::boolean, false) = true
        )
        OR (
          role = 'viewer'
          AND perm_key = 'can_view_reports'
          AND COALESCE((permissions->>'can_view_reports')::boolean, true) = true
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.has_editor_perm(perm_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission(perm_key);
$$;

-- Hardened Anti-DevTools Profile Protection Trigger
CREATE OR REPLACE FUNCTION public.guard_user_profile_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_super_count INTEGER;
BEGIN
  -- When invoked via authenticated PostgREST/DevTools client (auth.uid() IS NOT NULL)
  IF auth.uid() IS NOT NULL THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'নিরাপত্তা নীতি: শুধুমাত্র Super Admin ব্যবহারকারীর ভূমিকা বা অনুমতি পরিবর্তন করতে পারবেন।';
    END IF;

    IF TG_OP = 'DELETE' THEN
      IF OLD.id = auth.uid() THEN
        RAISE EXCEPTION 'নিজের Super Admin অ্যাকাউন্ট মুছে ফেলা যাবে না।';
      END IF;
      IF OLD.role = 'super_admin' AND OLD.is_approved AND OLD.is_active THEN
        SELECT COUNT(*) INTO v_active_super_count
        FROM public.user_profiles
        WHERE role = 'super_admin' AND is_approved = true AND is_active = true AND id <> OLD.id;
        IF v_active_super_count = 0 THEN
          RAISE EXCEPTION 'সিস্টেমে অন্তত একজন সক্রিয় Super Admin থাকতে হবে।';
        END IF;
      END IF;
      RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF OLD.role = 'super_admin' AND (
        NEW.role <> 'super_admin' OR NEW.is_active = false OR NEW.is_approved = false
      ) THEN
        SELECT COUNT(*) INTO v_active_super_count
        FROM public.user_profiles
        WHERE role = 'super_admin' AND is_approved = true AND is_active = true AND id <> OLD.id;
        IF v_active_super_count = 0 THEN
          RAISE EXCEPTION 'সর্বশেষ সক্রিয় Super Admin-এর ক্ষমতা কমানো বা নিষ্ক্রিয় করা যাবে না।';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_profile_security ON public.user_profiles;
CREATE TRIGGER trg_guard_user_profile_security
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_profile_security();

-- Atomic Category Rename RPC (Cascades across historical entries securely)
CREATE OR REPLACE FUNCTION public.rename_category_cascade(
  p_kind TEXT,
  p_old_name TEXT,
  p_new_name TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission('can_manage_categories') THEN
    RAISE EXCEPTION 'খাত পরিবর্তনের অনুমতি নেই।';
  END IF;

  IF trim(p_new_name) = '' OR p_old_name = p_new_name THEN
    RETURN;
  END IF;

  IF p_kind = 'income' THEN
    UPDATE public.income_categories SET name = trim(p_new_name), updated_by = auth.uid() WHERE name = p_old_name;
    UPDATE public.income_records SET category_name = trim(p_new_name), updated_by = auth.uid() WHERE category_name = p_old_name;
    UPDATE public.monthly_accounts SET category_name = trim(p_new_name), updated_by = auth.uid() WHERE record_type = 'income' AND category_name = p_old_name;
  ELSIF p_kind = 'expense' THEN
    UPDATE public.expense_categories SET name = trim(p_new_name), updated_by = auth.uid() WHERE name = p_old_name;
    UPDATE public.expense_records SET category_name = trim(p_new_name), updated_by = auth.uid() WHERE category_name = p_old_name;
    UPDATE public.monthly_accounts SET category_name = trim(p_new_name), updated_by = auth.uid() WHERE record_type = 'expense' AND category_name = p_old_name;
  ELSIF p_kind = 'construction' THEN
    UPDATE public.construction_categories SET name = trim(p_new_name), updated_by = auth.uid() WHERE name = p_old_name;
    UPDATE public.construction_records SET category_name = trim(p_new_name), updated_by = auth.uid() WHERE category_name = p_old_name;
  ELSE
    RAISE EXCEPTION 'অবৈধ খাতের ধরন: %', p_kind;
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 10. Enable Row Level Security (RLS) on ALL 10 Tables
-- ------------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.construction_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.construction_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Table 9: user_profiles Policies
DROP POLICY IF EXISTS "Users can view own profile or super admin views all" ON public.user_profiles;
CREATE POLICY "Users can view own profile or super admin views all"
  ON public.user_profiles FOR SELECT
  USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Only Super Admin inserts profiles" ON public.user_profiles;
CREATE POLICY "Only Super Admin inserts profiles"
  ON public.user_profiles FOR INSERT
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Only Super Admin updates profiles" ON public.user_profiles;
CREATE POLICY "Only Super Admin updates profiles"
  ON public.user_profiles FOR UPDATE
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Only Super Admin deletes profiles" ON public.user_profiles;
CREATE POLICY "Only Super Admin deletes profiles"
  ON public.user_profiles FOR DELETE
  USING (public.is_super_admin() AND id <> auth.uid());

-- Table 8: app_settings Policies
DROP POLICY IF EXISTS "Approved users can view app settings" ON public.app_settings;
CREATE POLICY "Approved users can view app settings"
  ON public.app_settings FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Only Super Admin manages app settings" ON public.app_settings;
CREATE POLICY "Only Super Admin manages app settings"
  ON public.app_settings FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Tables 5, 6, 7: Category Policies
DROP POLICY IF EXISTS "Approved users view income categories" ON public.income_categories;
CREATE POLICY "Approved users view income categories"
  ON public.income_categories FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users manage income categories" ON public.income_categories;
CREATE POLICY "Permitted users manage income categories"
  ON public.income_categories FOR ALL
  USING (public.has_permission('can_manage_categories'))
  WITH CHECK (public.has_permission('can_manage_categories'));

DROP POLICY IF EXISTS "Approved users view expense categories" ON public.expense_categories;
CREATE POLICY "Approved users view expense categories"
  ON public.expense_categories FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users manage expense categories" ON public.expense_categories;
CREATE POLICY "Permitted users manage expense categories"
  ON public.expense_categories FOR ALL
  USING (public.has_permission('can_manage_categories'))
  WITH CHECK (public.has_permission('can_manage_categories'));

DROP POLICY IF EXISTS "Approved users view construction categories" ON public.construction_categories;
CREATE POLICY "Approved users view construction categories"
  ON public.construction_categories FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users manage construction categories" ON public.construction_categories;
CREATE POLICY "Permitted users manage construction categories"
  ON public.construction_categories FOR ALL
  USING (public.has_permission('can_manage_categories'))
  WITH CHECK (public.has_permission('can_manage_categories'));

-- Table 1: income_records Policies
DROP POLICY IF EXISTS "Approved users view income records" ON public.income_records;
CREATE POLICY "Approved users view income records"
  ON public.income_records FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users insert income records" ON public.income_records;
CREATE POLICY "Permitted users insert income records"
  ON public.income_records FOR INSERT
  WITH CHECK (public.has_permission('can_create_income'));

DROP POLICY IF EXISTS "Permitted users update income records" ON public.income_records;
CREATE POLICY "Permitted users update income records"
  ON public.income_records FOR UPDATE
  USING (public.has_permission('can_edit_income'))
  WITH CHECK (public.has_permission('can_edit_income'));

DROP POLICY IF EXISTS "Permitted users delete income records" ON public.income_records;
CREATE POLICY "Permitted users delete income records"
  ON public.income_records FOR DELETE
  USING (public.has_permission('can_delete_income'));

-- Table 2: expense_records Policies
DROP POLICY IF EXISTS "Approved users view expense records" ON public.expense_records;
CREATE POLICY "Approved users view expense records"
  ON public.expense_records FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users insert expense records" ON public.expense_records;
CREATE POLICY "Permitted users insert expense records"
  ON public.expense_records FOR INSERT
  WITH CHECK (public.has_permission('can_create_expense'));

DROP POLICY IF EXISTS "Permitted users update expense records" ON public.expense_records;
CREATE POLICY "Permitted users update expense records"
  ON public.expense_records FOR UPDATE
  USING (public.has_permission('can_edit_expense'))
  WITH CHECK (public.has_permission('can_edit_expense'));

DROP POLICY IF EXISTS "Permitted users delete expense records" ON public.expense_records;
CREATE POLICY "Permitted users delete expense records"
  ON public.expense_records FOR DELETE
  USING (public.has_permission('can_delete_expense'));

-- Table 3: monthly_accounts Policies
DROP POLICY IF EXISTS "Approved users view monthly accounts" ON public.monthly_accounts;
CREATE POLICY "Approved users view monthly accounts"
  ON public.monthly_accounts FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users manage monthly accounts" ON public.monthly_accounts;
CREATE POLICY "Permitted users manage monthly accounts"
  ON public.monthly_accounts FOR ALL
  USING (public.has_permission('can_manage_monthly'))
  WITH CHECK (public.has_permission('can_manage_monthly'));

-- Table 4: construction_records Policies
DROP POLICY IF EXISTS "Approved users view construction records" ON public.construction_records;
CREATE POLICY "Approved users view construction records"
  ON public.construction_records FOR SELECT
  USING (public.is_approved_active());

DROP POLICY IF EXISTS "Permitted users manage construction records" ON public.construction_records;
CREATE POLICY "Permitted users manage construction records"
  ON public.construction_records FOR ALL
  USING (public.has_permission('can_manage_construction'))
  WITH CHECK (public.has_permission('can_manage_construction'));

-- Table 10: audit_logs Policies (Read-only strictly for Super Admin; Immutable)
DROP POLICY IF EXISTS "Super Admin and Admin view audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Only Super Admin views audit logs" ON public.audit_logs;
CREATE POLICY "Only Super Admin views audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 11. Enable Supabase Realtime Publication on All Tables
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'income_records',
    'expense_records',
    'monthly_accounts',
    'construction_records',
    'income_categories',
    'expense_categories',
    'construction_categories',
    'app_settings',
    'user_profiles',
    'audit_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;
