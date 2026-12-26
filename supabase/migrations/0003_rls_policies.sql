-- ==============================================================================
-- KlerkPH — Migration 0003: Strict Default-Deny Row-Level Security (RBAC)
-- ==============================================================================
-- Note: Server-side routes in Next.js (token-verified Client Portal) and n8n
-- use Supabase `service_role` strictly scoped by validated token/case_id.
-- Browser clients authenticate via Supabase Auth and are governed by these
-- role-based policies.

ALTER TABLE ops_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hitl_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE dead_letter_jobs ENABLE ROW LEVEL SECURITY;

-- Helper: Look up the authenticated Ops user's role safely
CREATE OR REPLACE FUNCTION current_ops_role()
RETURNS ops_role AS $$
  SELECT role FROM ops_users WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_ops_member()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM ops_users WHERE id = auth.uid());
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- --- ops_users ---
CREATE POLICY ops_users_read_self_or_admin ON ops_users
  FOR SELECT USING (id = auth.uid() OR current_ops_role() = 'admin');

CREATE POLICY ops_users_admin_manage ON ops_users
  FOR ALL USING (current_ops_role() = 'admin')
  WITH CHECK (current_ops_role() = 'admin');

-- --- organizations ---
CREATE POLICY orgs_ops_read ON organizations
  FOR SELECT USING (is_ops_member());

CREATE POLICY orgs_ops_write ON organizations
  FOR INSERT WITH CHECK (current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

CREATE POLICY orgs_ops_update ON organizations
  FOR UPDATE USING (current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- onboarding_cases ---
CREATE POLICY cases_ops_read ON onboarding_cases
  FOR SELECT USING (is_ops_member());

CREATE POLICY cases_ops_write ON onboarding_cases
  FOR INSERT WITH CHECK (current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

CREATE POLICY cases_ops_update ON onboarding_cases
  FOR UPDATE USING (current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- consent_records (RA 10173 evidentiary log — read-only for Ops browsers) ---
CREATE POLICY consent_ops_read ON consent_records
  FOR SELECT USING (is_ops_member());

-- --- case_documents ---
CREATE POLICY docs_ops_read ON case_documents
  FOR SELECT USING (is_ops_member());

CREATE POLICY docs_ops_update ON case_documents
  FOR UPDATE USING (current_ops_role() IN ('admin', 'account_manager', 'compliance_officer'));

-- --- ai_extractions ---
CREATE POLICY extractions_ops_read ON ai_extractions
  FOR SELECT USING (is_ops_member());

-- --- hitl_reviews ---
CREATE POLICY hitl_ops_read ON hitl_reviews
  FOR SELECT USING (is_ops_member());

CREATE POLICY hitl_ops_resolve ON hitl_reviews
  FOR UPDATE USING (
    current_ops_role() IN ('admin', 'compliance_officer')
    OR (current_ops_role() = 'account_manager' AND severity IN ('low', 'medium'))
  );

-- --- audit_events (append-only, readable by all Ops roles) ---
CREATE POLICY audit_ops_read ON audit_events
  FOR SELECT USING (is_ops_member());

-- --- dead_letter_jobs (read by Ops, replay/dismiss restricted to Admin) ---
CREATE POLICY dlq_ops_read ON dead_letter_jobs
  FOR SELECT USING (is_ops_member());

CREATE POLICY dlq_admin_manage ON dead_letter_jobs
  FOR UPDATE USING (current_ops_role() = 'admin');
