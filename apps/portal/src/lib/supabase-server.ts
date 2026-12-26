import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sha256Hex } from '@klerkph/contracts';
import { DEMO_CASES, DEMO_DLQ_JOBS, type DlqJobView, type PortalCaseView } from './demo-data';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function createServiceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

function mapSupabaseCaseRow(row: Record<string, unknown>): PortalCaseView {
  const org = (row.organizations ?? {}) as Record<string, unknown>;
  const docs = (Array.isArray(row.case_documents) ? row.case_documents : []) as Array<Record<string, unknown>>;
  const consents = (Array.isArray(row.consent_records) ? row.consent_records : []) as Array<Record<string, unknown>>;
  const hitls = (Array.isArray(row.hitl_reviews) ? row.hitl_reviews : []) as Array<Record<string, unknown>>;
  const audits = (Array.isArray(row.audit_events) ? row.audit_events : []) as Array<Record<string, unknown>>;

  return {
    id: String(row.id),
    status: row.status as PortalCaseView['status'],
    completenessScore: Number(row.completeness_score ?? 0),
    primaryContactName: String(row.primary_contact_name ?? ''),
    primaryContactEmail: String(row.primary_contact_email ?? ''),
    authorizedSignatoryName: (row.authorized_signatory_name as string | null) ?? null,
    authorizedSignatoryTitle: (row.authorized_signatory_title as string | null) ?? null,
    expectedBudgetCentavos: Number(row.expected_budget_centavos ?? 0),
    currency: (row.currency === 'USD' ? 'USD' : 'PHP') as 'PHP' | 'USD',
    vatInclusiveExpected: Boolean(row.vat_inclusive_expected),
    targetStartDate: (row.target_start_date as string | null) ?? null,
    requiredDocTypes: (row.required_doc_types as PortalCaseView['requiredDocTypes']) ?? [],
    driveRootFolderId: (row.drive_root_folder_id as string | null) ?? null,
    kickoffDocUrl: (row.kickoff_doc_url as string | null) ?? null,
    retentionUntil: String(row.retention_until ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    organization: {
      id: String(org.id ?? ''),
      clientCode: String(org.client_code ?? 'PH-0000'),
      legalName: String(org.legal_name ?? 'Unknown Entity'),
      tradeName: (org.trade_name as string | null) ?? null,
      entityType: (org.entity_type as PortalCaseView['organization']['entityType']) ?? 'domestic_corporation',
      vatStatus: (org.vat_status as PortalCaseView['organization']['vatStatus']) ?? 'vat',
      tinMasked: (org.tin_masked as string | null) ?? null,
      rdoCode: (org.rdo_code as string | null) ?? null,
      primaryDomain: String(org.primary_domain ?? ''),
      isExportClient: Boolean(org.is_export_client)
    },
    consents: consents.map((c) => ({
      id: String(c.id),
      consentType: c.consent_type as PortalCaseView['consents'][number]['consentType'],
      policyVersion: String(c.policy_version),
      granted: Boolean(c.granted),
      recordedAt: String(c.recorded_at),
      withdrawnAt: (c.withdrawn_at as string | null) ?? null
    })),
    documents: docs.map((d) => {
      const exts = (Array.isArray(d.ai_extractions) ? d.ai_extractions : []) as Array<Record<string, unknown>>;
      const latest = exts[0];
      return {
        id: String(d.id),
        docType: d.doc_type as PortalCaseView['documents'][number]['docType'],
        originalFilename: String(d.original_filename),
        standardizedFilename: (d.standardized_filename as string | null) ?? null,
        mimeType: String(d.mime_type),
        sizeBytes: Number(d.size_bytes ?? 0),
        sha256Hash: (d.sha256_hash as string | null) ?? null,
        driveWebViewLink: (d.drive_web_view_link as string | null) ?? null,
        isConfidentialSpi: Boolean(d.is_confidential_spi),
        status: d.status as PortalCaseView['documents'][number]['status'],
        versionNumber: Number(d.version_number ?? 1),
        sourceChannel: (d.source_channel === 'gmail' ? 'gmail' : 'portal') as 'portal' | 'gmail',
        updatedAt: String(d.updated_at),
        latestExtraction: latest
          ? {
              modelUsed: String(latest.model_used),
              confidenceScore: Number(latest.confidence_score ?? 0),
              processingMs: Number(latest.processing_ms ?? 0),
              extractedPayload: (latest.extracted_payload as Record<string, unknown>) ?? {},
              validationFlags: (latest.validation_flags as NonNullable<PortalCaseView['documents'][number]['latestExtraction']>['validationFlags']) ?? []
            }
          : undefined
      };
    }),
    hitlReviews: hitls.map((h) => ({
      id: String(h.id),
      documentId: String(h.document_id),
      reasonCodes: (h.reason_codes as string[]) ?? [],
      severity: h.severity as PortalCaseView['hitlReviews'][number]['severity'],
      status: h.status as PortalCaseView['hitlReviews'][number]['status'],
      decisionNotes: (h.decision_notes as string | null) ?? null,
      createdAt: String(h.created_at),
      resolvedAt: (h.resolved_at as string | null) ?? null
    })),
    auditEvents: audits.map((a) => ({
      id: String(a.id),
      correlationId: String(a.correlation_id),
      actorType: a.actor_type as PortalCaseView['auditEvents'][number]['actorType'],
      actorId: String(a.actor_id),
      eventType: String(a.event_type),
      payloadRedacted: (a.payload_redacted as Record<string, unknown>) ?? {},
      createdAt: String(a.created_at)
    }))
  };
}

const CASE_FULL_SELECT =
  '*, organizations(*), consent_records(*), case_documents(*, ai_extractions(*)), hitl_reviews(*), audit_events(*)';

export async function getCaseByToken(token: string): Promise<{
  caseData: PortalCaseView | null;
  previewMode: boolean;
}> {
  const sb = createServiceSupabase();
  if (!sb) {
    if (token === 'klerkph_demo_makati_fintech_2026') {
      return { caseData: DEMO_CASES[1] ?? null, previewMode: true };
    }
    return { caseData: DEMO_CASES[0] ?? null, previewMode: true };
  }

  const tokenHash = sha256Hex(token);
  const { data, error } = await sb
    .from('onboarding_cases')
    .select(CASE_FULL_SELECT)
    .eq('intake_token_hash', tokenHash)
    .maybeSingle();

  if (error || !data) {
    return { caseData: null, previewMode: false };
  }
  return { caseData: mapSupabaseCaseRow(data as Record<string, unknown>), previewMode: false };
}

export async function listOpsCases(): Promise<{
  cases: PortalCaseView[];
  previewMode: boolean;
}> {
  const sb = createServiceSupabase();
  if (!sb) {
    return { cases: DEMO_CASES, previewMode: true };
  }

  const { data, error } = await sb
    .from('onboarding_cases')
    .select(CASE_FULL_SELECT)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error || !data) {
    return { cases: [], previewMode: false };
  }
  return {
    cases: data.map((row) => mapSupabaseCaseRow(row as Record<string, unknown>)),
    previewMode: false
  };
}

