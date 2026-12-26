import { z } from 'zod';
import {
  CONSENT_TYPES,
  DOC_TYPES,
  PH_ENTITY_TYPES,
  PH_VAT_STATUSES
} from './enums.js';

export const ProvisionCaseRequestSchema = z.object({
  legalName: z.string().min(2).max(200),
  tradeName: z.string().max(200).optional(),
  primaryDomain: z.string().min(3).max(120),
  entityType: z.enum(PH_ENTITY_TYPES),
  vatStatus: z.enum(PH_VAT_STATUSES).default('vat'),
  isExportClient: z.boolean().default(false),
  primaryContactName: z.string().min(2).max(160),
  primaryContactEmail: z.string().email(),
  expectedBudgetCentavos: z.number().int().positive(),
  currency: z.enum(['PHP', 'USD']).default('PHP'),
  vatInclusiveExpected: z.boolean().default(false),
  targetStartDate: z.string().optional(),
  assignedAmId: z.string().uuid().optional()
});

export type ProvisionCaseRequest = z.infer<typeof ProvisionCaseRequestSchema>;

export const ConsentSubmitRequestSchema = z.object({
  token: z.string().min(16),
  subjectName: z.string().min(2).max(160),
  subjectEmail: z.string().email(),
  policyVersion: z.string().min(2).max(40),
  consents: z.array(
    z.object({
      consentType: z.enum(CONSENT_TYPES),
      granted: z.boolean()
    })
  ).min(1)
});

export type ConsentSubmitRequest = z.infer<typeof ConsentSubmitRequestSchema>;

export const IntakeFormSubmitRequestSchema = z.object({
  token: z.string().min(16),
  legalName: z.string().min(2).max(200),
  tradeName: z.string().max(200).optional(),
  entityType: z.enum(PH_ENTITY_TYPES),
  vatStatus: z.enum(PH_VAT_STATUSES),
  expectedBudgetPhp: z.number().positive(),
  currency: z.enum(['PHP', 'USD']).default('PHP'),
  vatInclusiveExpected: z.boolean(),
  authorizedSignatoryName: z.string().min(2).max(160),
  authorizedSignatoryTitle: z.string().min(2).max(120),
  targetStartDate: z.string().optional()
});

export type IntakeFormSubmitRequest = z.infer<typeof IntakeFormSubmitRequestSchema>;

export const InitResumableUploadRequestSchema = z.object({
  caseId: z.string().uuid(),
  docType: z.enum(DOC_TYPES),
  originalFilename: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
  clientOrigin: z.string().url()
});

export type InitResumableUploadRequest = z.infer<typeof InitResumableUploadRequestSchema>;

export const IngestCompleteRequestSchema = z.object({
  caseId: z.string().uuid(),
  documentId: z.string().uuid(),
  driveFileId: z.string().min(5),
  sourceChannel: z.enum(['portal', 'gmail']).default('portal')
});

export type IngestCompleteRequest = z.infer<typeof IngestCompleteRequestSchema>;

export const AnalyzeDocumentRequestSchema = z.object({
  caseId: z.string().uuid(),
  documentId: z.string().uuid(),
  docType: z.enum(DOC_TYPES),
  driveFileId: z.string().min(5),
  driveAccessToken: z.string().min(10),
  expectedMimeType: z.string().min(3),
  expectedSizeBytes: z.number().int().positive(),
  caseContext: z.object({
    organizationLegalName: z.string(),
    entityType: z.enum(PH_ENTITY_TYPES),
    vatStatus: z.enum(PH_VAT_STATUSES),
    expectedBudgetAmount: z.number().nonnegative(),
    currency: z.enum(['PHP', 'USD']),
    isExportClient: z.boolean(),
    priorExtractions: z.record(z.unknown()).optional()
  })
});

export type AnalyzeDocumentRequest = z.infer<typeof AnalyzeDocumentRequestSchema>;

export const HitlResolveRequestSchema = z.object({
  reviewId: z.string().uuid(),
  caseId: z.string().uuid(),
  documentId: z.string().uuid(),
  decision: z.enum(['APPROVED', 'REVISION_REQUESTED', 'OVERRIDDEN']),
  decisionNotes: z.string().min(3).max(2000),
  reviewerId: z.string().uuid()
});

export type HitlResolveRequest = z.infer<typeof HitlResolveRequestSchema>;

export const DlqReplayRequestSchema = z.object({
  dlqJobId: z.string().uuid(),
  requestedBy: z.string().uuid()
});

export type DlqReplayRequest = z.infer<typeof DlqReplayRequestSchema>;
