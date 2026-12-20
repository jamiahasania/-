-- ==============================================================================
-- গয়েশপুর জামিয়া হাসানিয়া মমতাজুল উলূম কওমী মাদরাসা ও এতিমখানা
-- Migration 002: Super Admin Control Panel, 4-Role Strict RBAC & Anti-DevTools RLS
-- ==============================================================================

-- 1. Add custom institution logo URL support
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '/madrasah-logo.png';

-- 2. Migrate legacy 'editor' role to 'accountant' & enforce exact 4-role check constraint
UPDATE public.user_profiles
SET role = 'accountant'
WHERE role = 'editor';

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS user_profiles_role_check;

ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_role_check
  CHECK (role IN ('super_admin', 'admin', 'accountant', 'viewer'));

ALTER TABLE public.user_profiles
  ALTER COLUMN permissions SET DEFAULT '{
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
  }'::jsonb;

-- Backfill new permission keys safely on existing profiles
UPDATE public.user_profiles
SET permissions = jsonb_build_object(
  'can_create_income', COALESCE((permissions->>'can_create_income')::boolean, role IN ('super_admin', 'admin', 'accountant')),
  'can_edit_income', COALESCE((permissions->>'can_edit_income')::boolean, role IN ('super_admin', 'admin')),
  'can_delete_income', COALESCE((permissions->>'can_delete_income')::boolean, role IN ('super_admin', 'admin')),
  'can_create_expense', COALESCE((permissions->>'can_create_expense')::boolean, role IN ('super_admin', 'admin', 'accountant')),
  'can_edit_expense', COALESCE((permissions->>'can_edit_expense')::boolean, role IN ('super_admin', 'admin')),
  'can_delete_expense', COALESCE((permissions->>'can_delete_expense')::boolean, role IN ('super_admin', 'admin')),
  'can_manage_monthly', COALESCE((permissions->>'can_manage_monthly')::boolean, role IN ('super_admin', 'admin')),
  'can_manage_construction', COALESCE((permissions->>'can_manage_construction')::boolean, role IN ('super_admin', 'admin')),
  'can_manage_categories', COALESCE((permissions->>'can_manage_categories')::boolean, role IN ('super_admin', 'admin')),
  'can_view_reports', COALESCE((permissions->>'can_view_reports')::boolean, true),
  'can_export_backup', COALESCE((permissions->>'can_export_backup')::boolean, role IN ('super_admin', 'admin')),
  'can_restore_backup', COALESCE((permissions->>'can_restore_backup')::boolean, role = 'super_admin')
);

-- 3. Strict Permission Evaluation: ONLY super_admin bypasses; admin & accountant strictly follow JSONB permissions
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

-- 4. Anti-DevTools Profile Protection Trigger (protects last active Super Admin & blocks privilege escalation)
CREATE OR REPLACE FUNCTION public.guard_user_profile_security()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_super_count INTEGER;
BEGIN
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

-- 5. Restrict user_profiles & audit_logs full read access strictly to Super Admin
DROP POLICY IF EXISTS "Users can view own profile or super admin views all" ON public.user_profiles;
CREATE POLICY "Users can view own profile or super admin views all"
  ON public.user_profiles FOR SELECT
  USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Super Admin and Admin view audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Only Super Admin views audit logs" ON public.audit_logs;
CREATE POLICY "Only Super Admin views audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_super_admin());

-- 6. Ensure atomic category rename RPC checks has_permission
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
