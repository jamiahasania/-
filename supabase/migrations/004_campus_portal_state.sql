-- ==============================================================================
-- গয়েশপুর জামিয়া হাসানিয়া মমতাজুল উলূম কওমী মাদরাসা ও এতিমখানা
-- Migration 004: Full Campus Management State Persistence (Students, Staff,
-- Routine, Syllabus, Lesson Plans, Attendance, SMS Logs, Gallery & Notices)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.campus_portal_state (
  id TEXT PRIMARY KEY DEFAULT 'main',
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Also keep a separate table for public online admission submissions so parents
-- can submit without accessing any private student/financial records.
CREATE TABLE IF NOT EXISTS public.online_admission_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_no TEXT UNIQUE NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'অপেক্ষমান' CHECK (status IN ('অপেক্ষমান', 'অনুমোদিত', 'বাতিল')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.campus_portal_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.online_admission_submissions ENABLE ROW LEVEL SECURITY;

-- Only approved active staff can read full private campus records
DROP POLICY IF EXISTS "campus_portal_read_approved_staff" ON public.campus_portal_state;
CREATE POLICY "campus_portal_read_approved_staff"
  ON public.campus_portal_state
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
        AND up.is_approved = true
        AND up.is_active = true
    )
  );

-- Only super_admin and admin can modify full campus records
DROP POLICY IF EXISTS "campus_portal_write_admins" ON public.campus_portal_state;
CREATE POLICY "campus_portal_write_admins"
  ON public.campus_portal_state
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
        AND up.is_approved = true
        AND up.is_active = true
        AND up.role IN ('super_admin', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
        AND up.is_approved = true
        AND up.is_active = true
        AND up.role IN ('super_admin', 'admin')
    )
  );

-- Public visitors may submit admission applications (INSERT only; no SELECT of others' applications)
DROP POLICY IF EXISTS "online_admissions_public_insert" ON public.online_admission_submissions;
CREATE POLICY "online_admissions_public_insert"
  ON public.online_admission_submissions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'অপেক্ষমান');

DROP POLICY IF EXISTS "online_admissions_admin_manage" ON public.online_admission_submissions;
CREATE POLICY "online_admissions_admin_manage"
  ON public.online_admission_submissions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
        AND up.is_approved = true
        AND up.is_active = true
        AND up.role IN ('super_admin', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth.uid()
        AND up.is_approved = true
        AND up.is_active = true
        AND up.role IN ('super_admin', 'admin')
    )
  );
