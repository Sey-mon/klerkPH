import type {
  ComplianceFlagCode,
  DocType,
  FlagSeverity,
  PhEntityType,
  PhVatStatus
} from './enums.js';
import type {
  AnyDocumentExtraction,
  Bir2303Extraction,
  MsaSowExtraction,
  NdaDpaExtraction,
  SecDtiKybExtraction
} from './extractions.js';

export interface ComplianceFlag {
  code: ComplianceFlagCode;
  severity: FlagSeverity;
  statuteRef: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface CaseRuleContext {
  organizationLegalName: string;
  entityType: PhEntityType;
  vatStatus: PhVatStatus;
  expectedBudgetAmount: number;
  currency: 'PHP' | 'USD';
  isExportClient: boolean;
  priorExtractions?: {
    bir2303?: Bir2303Extraction;
    secDti?: SecDtiKybExtraction;
    ndaDpa?: NdaDpaExtraction;
    msaSow?: MsaSowExtraction;
  };
}

export interface ComplianceEvaluationResult {
  flags: ComplianceFlag[];
  highestSeverity: FlagSeverity | null;
  requiresHitl: boolean;
  autoApprovable: boolean;
}

const SEVERITY_RANK: Record<FlagSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

export function normalizeEntityName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[.,&/()-]/g, ' ')
    .replace(/\b(inc|incorporated|corp|corporation|opc|co|company|ltd|limited|llc|ph|philippines)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j] ?? 0;
  }
  return prev[n] ?? 0;
}

export function normalizedNameSimilarity(a: string, b: string): number {
  const na = normalizeEntityName(a);
  const nb = normalizeEntityName(b);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  const maxLen = Math.max(na.length, nb.length);
  return 1 - levenshteinDistance(na, nb) / maxLen;
}

function isPhilippinesJurisdiction(law: string | null): boolean {
  if (!law) return false;
  return /\b(philippines|philippine|republic of the philippines|metro manila|makati|taguig|cebu|davao|quezon city)\b/i.test(
    law
  );
}

/**
 * Deterministic Philippine Regulatory & Cross-Document Consistency Rules Engine.
 * Runs AFTER Gemini extraction and Zod validation to eliminate LLM arithmetic or
 * statutory reasoning hallucinations.
 */
