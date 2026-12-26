-- ==============================================================================
-- KlerkPH — Migration 0002: FSM State Guards, Immutability Triggers & Realtime
-- ==============================================================================

-- --- 1. Automatic updated_at Timestamp Trigger ---
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ops_users_updated_at
  BEFORE UPDATE ON ops_users FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER trg_onboarding_cases_updated_at
  BEFORE UPDATE ON onboarding_cases FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER trg_case_documents_updated_at
  BEFORE UPDATE ON case_documents FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- --- 2. Database-Enforced Onboarding Case Finite State Machine (ADR-005) ---
CREATE OR REPLACE FUNCTION enforce_case_state_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  allowed BOOLEAN := FALSE;
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  allowed := CASE OLD.status
    WHEN 'DRAFT'              THEN NEW.status IN ('INVITED', 'REJECTED')
    WHEN 'INVITED'            THEN NEW.status IN ('INTAKE_IN_PROGRESS', 'REJECTED')
    WHEN 'INTAKE_IN_PROGRESS' THEN NEW.status IN ('VALIDATING', 'ACTION_REQUIRED', 'HITL_REVIEW')
    WHEN 'VALIDATING'         THEN NEW.status IN ('ACTION_REQUIRED', 'HITL_REVIEW', 'APPROVED')
    WHEN 'ACTION_REQUIRED'    THEN NEW.status IN ('VALIDATING', 'HITL_REVIEW', 'REJECTED')
    WHEN 'HITL_REVIEW'        THEN NEW.status IN ('ACTION_REQUIRED', 'APPROVED', 'REJECTED')
    WHEN 'APPROVED'           THEN NEW.status IN ('ACTIVE_CLIENT', 'HITL_REVIEW')
    WHEN 'ACTIVE_CLIENT'      THEN NEW.status IN ('ARCHIVED')
    WHEN 'ARCHIVED'           THEN FALSE
    WHEN 'REJECTED'           THEN FALSE
    ELSE FALSE
  END;

  IF NOT allowed THEN
    RAISE EXCEPTION 'Illegal KlerkPH case FSM transition: % -> % (case_id=%)',
      OLD.status, NEW.status, OLD.id
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.version := OLD.version + 1;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_onboarding_cases_fsm
  BEFORE UPDATE OF status ON onboarding_cases
  FOR EACH ROW
  EXECUTE FUNCTION enforce_case_state_transition();

-- --- 3. Immutable Append-Only Audit Ledger (RA 10173 / RA 8792) ---
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is strictly append-only; UPDATE and DELETE are forbidden under KlerkPH compliance policy.'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_mutation();

-- --- 4. NPC Circular No. 2023-04 Consent Proof Preservation ---
-- Consent history may NEVER be deleted or altered retroactively; withdrawal
-- stamps `withdrawn_at` while keeping original grant evidence intact.
CREATE OR REPLACE FUNCTION protect_consent_evidence()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'consent_records cannot be deleted; record withdrawal instead (NPC Circular 2023-04).'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.granted IS DISTINCT FROM OLD.granted
       OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
       OR NEW.recorded_at IS DISTINCT FROM OLD.recorded_at
       OR NEW.ip_hash IS DISTINCT FROM OLD.ip_hash THEN
      RAISE EXCEPTION 'Historical consent attributes are immutable; only withdrawn_at may be stamped.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_consent_records_protect
  BEFORE UPDATE OR DELETE ON consent_records
  FOR EACH ROW
  EXECUTE FUNCTION protect_consent_evidence();

-- --- 5. Helper: Check Active AI Processing Consent (RA 10173 Gate) ---
CREATE OR REPLACE FUNCTION has_active_ai_consent(p_case_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  latest_rec RECORD;
BEGIN
  SELECT granted, withdrawn_at
  INTO latest_rec
  FROM public.consent_records
  WHERE case_id = p_case_id
    AND consent_type = 'ai_multimodal_processing'
  ORDER BY recorded_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  RETURN latest_rec.granted IS TRUE AND latest_rec.withdrawn_at IS NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.has_active_ai_consent(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_active_ai_consent(UUID) TO service_role;

-- --- 6. Automatic Case Completeness Recalculation ---
CREATE OR REPLACE FUNCTION recalculate_case_completeness(p_case_id UUID)
RETURNS SMALLINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  req_types public.doc_type[];
  total_req INT;
  approved_req INT;
  score SMALLINT;
BEGIN
  SELECT required_doc_types INTO req_types
  FROM public.onboarding_cases
  WHERE id = p_case_id;

  IF req_types IS NULL OR array_length(req_types, 1) IS NULL THEN
    score := 100;
  ELSE
    total_req := array_length(req_types, 1);
    SELECT COUNT(DISTINCT doc_type) INTO approved_req
    FROM public.case_documents
    WHERE case_id = p_case_id
      AND doc_type = ANY(req_types)
      AND status = 'APPROVED';

    score := LEAST(100, ROUND((approved_req::NUMERIC / total_req::NUMERIC) * 100))::SMALLINT;
  END IF;

  UPDATE public.onboarding_cases
  SET completeness_score = score
  WHERE id = p_case_id;

  RETURN score;
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_case_completeness(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_case_completeness(UUID) TO service_role;

CREATE OR REPLACE FUNCTION trg_recalc_case_completeness_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.recalculate_case_completeness(NEW.case_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_case_documents_completeness
  AFTER INSERT OR UPDATE OF status ON case_documents
  FOR EACH ROW
  EXECUTE FUNCTION trg_recalc_case_completeness_fn();

-- --- 7. Enable Supabase Realtime Publications ---
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE onboarding_cases;
    ALTER PUBLICATION supabase_realtime ADD TABLE case_documents;
    ALTER PUBLICATION supabase_realtime ADD TABLE hitl_reviews;
    ALTER PUBLICATION supabase_realtime ADD TABLE consent_records;
    ALTER PUBLICATION supabase_realtime ADD TABLE dead_letter_jobs;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
