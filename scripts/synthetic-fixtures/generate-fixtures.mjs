#!/usr/bin/env node
/**
 * KlerkPH — Synthetic Philippine Client Fixture Generator (Zero Real SPI)
 * Generates 4 canonical PH compliance test packets (valid PDF 1.4 & PCM WAV)
 * into `scripts/synthetic-fixtures/output/` (gitignored).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT_ROOT = resolve('scripts/synthetic-fixtures/output');

function escapePdfText(line) {
  return line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Builds a minimal, standards-compliant PDF 1.4 document with readable text lines
 * so both PDF viewers and Gemini PDF ingestion parse every field cleanly.
 */
function buildSimplePdf(title, lines) {
  const textOps = [
    'BT',
    '/F1 14 Tf',
    '50 760 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 10 Tf',
    '0 -24 Td',
    ...lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, '0 -15 Td']),
    'ET'
  ].join('\n');

  const streamBuf = Buffer.from(textOps, 'utf8');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamBuf.byteLength} >>\nstream\n${textOps}\nendstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

/**
 * Generates a valid 2-second 8 kHz 16-bit mono PCM WAV tone (passes RIFF/WAVE magic bytes).
 */
function buildSyntheticWav(seconds = 2) {
  const sampleRate = 8000;
  const numSamples = sampleRate * seconds;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 6000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

const scenarios = [
  {
    dir: '01_happy_path_maharlika_cloud',
    files: [
      {
        name: 'BIR_Form_2303_COR.pdf',
        content: buildSimplePdf('REPUBLIC OF THE PHILIPPINES - BIR FORM 2303 (SYNTHETIC TEST)', [
          'Certificate of Registration (COR) - SYNTHETIC DEMO FIXTURE ONLY',
          'Registered Taxpayer Name: MAHARLIKA CLOUD TECHNOLOGIES, INC.',
          'Trade Name: Maharlika Cloud',
          'TIN: 123-456-789-00000 (14-Digit EOPT Branch Code: 00000)',
          'RDO Code: 044 - Taguig-Pateros',
          'Registered Address: High Street South, BGC, Taguig City, Metro Manila',
          'Registered Tax Types: Value-Added Tax (12% VAT), Withholding Tax - Expanded (WE)',
          'Line of Business: Computer Programming and Automation Services'
        ])
      },
      {
        name: 'SEC_Secretary_Certificate.pdf',
        content: buildSimplePdf('SEC REGISTRATION & SECRETARY CERTIFICATE (SYNTHETIC TEST)', [
          'Registration Authority: Securities and Exchange Commission (SEC)',
          'Entity Type: Domestic Stock Corporation (RA 11232)',
          'Corporate Name: Maharlika Cloud Technologies, Inc.',
          'SEC Reg. No.: CS2021004512 | Registered: 2021-03-15',
          'Authorized Signatory 1: Maria Clara Santos - President & CEO (Full Contracting Authority)',
          'Authorized Signatory 2: Jose Paolo Reyes - Chief Financial Officer'
        ])
      },
      {
        name: 'Signed_MSA_SOW.pdf',
        content: buildSimplePdf('MASTER SERVICES AGREEMENT & STATEMENT OF WORK (SYNTHETIC)', [
          'Client Legal Name: Maharlika Cloud Technologies, Inc.',
          'Project Title: Enterprise Automation & Document Intelligence Rollout',
          'Total Contract Value: PHP 480,000.00 (12% VAT-Exclusive)',
          'Invoicing & Tax: Billed via BIR-compliant Service Invoice per RA 11976 (EOPT Act).',
          'Expanded Withholding Tax (EWT): 2% creditable withholding via BIR Form 2307.',
          'Data Privacy: Parties execute Data Processing terms pursuant to RA 10173 (DPA of 2012).',
          'Governing Law: Laws of the Republic of the Philippines, venue in Taguig City.',
          'EXECUTED DIGITALLY (RA 8792): /s/ Maria Clara Santos | President & CEO | 2026-12-20'
        ])
      },
      {
        name: 'Signed_NDA_DPA.pdf',
        content: buildSimplePdf('MUTUAL NDA & RA 10173 DATA PROCESSING AGREEMENT (SYNTHETIC)', [
          'NDA Type: Mutual Confidentiality & Data Processing Agreement',
          'Parties: Maharlika Cloud Technologies, Inc. (PIC) and Service Provider (PIP)',
          'Compliance: Strictly adheres to Republic Act No. 10173 and NPC Circular No. 2023-04.',
          'Governing Law: Republic of the Philippines | Term: 3 Years',
          'SIGNED BY: /s/ Maria Clara Santos | President & CEO | 2026-12-20'
        ])
      },
      {
        name: 'Brand_Guidelines.pdf',
        content: buildSimplePdf('MAHARLIKA CLOUD BRAND GUIDELINES (SYNTHETIC)', [
          'Primary Palette: #2563EB (Cobalt), #0F172A (Deep Slate)',
          'Secondary Palette: #10B981 (Emerald), #F8FAFC (Cloud White)',
          'Typography: Plus Jakarta Sans, JetBrains Mono',
          'Tone of Voice: Clear, authoritative, engineering-led Philippine enterprise clarity.'
        ])
      },
      {
        name: 'Kickoff_Call_Audio.wav',
        content: buildSyntheticWav(2)
      }
    ]
  },
  {
    dir: '02_missing_sig_unverified_cebu_roasters',
    files: [
      {
        name: 'Unsigned_SOW_CebuRoasters.pdf',
        content: buildSimplePdf('STATEMENT OF WORK - DRAFT UNSIGNED (SYNTHETIC)', [
          'Client Legal Name: Cebu Craft Roasters Corp.',
          'Total Contract Value: PHP 350,000.00 (12% VAT-Exclusive)',
          'Billing: Service Invoice pursuant to RA 11976 (EOPT Act).',
          'Governing Law: Republic of the Philippines, Cebu City.',
          'Signature Block: ___________________________ (UNSIGNED - AWAITING SIGNATURE)'
        ])
      },
      {
        name: 'SEC_GIS_CebuRoasters.pdf',
        content: buildSimplePdf('SEC GENERAL INFORMATION SHEET (SYNTHETIC)', [
          'Entity: Cebu Craft Roasters Corp. | SEC Reg: CS201908821',
          'Authorized Officers: Elena Villanueva (President), Marco Tan (Treasurer)',
          'Note: Juan Dela Cruz is NOT an authorized corporate signatory.'
        ])
      }
    ]
  },
  {
    dir: '03_eopt_vat_budget_mismatch_makati_fintech',
    files: [
      {
        name: 'BIR_2303_LegacyBranch.pdf',
        content: buildSimplePdf('BIR FORM 2303 - LEGACY 3-DIGIT BRANCH (SYNTHETIC)', [
          'Registered Taxpayer Name: MAKATI FINTECH VENTURES OPC',
          'TIN: 456-789-321-000 (Legacy 3-digit branch code)',
          'RDO Code: 050 - South Makati | Tax Type: 12% VAT Registered'
        ])
      },
      {
        name: 'Risky_SOW_MakatiFinTech.pdf',
        content: buildSimplePdf('STATEMENT OF WORK - EOPT & VAT ISSUES (SYNTHETIC)', [
          'Client Legal Name: Makati FinTech Ventures OPC',
          'Total Contract Value: PHP 420,000.00 (VAT treatment NOT SPECIFIED)',
          'Payment Clause: Provider must issue an Official Receipt (OR) prior to Net 90 payment.',
          'Data Privacy: No RA 10173 DPA clause included.',
          'Governing Law: State of Delaware, United States',
          'Signature: [Blank]'
        ])
      }
    ]
  },
  {
    dir: '04_dedup_optout_dlq_davao_agrilogistics',
    files: [
      {
        name: 'DTI_Certificate_DavaoAgri.pdf',
        content: buildSimplePdf('DTI BUSINESS NAME CERTIFICATE (SYNTHETIC)', [
          'Authority: Department of Trade and Industry (DTI)',
          'Entity Type: Sole Proprietorship',
          'Business Name: Davao AgriLogistics Co.',
          'Owner: Mateo Bautista | Davao City, Philippines'
        ])
      },
      {
        name: 'Spoofed_Executable_As_PDF.pdf',
        content: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00])
      }
    ]
  }
];

mkdirSync(OUT_ROOT, { recursive: true });
let count = 0;
for (const scenario of scenarios) {
  const dirPath = join(OUT_ROOT, scenario.dir);
  mkdirSync(dirPath, { recursive: true });
  for (const file of scenario.files) {
    writeFileSync(join(dirPath, file.name), file.content);
    count++;
  }
  console.log(`[GENERATED] ${scenario.dir} (${scenario.files.length} files)`);
}
console.log(`\nSynthetic PH fixture suite ready: ${count} files written to ${OUT_ROOT}`);
