export const CASE_STATUSES = [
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
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

/**
 * Authoritative Finite State Machine (FSM) transition table.
 * Must stay 1:1 in sync with `supabase/migrations/0002_fsm_and_triggers.sql`.
 */
export const CASE_ALLOWED_TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  DRAFT: ['INVITED', 'REJECTED'],
  INVITED: ['INTAKE_IN_PROGRESS', 'REJECTED'],
  INTAKE_IN_PROGRESS: ['VALIDATING', 'ACTION_REQUIRED', 'HITL_REVIEW'],
  VALIDATING: ['ACTION_REQUIRED', 'HITL_REVIEW', 'APPROVED'],
  ACTION_REQUIRED: ['VALIDATING', 'HITL_REVIEW', 'REJECTED'],
  HITL_REVIEW: ['ACTION_REQUIRED', 'APPROVED', 'REJECTED'],
  APPROVED: ['ACTIVE_CLIENT', 'HITL_REVIEW'],
  ACTIVE_CLIENT: ['ARCHIVED'],
  ARCHIVED: [],
  REJECTED: []
};

export function isValidCaseTransition(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return true;
  return CASE_ALLOWED_TRANSITIONS[from].includes(to);
}

export const DOC_TYPES = [
  'MSA_SOW',
  'NDA_DPA',
  'BIR_2303_COR',
  'SEC_DTI_KYB',
  'BRAND_GUIDE',
  'BRAND_ASSETS_ZIP',
  'KICKOFF_MEDIA'
] as const;

export type DocType = (typeof DOC_TYPES)[number];

export const DEFAULT_REQUIRED_DOC_TYPES: readonly DocType[] = [
  'MSA_SOW',
  'NDA_DPA',
  'BIR_2303_COR',
  'SEC_DTI_KYB'
];

/**
 * Documents containing Sensitive Personal Information (SPI) or confidential
 * Philippine tax/corporate records under RA 10173. Always isolated inside
 * the owner-only `00_Confidential_BIR_and_SPI` Google Drive folder.
 */
export const CONFIDENTIAL_SPI_DOC_TYPES: readonly DocType[] = [
  'BIR_2303_COR',
  'SEC_DTI_KYB'
];

export function isConfidentialSpiDoc(docType: DocType): boolean {
  return CONFIDENTIAL_SPI_DOC_TYPES.includes(docType);
}

export const DRIVE_VAULT_FOLDERS = {
  CONFIDENTIAL_BIR_SPI: '00_Confidential_BIR_and_SPI',
  LEGAL_CONTRACTS: '01_Legal_and_Contracts',
  BRAND_CREATIVE: '02_Brand_and_Creative_Assets',
  KICKOFF_RECORDINGS: '03_Kickoff_and_Recordings',
  UPLOAD_DROPZONE: '04_Client_Upload_Dropzone',
  DELIVERABLES_ARCHIVE: '05_Deliverables_and_Archive'
} as const;

export type DriveVaultFolderKey = keyof typeof DRIVE_VAULT_FOLDERS;

export const DOC_TYPE_TO_VAULT_FOLDER: Record<DocType, DriveVaultFolderKey> = {
  BIR_2303_COR: 'CONFIDENTIAL_BIR_SPI',
  SEC_DTI_KYB: 'CONFIDENTIAL_BIR_SPI',
  MSA_SOW: 'LEGAL_CONTRACTS',
  NDA_DPA: 'LEGAL_CONTRACTS',
  BRAND_GUIDE: 'BRAND_CREATIVE',
  BRAND_ASSETS_ZIP: 'BRAND_CREATIVE',
  KICKOFF_MEDIA: 'KICKOFF_RECORDINGS'
};

export const DOC_STATUSES = [
  'PENDING_UPLOAD',
  'UPLOADED',
  'PROCESSING',
  'EXTRACTED',
  'FLAGGED',
  'APPROVED',
  'REJECTED',
  'MANUAL_REVIEW_OPT_OUT'
] as const;

export type DocStatus = (typeof DOC_STATUSES)[number];

export const SOURCE_CHANNELS = ['portal', 'gmail'] as const;
export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

export const PH_ENTITY_TYPES = [
  'domestic_corporation',
  'opc',
  'partnership',
  'sole_proprietorship',
  'foreign_branch'
] as const;

export type PhEntityType = (typeof PH_ENTITY_TYPES)[number];

export const PH_VAT_STATUSES = [
  'vat',
  'non_vat_percentage',
  'zero_rated',
  'exempt'
] as const;

export type PhVatStatus = (typeof PH_VAT_STATUSES)[number];

export const VAT_TREATMENTS = [
  'vat_inclusive_12',
  'vat_exclusive_12',
  'zero_rated',
  'non_vat',
  'unspecified'
] as const;

export type VatTreatment = (typeof VAT_TREATMENTS)[number];

export const OPS_ROLES = [
  'admin',
  'account_manager',
  'compliance_officer',
  'viewer'
] as const;

export type OpsRole = (typeof OPS_ROLES)[number];

export const CONSENT_TYPES = [
  'onboarding_contractual',
  'ai_multimodal_processing',
  'privacy_notice_ack'
] as const;

export type ConsentType = (typeof CONSENT_TYPES)[number];

export const HITL_STATUSES = [
  'OPEN',
  'APPROVED',
  'REVISION_REQUESTED',
  'OVERRIDDEN'
] as const;

export type HitlStatus = (typeof HITL_STATUSES)[number];

export const DLQ_STATUSES = [
  'OPEN',
  'REPLAYING',
  'RESOLVED',
  'DISMISSED'
] as const;

export type DlqStatus = (typeof DLQ_STATUSES)[number];

export const FLAG_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type FlagSeverity = (typeof FLAG_SEVERITIES)[number];

export const COMPLIANCE_FLAG_CODES = [
  'MISSING_SIGNATURE',
  'UNVERIFIED_SIGNATORY_AUTHORITY',
  'BUDGET_MISMATCH',
  'VAT_TREATMENT_AMBIGUOUS',
  'EOPT_OR_TERMINOLOGY_WARNING',
  'LEGACY_TIN_BRANCH_FORMAT',
  'MISSING_RA10173_DPA_CLAUSE',
  'ENTITY_NAME_MISMATCH',
  'NON_PH_GOVERNING_LAW',
  'LOW_AI_CONFIDENCE',
  'RED_FLAG_CLAUSE',
  'AI_CONSENT_OPT_OUT',
  'SPOOFED_OR_INVALID_FILE'
] as const;

export type ComplianceFlagCode = (typeof COMPLIANCE_FLAG_CODES)[number];