export async function getOpsCaseById(caseId: string): Promise<{
  caseData: PortalCaseView | null;
  previewMode: boolean;
}> {
  const sb = createServiceSupabase();
  if (!sb) {
    return {
      caseData: DEMO_CASES.find((c) => c.id === caseId) ?? DEMO_CASES[0] ?? null,
      previewMode: true
    };
  }

  const { data, error } = await sb
    .from('onboarding_cases')
    .select(CASE_FULL_SELECT)
    .eq('id', caseId)
    .maybeSingle();

  if (error || !data) {
    return { caseData: null, previewMode: false };
  }
  return { caseData: mapSupabaseCaseRow(data as Record<string, unknown>), previewMode: false };
}

export async function listDlqJobs(): Promise<{
  jobs: DlqJobView[];
  previewMode: boolean;
}> {
  const sb = createServiceSupabase();
  if (!sb) {
    return { jobs: DEMO_DLQ_JOBS, previewMode: true };
  }

  const { data, error } = await sb
    .from('dead_letter_jobs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !data) {
    return { jobs: [], previewMode: false };
  }
  return {
    jobs: data.map((j) => ({
      id: String(j.id),
      workflowName: String(j.workflow_name),
      executionId: (j.execution_id as string | null) ?? null,
      nodeName: (j.node_name as string | null) ?? null,
      correlationId: String(j.correlation_id),
      errorMessage: String(j.error_message),
      errorStack: (j.error_stack as string | null) ?? null,
      replayWebhookPath: (j.replay_webhook_path as string | null) ?? null,
      inputPayloadRedacted: (j.input_payload_redacted as Record<string, unknown>) ?? {},
      retryCount: Number(j.retry_count ?? 0),
      status: j.status as DlqJobView['status'],
      createdAt: String(j.created_at),
      resolvedAt: (j.resolved_at as string | null) ?? null
    })),
    previewMode: false
  };
}
