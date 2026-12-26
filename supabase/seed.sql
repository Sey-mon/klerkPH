-- ==============================================================================
-- KlerkPH — Synthetic Development Seed Data (Zero Real SPI)
-- Run AFTER migrations 0001..0003 on a clean dev/portfolio Supabase project.
-- ==============================================================================

-- 1. Sample Philippine Organization (Synthetic Test Entity — BGC, Taguig)
INSERT INTO organizations (
  id, client_code, legal_name, trade_name, slug, entity_type, vat_status,
  tin_masked, rdo_code, primary_domain, is_export_client
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'PH-1001',
    'Maharlika Cloud Technologies, Inc.',
    'Maharlika Cloud',
    'maharlika-cloud-technologies',
    'domestic_corporation',
    'vat',
    '***-***-789-00000',
    '044',
    'maharlikacloud.example.ph',
    FALSE
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'PH-1002',
    'Makati FinTech Ventures OPC',
    'Makati FinTech',
    'makati-fintech-ventures',
    'opc',
    'vat',
    '***-***-321-00000',
    '050',
    'makatifintech.example.ph',
    FALSE
  )
ON CONFLICT (client_code) DO NOTHING;

-- 2. Sample Onboarding Cases
-- Demo portal token for Case 1: `klerkph_demo_maharlika_2026` (SHA-256 precomputed below)
-- Demo portal token for Case 2: `klerkph_demo_makati_fintech_2026`
INSERT INTO onboarding_cases (
  id, organization_id, status, intake_token_hash, primary_contact_name,
  primary_contact_email, authorized_signatory_name, authorized_signatory_title,
  expected_budget_centavos, currency, vat_inclusive_expected, target_start_date,
  completeness_score
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'INTAKE_IN_PROGRESS',
    encode(extensions.digest('klerkph_demo_maharlika_2026', 'sha256'), 'hex'),
    'Maria Clara Santos',
    'maria.santos@maharlikacloud.example.ph',
    'Maria Clara Santos',
    'President & CEO',
    48000000, -- PHP 480,000.00
    'PHP',
    FALSE,
    '2027-01-15',
    50
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111102',
    'HITL_REVIEW',
    encode(extensions.digest('klerkph_demo_makati_fintech_2026', 'sha256'), 'hex'),
    'Rafael Mendoza',
    'rafael.mendoza@makatifintech.example.ph',
    'Rafael Mendoza',
    'Sole Stockholder & President',
    30000000, -- PHP 300,000.00
    'PHP',
    FALSE,
    '2027-02-01',
    25
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Sample NPC Circular 2023-04 Consent Proof for Demo Case 1
INSERT INTO consent_records (
  case_id, consent_type, policy_version, granted, subject_name, subject_email, ip_hash, user_agent
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'onboarding_contractual',
    '2026.1-PH',
    TRUE,
    'Maria Clara Santos',
    'maria.santos@maharlikacloud.example.ph',
    encode(extensions.digest('demo-ip-1', 'sha256'), 'hex'),
    'KlerkPH Seed Script'
  ),
  (
    '22222222-2222-4222-8222-222222222201',
    'ai_multimodal_processing',
    '2026.1-PH',
    TRUE,
    'Maria Clara Santos',
    'maria.santos@maharlikacloud.example.ph',
    encode(extensions.digest('demo-ip-1', 'sha256'), 'hex'),
    'KlerkPH Seed Script'
  ),
  (
    '22222222-2222-4222-8222-222222222201',
    'privacy_notice_ack',
    '2026.1-PH',
    TRUE,
    'Maria Clara Santos',
    'maria.santos@maharlikacloud.example.ph',
    encode(extensions.digest('demo-ip-1', 'sha256'), 'hex'),
    'KlerkPH Seed Script'
  );

-- 4. Sample Initial Audit Event
INSERT INTO audit_events (case_id, correlation_id, actor_type, actor_id, event_type, payload_redacted)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    gen_random_uuid(),
    'system',
    'klerkph-seed',
    'CASE_SEEDED',
    '{"client_code":"PH-1001","currency":"PHP","jurisdiction":"PH"}'::jsonb
  );
