-- ==============================================================================
-- KlerkPH — Migration 0001: Core Authoritative Schema (Philippine Compliance)
-- Target: Supabase Cloud (PostgreSQL 15/16)
-- Timezone / Currency defaults: Asia/Manila (UTC+08:00), PHP (centavos)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- --- Domain Enums (1:1 synced with @klerkph/contracts/enums.ts) ---
CREATE TYPE case_status AS ENUM (
  'DRAFT',
  'INVITED',
  'INTAKE_IN_PROGRESS',
  'VALIDATING',
  'ACTION_REQUIRED',
  'HITL_REVIEW',
  'APPROVED',
  'ACTIVE_CLIENT',
  'ARCHIVED',
  'REJECTED'
);

CREATE TYPE doc_type AS ENUM (
  'MSA_SOW',
  'NDA_DPA',
  'BIR_2303_COR',
  'SEC_DTI_KYB',
  'BRAND_GUIDE',
  'BRAND_ASSETS_ZIP',
  'KICKOFF_MEDIA'
);

CREATE TYPE doc_status AS ENUM (
  'PENDING_UPLOAD',
  'UPLOADED',
  'PROCESSING',
  'EXTRACTED',
  'FLAGGED',
  'APPROVED',
  'REJECTED',
  'MANUAL_REVIEW_OPT_OUT'
);

CREATE TYPE source_channel AS ENUM ('portal', 'gmail');

CREATE TYPE ph_entity_type AS ENUM (
  'domestic_corporation',
  'opc',
  'partnership',
  'sole_proprietorship',
  'foreign_branch'
);

CREATE TYPE ph_vat_status AS ENUM (
  'vat',
  'non_vat_percentage',
  'zero_rated',
  'exempt'
);

CREATE TYPE ops_role AS ENUM (
  'admin',
  'account_manager',
  'compliance_officer',
  'viewer'
);

CREATE TYPE consent_type AS ENUM (
  'onboarding_contractual',
  'ai_multimodal_processing',
  'privacy_notice_ack'
);

CREATE TYPE hitl_status AS ENUM (
  'OPEN',
  'APPROVED',
  'REVISION_REQUESTED',
  'OVERRIDDEN'
);

CREATE TYPE dlq_status AS ENUM (
  'OPEN',
  'REPLAYING',
  'RESOLVED',
  'DISMISSED'
);

CREATE TYPE flag_severity AS ENUM ('low', 'medium', 'high', 'critical');

CREATE TYPE audit_actor_type AS ENUM ('system', 'client', 'ops_user', 'ai');

-- ==============================================================================
-- 1. ops_users (Internal RBAC linked to Supabase Auth)
-- ==============================================================================
CREATE TABLE ops_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role ops_role NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 2. organizations (Client Legal Entities — PH BIR/SEC/DTI Grounded)
-- ==============================================================================
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_code TEXT NOT NULL UNIQUE, -- e.g., PH-1001
  legal_name TEXT NOT NULL,
  trade_name TEXT,
  slug TEXT NOT NULL UNIQUE,
  entity_type ph_entity_type NOT NULL DEFAULT 'domestic_corporation',
  vat_status ph_vat_status NOT NULL DEFAULT 'vat',
  tin_masked TEXT, -- Strictly masked (e.g., ***-***-789-00000); never raw TIN
  rdo_code TEXT,
  primary_domain TEXT NOT NULL UNIQUE,
  is_export_client BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_domain ON organizations (LOWER(primary_domain));

-- ==============================================================================
-- 3. onboarding_cases (FSM-Governed Onboarding Lifecycle)
-- ==============================================================================
CREATE TABLE onboarding_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  assigned_am_id UUID REFERENCES ops_users(id) ON DELETE SET NULL,
  status case_status NOT NULL DEFAULT 'DRAFT',
  intake_token_hash TEXT NOT NULL UNIQUE, -- SHA-256 hex only; never plaintext token
  token_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  primary_contact_name TEXT NOT NULL,
  primary_contact_email TEXT NOT NULL,
  authorized_signatory_name TEXT,
  authorized_signatory_title TEXT,
  expected_budget_centavos BIGINT NOT NULL CHECK (expected_budget_centavos > 0),
  currency CHAR(3) NOT NULL DEFAULT 'PHP' CHECK (currency IN ('PHP', 'USD')),
  vat_inclusive_expected BOOLEAN NOT NULL DEFAULT FALSE,
  target_start_date DATE,
  required_doc_types doc_type[] NOT NULL DEFAULT ARRAY[
    'MSA_SOW'::doc_type,
    'NDA_DPA'::doc_type,
    'BIR_2303_COR'::doc_type,
    'SEC_DTI_KYB'::doc_type
  ],
  completeness_score SMALLINT NOT NULL DEFAULT 0 CHECK (completeness_score BETWEEN 0 AND 100),
  drive_root_folder_id TEXT,
  drive_folders JSONB NOT NULL DEFAULT '{}'::jsonb,
  kickoff_doc_url TEXT,
  intake_submitted_at TIMESTAMPTZ,
  -- RA 10173 retention schedule (10-year tax/commercial default, adjustable per DPA policy)
  retention_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 years'),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_onboarding_cases_org ON onboarding_cases (organization_id);
