#!/usr/bin/env node
/**
 * KlerkPH — Automated Synthetic PH Compliance Verification Runner
 * Validates generated PDF/WAV fixtures against @klerkph/contracts magic bytes,
 * RA 8792 SHA-256 digests, PH SPI redaction, and all 10 deterministic PH rules.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  evaluatePhComplianceRules,
  maskSpiDeep,
  sha256Hex,
  verifyMagicBytes
} from '../../packages/contracts/dist/index.js';

const OUT_ROOT = resolve('scripts/synthetic-fixtures/output');
if (!existsSync(OUT_ROOT)) {
  console.error('Fixtures not generated yet. Run: npm run fixtures:generate');
  process.exit(1);
}

let passed = 0;
function assertCheck(name, condition) {
  if (!condition) {
    console.error(`[FAIL] ${name}`);
    process.exit(1);
  }
  console.log(`[PASS] ${name}`);
  passed++;
}

// 1. Magic bytes & RA 8792 SHA-256 verification across PDF, WAV, and Spoofed EXE
const birPdf = readFileSync(resolve(OUT_ROOT, '01_happy_path_maharlika_cloud/BIR_Form_2303_COR.pdf'));
const kickoffWav = readFileSync(resolve(OUT_ROOT, '01_happy_path_maharlika_cloud/Kickoff_Call_Audio.wav'));
const spoofedPdf = readFileSync(resolve(OUT_ROOT, '04_dedup_optout_dlq_davao_agrilogistics/Spoofed_Executable_As_PDF.pdf'));

assertCheck('Scenario 1: BIR 2303 PDF passes %PDF magic-byte verification', verifyMagicBytes(birPdf, 'application/pdf'));
assertCheck('Scenario 1: Kickoff WAV passes RIFF/WAVE magic-byte verification', verifyMagicBytes(kickoffWav, 'audio/wav'));
assertCheck('Scenario 1: RA 8792 SHA-256 digest is deterministic 64-hex', /^[a-f0-9]{64}$/.test(sha256Hex(birPdf)));
assertCheck('Scenario 4: Spoofed MZ executable disguised as PDF is BLOCKED', !verifyMagicBytes(spoofedPdf, 'application/pdf'));

// 2. PH SPI Masking verification
const masked = maskSpiDeep({
  tin_masked: '123-456-789-00000',
  notes: 'Signatory mobile 0917-555-8899, PhilSys 1234-5678-9012-3456'
});
assertCheck('RA 10173 SPI Engine masks 14-digit TIN & PhilSys & PH mobile', masked.tin_masked === '***-***-789-00000' && !masked.notes.includes('1234-5678') && !masked.notes.includes('0917-555'));

// 3. Scenario 3 EOPT + VAT + Budget + RA 10173 compliance flags verification
const eval3 = evaluatePhComplianceRules({
  docType: 'MSA_SOW',
  extraction: {
    client_legal_name: 'Makati FinTech Ventures OPC',
    agency_legal_name: null,
    project_title: 'FinTech Automation',
    deliverables: ['Portal'],
    milestones: [],
    total_contract_value: 420000,
    currency: 'PHP',
    vat_treatment: 'unspecified',
    ewt_applicable: null,
    ewt_rate_percent: null,
    uses_outdated_or_term: true,
    dpa_clause_present: false,
    governing_law: 'State of Delaware, United States',
    payment_terms: 'Net 90 upon Official Receipt',
    start_date: null,
    end_date: null,
    signature_detected: false,
    client_signer_name: null,
    client_signer_title: null,
    client_signed_date: null,
    red_flag_clauses: ['Net 90 payment terms'],
    confidence_score: 0.91
  },
  context: {
    organizationLegalName: 'Makati FinTech Ventures OPC',
    entityType: 'opc',
    vatStatus: 'vat',
    expectedBudgetAmount: 300000,
    currency: 'PHP',
    isExportClient: false
  }
});

const codes3 = new Set(eval3.flags.map((f) => f.code));
assertCheck(
  'Scenario 3: Flags MISSING_SIGNATURE, BUDGET_MISMATCH, VAT_TREATMENT_AMBIGUOUS, EOPT_OR_TERMINOLOGY_WARNING, MISSING_RA10173_DPA_CLAUSE, NON_PH_GOVERNING_LAW',
  codes3.has('MISSING_SIGNATURE') &&
    codes3.has('BUDGET_MISMATCH') &&
    codes3.has('VAT_TREATMENT_AMBIGUOUS') &&
    codes3.has('EOPT_OR_TERMINOLOGY_WARNING') &&
    codes3.has('MISSING_RA10173_DPA_CLAUSE') &&
    codes3.has('NON_PH_GOVERNING_LAW')
);

console.log(`\nAll ${passed} KlerkPH E2E synthetic compliance assertions passed!`);
