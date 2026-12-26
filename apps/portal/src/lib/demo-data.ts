import type {
  CaseStatus,
  ConsentType,
  DlqStatus,
  DocStatus,
  DocType,
  FlagSeverity,
  HitlStatus,
  PhEntityType,
  PhVatStatus
} from '@klerkph/contracts';

export interface PortalCaseView {
  id: string;
  status: CaseStatus;
  completenessScore: number;
  primaryContactName: string;
  primaryContactEmail: string;
  authorizedSignatoryName: string | null;
  authorizedSignatoryTitle: string | null;
  expectedBudgetCentavos: number;
  currency: 'PHP' | 'USD';
  vatInclusiveExpected: boolean;
  targetStartDate: string | null;
  requiredDocTypes: DocType[];
  driveRootFolderId: string | null;
  kickoffDocUrl: string | null;
  retentionUntil: string;
  updatedAt: string;
  organization: {
    id: string;
    clientCode: string;
    legalName: string;
    tradeName: string | null;
    entityType: PhEntityType;
    vatStatus: PhVatStatus;
    tinMasked: string | null;
    rdoCode: string | null;
    primaryDomain: string;
    isExportClient: boolean;
  };
  consents: Array<{
    id: string;
    consentType: ConsentType;
    policyVersion: string;
    granted: boolean;
    recordedAt: string;
    withdrawnAt: string | null;
  }>;
  documents: Array<{
    id: string;
    docType: DocType;
    originalFilename: string;
    standardizedFilename: string | null;
    mimeType: string;
    sizeBytes: number;
    sha256Hash: string | null;
    driveWebViewLink: string | null;
    isConfidentialSpi: boolean;
    status: DocStatus;
    versionNumber: number;
    sourceChannel: 'portal' | 'gmail';
    updatedAt: string;
    latestExtraction?: {
      modelUsed: string;
      confidenceScore: number;
      processingMs: number;
      extractedPayload: Record<string, unknown>;
      validationFlags: Array<{
        code: string;
        severity: FlagSeverity;
        statuteRef: string;
        message: string;
      }>;
    };
  }>;
  hitlReviews: Array<{
    id: string;
    documentId: string;
    reasonCodes: string[];
    severity: FlagSeverity;
    status: HitlStatus;
    decisionNotes: string | null;
    createdAt: string;
    resolvedAt: string | null;
  }>;
  auditEvents: Array<{
    id: string;
    correlationId: string;
    actorType: 'system' | 'client' | 'ops_user' | 'ai';
    actorId: string;
    eventType: string;
    payloadRedacted: Record<string, unknown>;
    createdAt: string;
  }>;
}