CREATE INDEX idx_onboarding_cases_status ON onboarding_cases (status);
CREATE INDEX idx_onboarding_cases_am ON onboarding_cases (assigned_am_id);

-- ==============================================================================
-- 4. consent_records (RA 10173 & NPC Circular No. 2023-04 Evidentiary Proof)
-- ==============================================================================
CREATE TABLE consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES onboarding_cases(id) ON DELETE CASCADE,
  consent_type consent_type NOT NULL,
  policy_version TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  subject_name TEXT NOT NULL,
  subject_email TEXT NOT NULL,
  ip_hash TEXT NOT NULL, -- HMAC-SHA256 hashed IP (privacy-by-design)
  user_agent TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at TIMESTAMPTZ
);

CREATE INDEX idx_consent_records_case_type ON consent_records (case_id, consent_type, recorded_at DESC);

-- ==============================================================================
-- 5. case_documents (Idempotent + RA 8792 SHA-256 Deduplicated Artifacts)
-- ==============================================================================
CREATE TABLE case_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES onboarding_cases(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  doc_type doc_type NOT NULL,
  source_channel source_channel NOT NULL DEFAULT 'portal',
  original_filename TEXT NOT NULL,
  standardized_filename TEXT,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  sha256_hash TEXT, -- RA 8792 electronic document integrity digest
  drive_file_id TEXT UNIQUE,
  drive_web_view_link TEXT,
  is_confidential_spi BOOLEAN NOT NULL DEFAULT FALSE,
  status doc_status NOT NULL DEFAULT 'PENDING_UPLOAD',
  version_number INT NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  retention_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 years'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_case_documents_case_status ON case_documents (case_id, status);
-- Guarantees identical files uploaded twice to the same case never trigger duplicate AI runs
CREATE UNIQUE INDEX idx_case_documents_dedup_sha256
  ON case_documents (case_id, sha256_hash)
  WHERE sha256_hash IS NOT NULL AND status <> 'REJECTED';

-- ==============================================================================
-- 6. ai_extractions (Validated, PH SPI-Masked Gemini Intelligence Outputs)
-- ==============================================================================
CREATE TABLE ai_extractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES case_documents(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES onboarding_cases(id) ON DELETE CASCADE,
  model_used TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0-ph',
  extracted_payload JSONB NOT NULL, -- Strictly SPI-masked prior to insert
  validation_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence_score NUMERIC(4, 3) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
  processing_ms INT NOT NULL DEFAULT 0,
  token_usage JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_extractions_doc ON ai_extractions (document_id, created_at DESC);
CREATE INDEX idx_ai_extractions_case ON ai_extractions (case_id, created_at DESC);

-- ==============================================================================
-- 7. hitl_reviews (Human-in-the-Loop Compliance Workbench Queue)
-- ==============================================================================
CREATE TABLE hitl_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES onboarding_cases(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES case_documents(id) ON DELETE CASCADE,
  reason_codes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  severity flag_severity NOT NULL DEFAULT 'medium',
  status hitl_status NOT NULL DEFAULT 'OPEN',
  reviewer_id UUID REFERENCES ops_users(id) ON DELETE SET NULL,
  decision_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX idx_hitl_reviews_status_sev ON hitl_reviews (status, severity, created_at DESC);
CREATE INDEX idx_hitl_reviews_case ON hitl_reviews (case_id);
CREATE INDEX idx_hitl_reviews_document ON hitl_reviews (document_id);
CREATE INDEX idx_hitl_reviews_reviewer ON hitl_reviews (reviewer_id);

-- ==============================================================================
-- 8. audit_events (Append-Only Immutable Security & RA 10173 / RA 8792 Ledger)
-- ==============================================================================
CREATE TABLE audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES onboarding_cases(id) ON DELETE SET NULL,
  correlation_id UUID NOT NULL,
  actor_type audit_actor_type NOT NULL,
  actor_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_redacted JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_events_case_time ON audit_events (case_id, created_at DESC);
CREATE INDEX idx_audit_events_correlation ON audit_events (correlation_id);

-- ==============================================================================
-- 9. dead_letter_jobs (Centralized n8n Failure Capture & 1-Click Replay Queue)
-- ==============================================================================
CREATE TABLE dead_letter_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_name TEXT NOT NULL,
  execution_id TEXT,
  node_name TEXT,
  correlation_id UUID NOT NULL DEFAULT gen_random_uuid(),
  idempotency_key TEXT,
  error_message TEXT NOT NULL,
  error_stack TEXT,
  replay_webhook_path TEXT,
  input_payload_redacted JSONB NOT NULL DEFAULT '{}'::jsonb,
  retry_count INT NOT NULL DEFAULT 0,
  status dlq_status NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX idx_dlq_status_created ON dead_letter_jobs (status, created_at DESC);
