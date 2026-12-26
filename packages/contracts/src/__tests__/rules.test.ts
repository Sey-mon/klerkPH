import { describe, expect, it } from 'vitest';
import { evaluatePhComplianceRules, normalizedNameSimilarity } from '../rules.js';
import type {
  Bir2303Extraction,
  MsaSowExtraction,
  SecDtiKybExtraction
} from '../extractions.js';

describe('@klerkph/contracts Philippine Regulatory & Cross-Validation Rules', () => {
  const baseSec: SecDtiKybExtraction = {
    registration_authority: 'SEC',
    entity_type: 'domestic_corporation',
    registered_legal_name: 'Maharlika Cloud Technologies, Inc.',
    registration_number: 'CS2021004512',
    date_registered: '2021-03-15',
    authorized_signatories: [
      { full_name: 'Maria Clara Santos', title: 'President & CEO', authority_scope: 'All commercial contracts' }
    ],
    principal_office_address: 'BGC, Taguig City, Metro Manila',
    confidence_score: 0.96
  };

  const baseBir: Bir2303Extraction = {
    registered_taxpayer_name: 'MAHARLIKA CLOUD TECHNOLOGIES INC',
    trade_name: 'Maharlika Cloud',
    tin_masked: '***-***-789-00000',
    tin_branch_code: '00000',
    tin_has_5_digit_branch: true,
    rdo_code: '044',
    registered_address: 'BGC, Taguig City',
    tax_type: 'vat',
    registration_date: '2021-04-01',
    line_of_business: 'Information Technology Services',
    ewt_agent_status: true,
    confidence_score: 0.95
  };

  const baseSow: MsaSowExtraction = {
    client_legal_name: 'Maharlika Cloud Technologies, Inc.',
    agency_legal_name: null,
    project_title: 'ERP & Automation Modernization',
    deliverables: ['Workflow Engine', 'Portal'],
    milestones: [{ name: 'Kickoff', due_date: '2027-01-15', amount: 240000 }],
    total_contract_value: 480000,
    currency: 'PHP',
    vat_treatment: 'vat_exclusive_12',
    ewt_applicable: true,
    ewt_rate_percent: 2,
    uses_outdated_or_term: false,
    dpa_clause_present: true,
    governing_law: 'Republic of the Philippines',
    payment_terms: 'Net 15 upon Service Invoice',
    start_date: '2027-01-10',
    end_date: '2027-04-10',
    signature_detected: true,
    client_signer_name: 'Maria Clara Santos',
    client_signer_title: 'President & CEO',
    client_signed_date: '2026-12-20',
    red_flag_clauses: [],
    confidence_score: 0.94
  };

  it('normalizes PH corporate suffixes cleanly when comparing entity names', () => {
    expect(
      normalizedNameSimilarity('Maharlika Cloud Technologies, Inc.', 'MAHARLIKA CLOUD TECHNOLOGIES CORP.')
    ).toBe(1);
  });

  it('auto-approves a fully compliant PH Happy Path SOW', () => {
    const result = evaluatePhComplianceRules({
      docType: 'MSA_SOW',
      extraction: baseSow,
      context: {
        organizationLegalName: 'Maharlika Cloud Technologies, Inc.',
        entityType: 'domestic_corporation',
        vatStatus: 'vat',
        expectedBudgetAmount: 480000,
        currency: 'PHP',
        isExportClient: false,
        priorExtractions: { bir2303: baseBir, secDti: baseSec }
      }
    });

    expect(result.flags).toHaveLength(0);
    expect(result.requiresHitl).toBe(false);
    expect(result.autoApprovable).toBe(true);
  });

  it('flags RA 8792 missing signature, RA 11232 unverified signatory, EOPT OR term, VAT ambiguity, budget variance & RA 10173 DPA gap', () => {
    const riskySow: MsaSowExtraction = {
      ...baseSow,
      total_contract_value: 620000,
      vat_treatment: 'unspecified',
      uses_outdated_or_term: true,
      dpa_clause_present: false,
      governing_law: 'State of Delaware, USA',
      signature_detected: true,
      client_signer_name: 'Juan Dela Cruz', // Not on Secretary's Cert!
      confidence_score: 0.78
    };

    const result = evaluatePhComplianceRules({
      docType: 'MSA_SOW',
      extraction: riskySow,
      context: {
        organizationLegalName: 'Maharlika Cloud Technologies, Inc.',
        entityType: 'domestic_corporation',
        vatStatus: 'vat',
        expectedBudgetAmount: 480000,
        currency: 'PHP',
        isExportClient: false,
        priorExtractions: { bir2303: baseBir, secDti: baseSec }
      }
    });

    const codes = result.flags.map((f) => f.code);
    expect(codes).toContain('UNVERIFIED_SIGNATORY_AUTHORITY');
    expect(codes).toContain('BUDGET_MISMATCH');
    expect(codes).toContain('VAT_TREATMENT_AMBIGUOUS');
    expect(codes).toContain('EOPT_OR_TERMINOLOGY_WARNING');
    expect(codes).toContain('MISSING_RA10173_DPA_CLAUSE');
    expect(codes).toContain('NON_PH_GOVERNING_LAW');
    expect(codes).toContain('LOW_AI_CONFIDENCE');
    expect(result.requiresHitl).toBe(true);
    expect(result.highestSeverity).toBe('high');
  });

  it('flags legacy 3-digit BIR branch code as low advisory without blocking auto-approval alone', () => {
    const legacyBir: Bir2303Extraction = {
      ...baseBir,
      tin_branch_code: '000',
      tin_has_5_digit_branch: false
    };

    const result = evaluatePhComplianceRules({
      docType: 'BIR_2303_COR',
      extraction: legacyBir,
      context: {
        organizationLegalName: 'Maharlika Cloud Technologies, Inc.',
        entityType: 'domestic_corporation',
        vatStatus: 'vat',
        expectedBudgetAmount: 480000,
        currency: 'PHP',
        isExportClient: false
      }
    });

    expect(result.flags.map((f) => f.code)).toEqual(['LEGACY_TIN_BRANCH_FORMAT']);
    expect(result.highestSeverity).toBe('low');
    expect(result.requiresHitl).toBe(false);
  });
});