export interface DlqJobView {
  id: string;
  workflowName: string;
  executionId: string | null;
  nodeName: string | null;
  correlationId: string;
  errorMessage: string;
  errorStack: string | null;
  replayWebhookPath: string | null;
  inputPayloadRedacted: Record<string, unknown>;
  retryCount: number;
  status: DlqStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export const DEMO_CASES: PortalCaseView[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    status: 'ACTIVE_CLIENT',
    completenessScore: 100,
    primaryContactName: 'Maria Clara Santos',
    primaryContactEmail: 'maria.santos@maharlikacloud.example.ph',
    authorizedSignatoryName: 'Maria Clara Santos',
    authorizedSignatoryTitle: 'President & CEO',
    expectedBudgetCentavos: 48000000,
    currency: 'PHP',
    vatInclusiveExpected: false,
    targetStartDate: '2027-01-15',
    requiredDocTypes: ['MSA_SOW', 'NDA_DPA', 'BIR_2303_COR', 'SEC_DTI_KYB'],
    driveRootFolderId: 'demo_drive_ph_1001',
    kickoffDocUrl: 'https://docs.google.com/document/d/demo-kickoff-brief-ph1001',
    retentionUntil: '2036-12-26T00:00:00Z',
    updatedAt: '2026-12-26T03:45:00Z',
    organization: {
      id: '11111111-1111-4111-8111-111111111101',
      clientCode: 'PH-1001',
      legalName: 'Maharlika Cloud Technologies, Inc.',
      tradeName: 'Maharlika Cloud',
      entityType: 'domestic_corporation',
      vatStatus: 'vat',
      tinMasked: '***-***-789-00000',
      rdoCode: '044',
      primaryDomain: 'maharlikacloud.example.ph',
      isExportClient: false
    },
    consents: [
      {
        id: 'c-1',
        consentType: 'onboarding_contractual',
        policyVersion: '2026.1-PH',
        granted: true,
        recordedAt: '2026-12-26T02:10:00Z',
        withdrawnAt: null
      },
      {
        id: 'c-2',
        consentType: 'ai_multimodal_processing',
        policyVersion: '2026.1-PH',
        granted: true,
        recordedAt: '2026-12-26T02:10:00Z',
        withdrawnAt: null
      },
      {
        id: 'c-3',
        consentType: 'privacy_notice_ack',
        policyVersion: '2026.1-PH',
        granted: true,
        recordedAt: '2026-12-26T02:10:00Z',
        withdrawnAt: null
      }
    ],
    documents: [
      {
        id: 'doc-1001-bir',
        docType: 'BIR_2303_COR',
        originalFilename: 'Maharlika_BIR_Form_2303.pdf',
        standardizedFilename: '2026-12-26_BIR_2303_COR_v1_Maharlika_BIR_Form_2303.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 428100,
        sha256Hash: '9e2a4b6c8d1f3a5b7c9d0e2f4a6b8c1d3e5f7a9b0c2d4e6f8a1b3c5d7e9f0a1b',
        driveWebViewLink: 'https://drive.google.com/file/d/demo-bir-1001/view',
        isConfidentialSpi: true,
        status: 'APPROVED',
        versionNumber: 1,
        sourceChannel: 'portal',
        updatedAt: '2026-12-26T02:15:00Z',
        latestExtraction: {
          modelUsed: 'gemini-2.5-pro',
          confidenceScore: 0.97,
          processingMs: 1840,
          extractedPayload: {
            registered_taxpayer_name: 'MAHARLIKA CLOUD TECHNOLOGIES INC',
            tin_masked: '***-***-789-00000',
            tin_branch_code: '00000',
            tin_has_5_digit_branch: true,
            rdo_code: '044',
            tax_type: 'vat',
            ewt_agent_status: true
          },
          validationFlags: []
        }
      },
      {
        id: 'doc-1001-sow',
        docType: 'MSA_SOW',
        originalFilename: 'Signed_SOW_ERP_Modernization.pdf',
        standardizedFilename: '2026-12-26_MSA_SOW_v1_Signed_SOW_ERP_Modernization.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1120400,
        sha256Hash: '7a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a12',
        driveWebViewLink: 'https://drive.google.com/file/d/demo-sow-1001/view',
        isConfidentialSpi: false,
        status: 'APPROVED',
        versionNumber: 1,
        sourceChannel: 'portal',
        updatedAt: '2026-12-26T02:18:00Z',
        latestExtraction: {
          modelUsed: 'gemini-2.5-pro',
          confidenceScore: 0.95,
          processingMs: 2410,
          extractedPayload: {
            client_legal_name: 'Maharlika Cloud Technologies, Inc.',
            total_contract_value: 480000,
            currency: 'PHP',
            vat_treatment: 'vat_exclusive_12',
            uses_outdated_or_term: false,
            dpa_clause_present: true,
            signature_detected: true,
            client_signer_name: 'Maria Clara Santos'
          },
          validationFlags: []
        }
      },
      {
        id: 'doc-1001-kickoff',
        docType: 'KICKOFF_MEDIA',
        originalFilename: 'Kickoff_Call_BGC_Stakeholders.mp4',
        standardizedFilename: '2026-12-26_KICKOFF_MEDIA_v1_Kickoff_Call_BGC_Stakeholders.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 642_500_000,
        sha256Hash: '5c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d',
        driveWebViewLink: 'https://drive.google.com/file/d/demo-kickoff-1001/view',
        isConfidentialSpi: false,
        status: 'APPROVED',
        versionNumber: 1,
        sourceChannel: 'portal',
        updatedAt: '2026-12-26T03:40:00Z',
        latestExtraction: {
          modelUsed: 'gemini-2.5-pro',
          confidenceScore: 0.93,
          processingMs: 14200,
          extractedPayload: {
            executive_summary:
              'Stakeholders aligned on Q1 automation rollout covering BIR Service Invoice sync, approval routing, and staging handover by Feb 2027.',
            participants: ['Maria Clara Santos (CEO)', 'Paolo Reyes (IT Lead)'],
            action_items: [
              { owner: 'Paolo Reyes', task: 'Provision sandbox API credentials', priority: 'high', due_hint: 'Jan 18' }
            ]
          },
          validationFlags: []
        }
      }
    ],
    hitlReviews: [],
    auditEvents: [
      {
        id: 'ev-1',
        correlationId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
        actorType: 'client',
        actorId: 'maria.santos@maharlikacloud.example.ph',
        eventType: 'NPC_2023_04_CONSENT_RECORDED',
        payloadRedacted: { policy_version: '2026.1-PH', ai_processing_granted: true },
        createdAt: '2026-12-26T02:10:00Z'
      },
      {
        id: 'ev-2',
        correlationId: 'a12bc10b-58cc-4372-a567-0e02b2c3d480',
        actorType: 'ai',
        actorId: 'klerkph-ai-worker/gemini-2.5-pro',
        eventType: 'PH_COMPLIANCE_PASSED',
        payloadRedacted: { doc_type: 'MSA_SOW', confidence: 0.95, flags: 0 },
        createdAt: '2026-12-26T02:18:00Z'
      }
    ]
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    status: 'HITL_REVIEW',
    completenessScore: 50,
    primaryContactName: 'Rafael Mendoza',
    primaryContactEmail: 'rafael.mendoza@makatifintech.example.ph',
    authorizedSignatoryName: 'Rafael Mendoza',
    authorizedSignatoryTitle: 'Sole Stockholder & President',
    expectedBudgetCentavos: 30000000,
    currency: 'PHP',
    vatInclusiveExpected: false,
    targetStartDate: '2027-02-01',
    requiredDocTypes: ['MSA_SOW', 'NDA_DPA', 'BIR_2303_COR', 'SEC_DTI_KYB'],
    driveRootFolderId: 'demo_drive_ph_1002',
    kickoffDocUrl: null,
    retentionUntil: '2036-12-26T00:00:00Z',
    updatedAt: '2026-12-26T03:52:00Z',
    organization: {
      id: '11111111-1111-4111-8111-111111111102',
      clientCode: 'PH-1002',
      legalName: 'Makati FinTech Ventures OPC',
      tradeName: 'Makati FinTech',
      entityType: 'opc',
      vatStatus: 'vat',
      tinMasked: '***-***-321-000',
      rdoCode: '050',
      primaryDomain: 'makatifintech.example.ph',
      isExportClient: false
    },
    consents: [
      {
        id: 'c-201',
        consentType: 'onboarding_contractual',
        policyVersion: '2026.1-PH',
        granted: true,
        recordedAt: '2026-12-26T03:00:00Z',
        withdrawnAt: null
      },
      {
        id: 'c-202',
        consentType: 'ai_multimodal_processing',
        policyVersion: '2026.1-PH',
        granted: true,
        recordedAt: '2026-12-26T03:00:00Z',
        withdrawnAt: null
      }
    ],
    documents: [
      {
        id: 'doc-1002-sow',
        docType: 'MSA_SOW',
        originalFilename: 'MakatiFinTech_Draft_SOW_v1.pdf',
        standardizedFilename: '2026-12-26_MSA_SOW_v1_MakatiFinTech_Draft_SOW_v1.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 890200,
        sha256Hash: '3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e',
        driveWebViewLink: 'https://drive.google.com/file/d/demo-sow-1002/view',
        isConfidentialSpi: false,
        status: 'FLAGGED',
        versionNumber: 1,
        sourceChannel: 'gmail',
        updatedAt: '2026-12-26T03:50:00Z',
        latestExtraction: {
          modelUsed: 'gemini-2.5-pro',
          confidenceScore: 0.91,
          processingMs: 2150,
          extractedPayload: {
            client_legal_name: 'Makati FinTech Ventures OPC',
            total_contract_value: 420000,
            currency: 'PHP',
            vat_treatment: 'unspecified',
            uses_outdated_or_term: true,
            dpa_clause_present: false,
            signature_detected: false,
            client_signer_name: null
          },
          validationFlags: [
            {
              code: 'MISSING_SIGNATURE',
              severity: 'high',
              statuteRef: 'RA 8792 (E-Commerce Act)',
              message: 'MSA/SOW does not contain a verifiable client signature.'
            },
            {
              code: 'BUDGET_MISMATCH',
              severity: 'high',
              statuteRef: 'Commercial Governance',
              message: 'SOW value (PHP 420,000) deviates 40.0% from expected intake budget (PHP 300,000).'
            },
            {
              code: 'VAT_TREATMENT_AMBIGUOUS',
              severity: 'high',
              statuteRef: 'RA 11976 / NIRC (12% VAT)',
              message: 'Client is VAT-registered (12% VAT), but SOW fails to state VAT-Inclusive vs. VAT-Exclusive.'
            },
            {
              code: 'EOPT_OR_TERMINOLOGY_WARNING',
              severity: 'medium',
              statuteRef: 'RA 11976 (EOPT Act) / RR No. 7-2024',
              message: 'Contract references outdated "Official Receipt (OR)" wording instead of "Service Invoice".'
            },
            {
              code: 'MISSING_RA10173_DPA_CLAUSE',
              severity: 'high',
              statuteRef: 'RA 10173 (Data Privacy Act of 2012)',
              message: 'Neither the MSA/SOW nor the NDA contains Data Processing / Data Sharing (RA 10173) provisions.'
            }
          ]
        }
      }
    ],
    hitlReviews: [
      {
        id: 'hitl-1002-1',
        documentId: 'doc-1002-sow',
        reasonCodes: [
          'MISSING_SIGNATURE',
          'BUDGET_MISMATCH',
          'VAT_TREATMENT_AMBIGUOUS',
          'EOPT_OR_TERMINOLOGY_WARNING',
          'MISSING_RA10173_DPA_CLAUSE'
        ],
        severity: 'high',
        status: 'OPEN',
        decisionNotes: null,
        createdAt: '2026-12-26T03:51:00Z',
        resolvedAt: null
      }
    ],
    auditEvents: [
      {
        id: 'ev-201',
        correlationId: '99887766-58cc-4372-a567-0e02b2c3d499',
        actorType: 'ai',
        actorId: 'klerkph-ai-worker/gemini-2.5-pro',
        eventType: 'HITL_COMPLIANCE_FLAGGED',
        payloadRedacted: {
          doc_type: 'MSA_SOW',
          flags: ['MISSING_SIGNATURE', 'BUDGET_MISMATCH', 'VAT_TREATMENT_AMBIGUOUS', 'EOPT_OR_TERMINOLOGY_WARNING']
        },
        createdAt: '2026-12-26T03:51:00Z'
      }
    ]
  }
];

export const DEMO_DLQ_JOBS: DlqJobView[] = [
  {
    id: 'dlq-0001-demo',
    workflowName: 'WF-05 Multimodal Intelligence & PH Compliance Engine',
    executionId: 'exec-9421',
    nodeName: 'HTTP: Call Streaming ai-worker Sidecar',
    correlationId: 'b7e3c412-89a1-4f2d-9c10-221a098f3311',
    errorMessage: 'Upstream Gemini API 429 RESOURCE_EXHAUSTED persisted after fallback retries.',
    errorStack: 'Error: Gemini generateContent failed (HTTP 429) [SPI & Bearer tokens scrubbed by WF-09]',
    replayWebhookPath: '/v1/documents/ingest-complete',
    inputPayloadRedacted: {
      caseId: '22222222-2222-4222-8222-222222222202',
      documentId: 'doc-1002-sow',
      docType: 'MSA_SOW'
    },
    retryCount: 1,
    status: 'OPEN',
    createdAt: '2026-12-26T03:30:00Z',
    resolvedAt: null
  }
];