export function evaluatePhComplianceRules(params: {
  docType: DocType;
  extraction: AnyDocumentExtraction;
  context: CaseRuleContext;
  minConfidence?: number;
}): ComplianceEvaluationResult {
  const flags: ComplianceFlag[] = [];
  const minConfidence = params.minConfidence ?? 0.85;
  const { docType, extraction, context } = params;

  // Rule 10: Low AI Confidence
  if (extraction.confidence_score < minConfidence) {
    flags.push({
      code: 'LOW_AI_CONFIDENCE',
      severity: 'medium',
      statuteRef: 'Internal QA / RA 8792',
      message: `AI extraction confidence (${(extraction.confidence_score * 100).toFixed(1)}%) is below threshold (${(minConfidence * 100).toFixed(0)}%).`,
      details: { confidence_score: extraction.confidence_score, threshold: minConfidence }
    });
  }

  if (docType === 'MSA_SOW') {
    const sow = extraction as MsaSowExtraction;

    // Rule 1: Missing Signature (RA 8792)
    if (!sow.signature_detected) {
      flags.push({
        code: 'MISSING_SIGNATURE',
        severity: 'high',
        statuteRef: 'RA 8792 (E-Commerce Act)',
        message: 'MSA/SOW does not contain a verifiable client signature.'
      });
    }

    // Rule 2: Authorized Signatory Cross-Check (RA 11232)
    const secDoc = context.priorExtractions?.secDti;
    if (
      sow.signature_detected &&
      sow.client_signer_name &&
      secDoc &&
      context.entityType !== 'sole_proprietorship' &&
      secDoc.authorized_signatories.length > 0
    ) {
      const matched = secDoc.authorized_signatories.some(
        (sig) => normalizedNameSimilarity(sig.full_name, sow.client_signer_name ?? '') >= 0.8
      );
      if (!matched) {
        flags.push({
          code: 'UNVERIFIED_SIGNATORY_AUTHORITY',
          severity: 'high',
          statuteRef: 'RA 11232 (Revised Corporation Code)',
          message: `Contract signer "${sow.client_signer_name}" does not match any authorized officer listed in SEC/Secretary's Certificate.`,
          details: {
            signer: sow.client_signer_name,
            authorized: secDoc.authorized_signatories.map((s) => s.full_name)
          }
        });
      }
    }

    // Rule 3: Budget Variance (> 5%)
    if (context.expectedBudgetAmount > 0) {
      const variance =
        Math.abs(sow.total_contract_value - context.expectedBudgetAmount) /
        context.expectedBudgetAmount;
      if (variance > 0.05) {
        flags.push({
          code: 'BUDGET_MISMATCH',
          severity: 'high',
          statuteRef: 'Commercial Governance',
          message: `SOW value (${sow.currency} ${sow.total_contract_value.toLocaleString()}) deviates ${(variance * 100).toFixed(1)}% from expected intake budget (${context.currency} ${context.expectedBudgetAmount.toLocaleString()}).`,
          details: {
            sow_value: sow.total_contract_value,
            expected_value: context.expectedBudgetAmount,
            variance_pct: Number((variance * 100).toFixed(2))
          }
        });
      }
    }

    // Rule 4: 12% VAT Treatment Ambiguity (RA 11976 / NIRC)
    const effectiveVatStatus = context.priorExtractions?.bir2303?.tax_type ?? context.vatStatus;
    if (effectiveVatStatus === 'vat' && sow.vat_treatment === 'unspecified') {
      flags.push({
        code: 'VAT_TREATMENT_AMBIGUOUS',
        severity: 'high',
        statuteRef: 'RA 11976 / NIRC (12% VAT)',
        message:
          'Client is VAT-registered (12% VAT), but SOW fails to state whether the contract price is VAT-Inclusive or VAT-Exclusive.'
      });
    }

    // Rule 5: Outdated "Official Receipt" Wording (RA 11976 EOPT / RR 7-2024)
    if (sow.uses_outdated_or_term) {
      flags.push({
        code: 'EOPT_OR_TERMINOLOGY_WARNING',
        severity: 'medium',
        statuteRef: 'RA 11976 (EOPT Act) / RR No. 7-2024',
        message:
          'Contract references outdated "Official Receipt (OR)" wording. Under the EOPT Act, Service Invoices are the primary billing document for services.'
      });
    }

    // Rule 7: Missing RA 10173 DPA Clause
    const ndaHasDpa = context.priorExtractions?.ndaDpa?.ra10173_dpa_provisions_present ?? false;
    if (!sow.dpa_clause_present && !ndaHasDpa) {
      flags.push({
        code: 'MISSING_RA10173_DPA_CLAUSE',
        severity: 'high',
        statuteRef: 'RA 10173 (Data Privacy Act of 2012)',
        message:
          'Neither the MSA/SOW nor the NDA contains Data Processing / Data Sharing (RA 10173) provisions.'
      });
    }

    // Rule 8: Entity Legal Name Alignment
    const nameSim = normalizedNameSimilarity(sow.client_legal_name, context.organizationLegalName);
    if (nameSim < 0.8) {
      flags.push({
        code: 'ENTITY_NAME_MISMATCH',
        severity: 'high',
        statuteRef: 'BIR / SEC Alignment',
        message: `SOW legal entity "${sow.client_legal_name}" does not match onboarded organization "${context.organizationLegalName}".`,
        details: { similarity: Number(nameSim.toFixed(3)) }
      });
    }

    // Rule 9: Governing Law Check
    if (!context.isExportClient && sow.governing_law && !isPhilippinesJurisdiction(sow.governing_law)) {
      flags.push({
        code: 'NON_PH_GOVERNING_LAW',
        severity: 'medium',
        statuteRef: 'PH Commercial Legal Policy',
        message: `Governing law "${sow.governing_law}" is outside the Republic of the Philippines for a domestic engagement.`
      });
    }

    // Legal Red-Flag Clauses
    if (sow.red_flag_clauses.length > 0) {
      flags.push({
        code: 'RED_FLAG_CLAUSE',
        severity: 'high',
        statuteRef: 'Legal Risk Review',
        message: `Detected ${sow.red_flag_clauses.length} commercial/legal red-flag clause(s) requiring review.`,
        details: { clauses: sow.red_flag_clauses }
      });
    }
  }

  if (docType === 'NDA_DPA') {
    const nda = extraction as NdaDpaExtraction;
    if (!nda.signature_detected) {
      flags.push({
        code: 'MISSING_SIGNATURE',
        severity: 'high',
        statuteRef: 'RA 8792 (E-Commerce Act)',
        message: 'NDA/DPA does not contain a verifiable signature.'
      });
    }
    if (!nda.ra10173_dpa_provisions_present && !context.priorExtractions?.msaSow?.dpa_clause_present) {
      flags.push({
        code: 'MISSING_RA10173_DPA_CLAUSE',
        severity: 'high',
        statuteRef: 'RA 10173 (Data Privacy Act of 2012)',
        message: 'NDA/DPA omits mandatory RA 10173 Data Privacy / PIC-PIP provisions.'
      });
    }
    if (!context.isExportClient && nda.governing_law && !isPhilippinesJurisdiction(nda.governing_law)) {
      flags.push({
        code: 'NON_PH_GOVERNING_LAW',
        severity: 'medium',
        statuteRef: 'PH Commercial Legal Policy',
        message: `NDA governing law "${nda.governing_law}" is outside the Republic of the Philippines.`
      });
    }
    const secDoc = context.priorExtractions?.secDti;
    if (
      nda.signature_detected &&
      nda.signer_name &&
      secDoc &&
      context.entityType !== 'sole_proprietorship' &&
      secDoc.authorized_signatories.length > 0
    ) {
      const matched = secDoc.authorized_signatories.some(
        (sig) => normalizedNameSimilarity(sig.full_name, nda.signer_name ?? '') >= 0.8
      );
      if (!matched) {
        flags.push({
          code: 'UNVERIFIED_SIGNATORY_AUTHORITY',
          severity: 'high',
          statuteRef: 'RA 11232 (Revised Corporation Code)',
          message: `NDA signer "${nda.signer_name}" does not match any authorized officer listed in SEC/Secretary's Certificate.`
        });
      }
    }
  }

  if (docType === 'BIR_2303_COR') {
    const cor = extraction as Bir2303Extraction;
    // Rule 6: EOPT 5-Digit Branch Code Advisory
    if (!cor.tin_has_5_digit_branch) {
      flags.push({
        code: 'LEGACY_TIN_BRANCH_FORMAT',
        severity: 'low',
        statuteRef: 'RA 11976 (EOPT Act) / BIR 14-Digit TIN',
        message: `BIR 2303 displays legacy branch code "${cor.tin_branch_code}" instead of the 5-digit branch code (e.g., 00000). Verify invoice header alignment.`
      });
    }
    const nameSim = normalizedNameSimilarity(
      cor.registered_taxpayer_name,
      context.organizationLegalName
    );
    if (nameSim < 0.8) {
      flags.push({
        code: 'ENTITY_NAME_MISMATCH',
        severity: 'high',
        statuteRef: 'BIR Form 2303 Alignment',
        message: `BIR 2303 registered name "${cor.registered_taxpayer_name}" does not match organization "${context.organizationLegalName}".`,
        details: { similarity: Number(nameSim.toFixed(3)) }
      });
    }
  }

  if (docType === 'SEC_DTI_KYB') {
    const kyb = extraction as SecDtiKybExtraction;
    const nameSim = normalizedNameSimilarity(
      kyb.registered_legal_name,
      context.organizationLegalName
    );
    if (nameSim < 0.8) {
      flags.push({
        code: 'ENTITY_NAME_MISMATCH',
        severity: 'high',
        statuteRef: 'RA 11232 (SEC/DTI Alignment)',
        message: `${kyb.registration_authority} registered entity "${kyb.registered_legal_name}" does not match "${context.organizationLegalName}".`
      });
    }
  }

  let highestSeverity: FlagSeverity | null = null;
  for (const flag of flags) {
    if (!highestSeverity || SEVERITY_RANK[flag.severity] > SEVERITY_RANK[highestSeverity]) {
      highestSeverity = flag.severity;
    }
  }

  const requiresHitl = flags.some((f) => SEVERITY_RANK[f.severity] >= SEVERITY_RANK.medium);
  return {
    flags,
    highestSeverity,
    requiresHitl,
    autoApprovable: !requiresHitl
  };
}
