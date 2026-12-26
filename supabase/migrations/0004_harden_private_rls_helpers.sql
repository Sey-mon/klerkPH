-- ==============================================================================
-- KlerkPH — Migration 0004: Move SECURITY DEFINER RLS Helpers to Private Schema
-- & Eliminate Multiple Permissive Policies on ops_users
-- Resolves Supabase Advisors 0029 (Security) and 0006 (Performance).
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.current_ops_role()
RETURNS public.ops_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role FROM public.ops_users WHERE id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.is_ops_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.ops_users WHERE id = (SELECT auth.uid()));
$$;

REVOKE ALL ON FUNCTION private.current_ops_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_ops_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_ops_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_ops_member() TO authenticated, service_role;

-- Re-point policies to private.* helpers and split ops_users admin mutations cleanly
DROP POLICY IF EXISTS ops_users_read_self_or_admin ON public.ops_users;
DROP POLICY IF EXISTS ops_users_admin_manage ON public.ops_users;
CREATE POLICY ops_users_read_self_or_admin ON public.ops_users
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR private.current_ops_role() = 'admin');
CREATE POLICY ops_users_admin_insert ON public.ops_users
  FOR INSERT TO authenticated
  WITH CHECK (private.current_ops_role() = 'admin');
CREATE POLICY ops_users_admin_update ON public.ops_users
  FOR UPDATE TO authenticated
  USING (private.current_ops_role() = 'admin')
  WITH CHECK (private.current_ops_role() = 'admin');
CREATE POLICY ops_users_admin_delete ON public.ops_users
  FOR DELETE TO authenticated
  USING (private.current_ops_role() = 'admin');

DROP POLICY IF EXISTS orgs_ops_read ON public.organizations;
DROP POLICY IF EXISTS orgs_ops_write ON public.organizations;
DROP POLICY IF EXISTS orgs_ops_update ON public.organizations;
CREATE POLICY orgs_ops_read ON public.organizations
  FOR SELECT TO authenticated USING (private.is_ops_member());
CREATE POLICY orgs_ops_write ON public.organizations
  FOR INSERT TO authenticated
  WITH CHECK (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));
CREATE POLICY orgs_ops_update ON public.organizations
  FOR UPDATE TO authenticated
  USING (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

DROP POLICY IF EXISTS cases_ops_read ON public.onboarding_cases;
DROP POLICY IF EXISTS cases_ops_write ON public.onboarding_cases;
DROP POLICY IF EXISTS cases_ops_update ON public.onboarding_cases;
CREATE POLICY cases_ops_read ON public.onboarding_cases
  FOR SELECT TO authenticated USING (private.is_ops_member());
CREATE POLICY cases_ops_write ON public.onboarding_cases
  FOR INSERT TO authenticated
  WITH CHECK (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));
CREATE POLICY cases_ops_update ON public.onboarding_cases
  FOR UPDATE TO authenticated
  USING (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

DROP POLICY IF EXISTS consent_ops_read ON public.consent_records;
CREATE POLICY consent_ops_read ON public.consent_records
  FOR SELECT TO authenticated USING (private.is_ops_member());

DROP POLICY IF EXISTS docs_ops_read ON public.case_documents;
DROP POLICY IF EXISTS docs_ops_update ON public.case_documents;
CREATE POLICY docs_ops_read ON public.case_documents
  FOR SELECT TO authenticated USING (private.is_ops_member());
CREATE POLICY docs_ops_update ON public.case_documents
  FOR UPDATE TO authenticated
  USING (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (private.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

DROP POLICY IF EXISTS extractions_ops_read ON public.ai_extractions;
CREATE POLICY extractions_ops_read ON public.ai_extractions
  FOR SELECT TO authenticated USING (private.is_ops_member());

DROP POLICY IF EXISTS hitl_ops_read ON public.hitl_reviews;
DROP POLICY IF EXISTS hitl_ops_resolve ON public.hitl_reviews;
CREATE POLICY hitl_ops_read ON public.hitl_reviews
  FOR SELECT TO authenticated USING (private.is_ops_member());
CREATE POLICY hitl_ops_resolve ON public.hitl_reviews
  FOR UPDATE TO authenticated
  USING (
    private.current_ops_role() IN ('admin', 'compliance_officer')
    OR (private.current_ops_role() = 'account_manager' AND severity IN ('low', 'medium'))
  )
  WITH CHECK (
    private.current_ops_role() IN ('admin', 'compliance_officer')
    OR (private.current_ops_role() = 'account_manager' AND severity IN ('low', 'medium'))
  );

DROP POLICY IF EXISTS audit_ops_read ON public.audit_events;
CREATE POLICY audit_ops_read ON public.audit_events
  FOR SELECT TO authenticated USING (private.is_ops_member());

DROP POLICY IF EXISTS dlq_ops_read ON public.dead_letter_jobs;
DROP POLICY IF EXISTS dlq_admin_manage ON public.dead_letter_jobs;
CREATE POLICY dlq_ops_read ON public.dead_letter_jobs
  FOR SELECT TO authenticated USING (private.is_ops_member());
CREATE POLICY dlq_admin_manage ON public.dead_letter_jobs
  FOR UPDATE TO authenticated
  USING (private.current_ops_role() = 'admin')
  WITH CHECK (private.current_ops_role() = 'admin');

-- Remove API-exposed public wrappers now that private.* helpers are live
DROP FUNCTION IF EXISTS public.current_ops_role();
DROP FUNCTION IF EXISTS public.is_ops_member();
