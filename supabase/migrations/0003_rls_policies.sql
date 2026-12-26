-- ==============================================================================
-- KlerkPH — Migration 0003: Strict Default-Deny Row-Level Security (RBAC)
-- Hardened per Supabase Security Checklist:
--   * Explicit `TO authenticated` targeting (never deprecated `auth.role()`)
--   * Both `USING` and `WITH CHECK` on every UPDATE policy
--   * Explicit `SET search_path = public, pg_temp` & execute grants on helpers
-- ==============================================================================

ALTER TABLE ops_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hitl_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE dead_letter_jobs ENABLE ROW LEVEL SECURITY;

-- Helpers: Safe RBAC role lookup anchored to auth.uid()
CREATE OR REPLACE FUNCTION public.current_ops_role()
RETURNS public.ops_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role FROM public.ops_users WHERE id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.is_ops_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.ops_users WHERE id = (SELECT auth.uid()));
$$;

REVOKE ALL ON FUNCTION public.current_ops_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_ops_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_ops_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_ops_member() TO authenticated, service_role;

-- --- ops_users ---
CREATE POLICY ops_users_read_self_or_admin ON ops_users
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR public.current_ops_role() = 'admin');

CREATE POLICY ops_users_admin_manage ON ops_users
  FOR ALL TO authenticated
  USING (public.current_ops_role() = 'admin')
  WITH CHECK (public.current_ops_role() = 'admin');

-- --- organizations ---
CREATE POLICY orgs_ops_read ON organizations
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

CREATE POLICY orgs_ops_write ON organizations
  FOR INSERT TO authenticated
  WITH CHECK (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

CREATE POLICY orgs_ops_update ON organizations
  FOR UPDATE TO authenticated
  USING (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- onboarding_cases ---
CREATE POLICY cases_ops_read ON onboarding_cases
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

CREATE POLICY cases_ops_write ON onboarding_cases
  FOR INSERT TO authenticated
  WITH CHECK (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

CREATE POLICY cases_ops_update ON onboarding_cases
  FOR UPDATE TO authenticated
  USING (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- consent_records (RA 10173 evidentiary log — read-only for Ops browsers) ---
CREATE POLICY consent_ops_read ON consent_records
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

-- --- case_documents ---
CREATE POLICY docs_ops_read ON case_documents
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

CREATE POLICY docs_ops_update ON case_documents
  FOR UPDATE TO authenticated
  USING (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'))
  WITH CHECK (public.current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- ai_extractions ---
CREATE POLICY extractions_ops_read ON ai_extractions
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

-- --- hitl_reviews ---
CREATE POLICY hitl_ops_read ON hitl_reviews
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

CREATE POLICY hitl_ops_resolve ON hitl_reviews
  FOR UPDATE TO authenticated
  USING (
    public.current_ops_role() IN ('admin', 'compliance_officer')
    OR (public.current_ops_role() = 'account_manager' AND severity IN ('low', 'medium'))
  )
  WITH CHECK (
    public.current_ops_role() IN ('admin', 'compliance_officer')
    OR (public.current_ops_role() = 'account_manager' AND severity IN ('low', 'medium'))
  );

-- --- audit_events (append-only, readable by all Ops roles) ---
CREATE POLICY audit_ops_read ON audit_events
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

-- --- dead_letter_jobs (read by Ops, replay/dismiss restricted to Admin) ---
CREATE POLICY dlq_ops_read ON dead_letter_jobs
  FOR SELECT TO authenticated
  USING (public.is_ops_member());

CREATE POLICY dlq_admin_manage ON dead_letter_jobs
  FOR UPDATE TO authenticated
  USING (public.current_ops_role() = 'admin')
  WITH CHECK (public.current_ops_role() = 'admin');
