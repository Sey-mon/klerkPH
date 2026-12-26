import { z } from 'zod';
import { PH_ENTITY_TYPES, PH_VAT_STATUSES, VAT_TREATMENTS, type DocType } from './enums.js';

const ConfidenceSchema = z.number().min(0).max(1);

export const MilestoneSchema = z.object({
  name: z.string(),
  due_date: z.string().nullable(),
  amount: z.number().nullable()
});

export const MsaSowExtractionSchema = z.object({
  client_legal_name: z.string(),
  agency_legal_name: z.string().nullable(),
  project_title: z.string(),
  deliverables: z.array(z.string()),
  milestones: z.array(MilestoneSchema),
  total_contract_value: z.number().nonnegative(),
  currency: z.enum(['PHP', 'USD']),
  vat_treatment: z.enum(VAT_TREATMENTS),
  ewt_applicable: z.boolean().nullable(),
  ewt_rate_percent: z.number().min(0).max(30).nullable(),
  uses_outdated_or_term: z.boolean(),
  dpa_clause_present: z.boolean(),
  governing_law: z.string().nullable(),
  payment_terms: z.string().nullable(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  signature_detected: z.boolean(),
  client_signer_name: z.string().nullable(),
  client_signer_title: z.string().nullable(),
  client_signed_date: z.string().nullable(),
  red_flag_clauses: z.array(z.string()),
  confidence_score: ConfidenceSchema
});

export type MsaSowExtraction = z.infer<typeof MsaSowExtractionSchema>;

export const NdaDpaExtractionSchema = z.object({
  nda_type: z.enum(['mutual', 'one_way']),
  disclosing_party: z.string(),
  receiving_party: z.string(),
  effective_date: z.string().nullable(),
  term_years: z.number().nullable(),
  governing_law: z.string().nullable(),
  ra10173_dpa_provisions_present: z.boolean(),
  pic_pip_roles_defined: z.boolean(),
  signature_detected: z.boolean(),
  signer_name: z.string().nullable(),
  confidence_score: ConfidenceSchema
});

export type NdaDpaExtraction = z.infer<typeof NdaDpaExtractionSchema>;

export const Bir2303ExtractionSchema = z.object({
  registered_taxpayer_name: z.string(),
  trade_name: z.string().nullable(),
  tin_masked: z.string(),
  tin_branch_code: z.string(),
  tin_has_5_digit_branch: z.boolean(),
  rdo_code: z.string().nullable(),
  registered_address: z.string().nullable(),
  tax_type: z.enum(PH_VAT_STATUSES),
  registration_date: z.string().nullable(),
  line_of_business: z.string().nullable(),
  ewt_agent_status: z.boolean().nullable(),
  confidence_score: ConfidenceSchema
});

export type Bir2303Extraction = z.infer<typeof Bir2303ExtractionSchema>;

export const AuthorizedSignatorySchema = z.object({
  full_name: z.string(),
  title: z.string().nullable(),
  authority_scope: z.string().nullable()
});

export const SecDtiKybExtractionSchema = z.object({
  registration_authority: z.enum(['SEC', 'DTI']),
  entity_type: z.enum(PH_ENTITY_TYPES),
  registered_legal_name: z.string(),
  registration_number: z.string().nullable(),
  date_registered: z.string().nullable(),
  authorized_signatories: z.array(AuthorizedSignatorySchema),
  principal_office_address: z.string().nullable(),
  confidence_score: ConfidenceSchema
});

export type SecDtiKybExtraction = z.infer<typeof SecDtiKybExtractionSchema>;

export const BrandGuideExtractionSchema = z.object({
  brand_name: z.string(),
  primary_colors_hex: z.array(z.string()),
  secondary_colors_hex: z.array(z.string()),
  typography_families: z.array(z.string()),
  tone_of_voice_summary: z.string(),
  confidence_score: ConfidenceSchema
});

export type BrandGuideExtraction = z.infer<typeof BrandGuideExtractionSchema>;

export const KickoffActionItemSchema = z.object({
  owner: z.string(),
  task: z.string(),
  priority: z.enum(['low', 'medium', 'high']),
  due_hint: z.string().nullable()
});

export const KickoffMediaExtractionSchema = z.object({
  executive_summary: z.string(),
  participants: z.array(z.string()),
  stated_goals: z.array(z.string()),
  technical_requirements: z.array(z.string()),
  risks_and_blockers: z.array(z.string()),
  action_items: z.array(KickoffActionItemSchema),
  confidence_score: ConfidenceSchema
});

export type KickoffMediaExtraction = z.infer<typeof KickoffMediaExtractionSchema>;

export type AnyDocumentExtraction =
  | MsaSowExtraction
  | NdaDpaExtraction
  | Bir2303Extraction
  | SecDtiKybExtraction
  | BrandGuideExtraction
  | KickoffMediaExtraction;

export const EXTRACTION_SCHEMA_BY_DOCTYPE: Partial<Record<DocType, z.ZodTypeAny>> = {
  MSA_SOW: MsaSowExtractionSchema,
  NDA_DPA: NdaDpaExtractionSchema,
  BIR_2303_COR: Bir2303ExtractionSchema,
  SEC_DTI_KYB: SecDtiKybExtractionSchema,
  BRAND_GUIDE: BrandGuideExtractionSchema,
  KICKOFF_MEDIA: KickoffMediaExtractionSchema
};

/**
 * Gemini API `responseSchema` (OpenAPI 3.0 subset) definitions matching the
 * Zod schemas above 1:1 for deterministic structured JSON output.
 */
export const GEMINI_RESPONSE_SCHEMAS: Partial<Record<DocType, Record<string, unknown>>> = {
  MSA_SOW: {
    type: 'OBJECT',
    properties: {
      client_legal_name: { type: 'STRING' },
      agency_legal_name: { type: 'STRING', nullable: true },
      project_title: { type: 'STRING' },
      deliverables: { type: 'ARRAY', items: { type: 'STRING' } },
      milestones: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' },
            due_date: { type: 'STRING', nullable: true },
            amount: { type: 'NUMBER', nullable: true }
          },
          required: ['name']
        }
      },
      total_contract_value: { type: 'NUMBER' },
      currency: { type: 'STRING', enum: ['PHP', 'USD'] },
      vat_treatment: {
        type: 'STRING',
        enum: [...VAT_TREATMENTS]
      },
      ewt_applicable: { type: 'BOOLEAN', nullable: true },
      ewt_rate_percent: { type: 'NUMBER', nullable: true },
      uses_outdated_or_term: { type: 'BOOLEAN' },
      dpa_clause_present: { type: 'BOOLEAN' },
      governing_law: { type: 'STRING', nullable: true },
      payment_terms: { type: 'STRING', nullable: true },
      start_date: { type: 'STRING', nullable: true },
      end_date: { type: 'STRING', nullable: true },
      signature_detected: { type: 'BOOLEAN' },
      client_signer_name: { type: 'STRING', nullable: true },
      client_signer_title: { type: 'STRING', nullable: true },
      client_signed_date: { type: 'STRING', nullable: true },
      red_flag_clauses: { type: 'ARRAY', items: { type: 'STRING' } },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'client_legal_name',
      'project_title',
      'deliverables',
      'milestones',
      'total_contract_value',
      'currency',
      'vat_treatment',
      'uses_outdated_or_term',
      'dpa_clause_present',
      'signature_detected',
      'red_flag_clauses',
      'confidence_score'
    ]
  },
  NDA_DPA: {
    type: 'OBJECT',
    properties: {
      nda_type: { type: 'STRING', enum: ['mutual', 'one_way'] },
      disclosing_party: { type: 'STRING' },
      receiving_party: { type: 'STRING' },
      effective_date: { type: 'STRING', nullable: true },
      term_years: { type: 'NUMBER', nullable: true },
      governing_law: { type: 'STRING', nullable: true },
      ra10173_dpa_provisions_present: { type: 'BOOLEAN' },
      pic_pip_roles_defined: { type: 'BOOLEAN' },
      signature_detected: { type: 'BOOLEAN' },
      signer_name: { type: 'STRING', nullable: true },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'nda_type',
      'disclosing_party',
      'receiving_party',
      'ra10173_dpa_provisions_present',
      'pic_pip_roles_defined',
      'signature_detected',
      'confidence_score'
    ]
  },
  BIR_2303_COR: {
    type: 'OBJECT',
    properties: {
      registered_taxpayer_name: { type: 'STRING' },
      trade_name: { type: 'STRING', nullable: true },
      tin_masked: { type: 'STRING' },
      tin_branch_code: { type: 'STRING' },
      tin_has_5_digit_branch: { type: 'BOOLEAN' },
      rdo_code: { type: 'STRING', nullable: true },
      registered_address: { type: 'STRING', nullable: true },
      tax_type: { type: 'STRING', enum: [...PH_VAT_STATUSES] },
      registration_date: { type: 'STRING', nullable: true },
      line_of_business: { type: 'STRING', nullable: true },
      ewt_agent_status: { type: 'BOOLEAN', nullable: true },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'registered_taxpayer_name',
      'tin_masked',
      'tin_branch_code',
      'tin_has_5_digit_branch',
      'tax_type',
      'confidence_score'
    ]
  },
  SEC_DTI_KYB: {
    type: 'OBJECT',
    properties: {
      registration_authority: { type: 'STRING', enum: ['SEC', 'DTI'] },
      entity_type: { type: 'STRING', enum: [...PH_ENTITY_TYPES] },
      registered_legal_name: { type: 'STRING' },
      registration_number: { type: 'STRING', nullable: true },
      date_registered: { type: 'STRING', nullable: true },
      authorized_signatories: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            full_name: { type: 'STRING' },
            title: { type: 'STRING', nullable: true },
            authority_scope: { type: 'STRING', nullable: true }
          },
          required: ['full_name']
        }
      },
      principal_office_address: { type: 'STRING', nullable: true },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'registration_authority',
      'entity_type',
      'registered_legal_name',
      'authorized_signatories',
      'confidence_score'
    ]
  },
  BRAND_GUIDE: {
    type: 'OBJECT',
    properties: {
      brand_name: { type: 'STRING' },
      primary_colors_hex: { type: 'ARRAY', items: { type: 'STRING' } },
      secondary_colors_hex: { type: 'ARRAY', items: { type: 'STRING' } },
      typography_families: { type: 'ARRAY', items: { type: 'STRING' } },
      tone_of_voice_summary: { type: 'STRING' },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'brand_name',
      'primary_colors_hex',
      'secondary_colors_hex',
      'typography_families',
      'tone_of_voice_summary',
      'confidence_score'
    ]
  },
  KICKOFF_MEDIA: {
    type: 'OBJECT',
    properties: {
      executive_summary: { type: 'STRING' },
      participants: { type: 'ARRAY', items: { type: 'STRING' } },
      stated_goals: { type: 'ARRAY', items: { type: 'STRING' } },
      technical_requirements: { type: 'ARRAY', items: { type: 'STRING' } },
      risks_and_blockers: { type: 'ARRAY', items: { type: 'STRING' } },
      action_items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            owner: { type: 'STRING' },
            task: { type: 'STRING' },
            priority: { type: 'STRING', enum: ['low', 'medium', 'high'] },
            due_hint: { type: 'STRING', nullable: true }
          },
          required: ['owner', 'task', 'priority']
        }
      },
      confidence_score: { type: 'NUMBER' }
    },
    required: [
      'executive_summary',
      'participants',
      'stated_goals',
      'technical_requirements',
      'risks_and_blockers',
      'action_items',
      'confidence_score'
    ]
  }
};
