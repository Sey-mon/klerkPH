import type { CaseStatus, DocStatus, DocType, FlagSeverity, PhEntityType, PhVatStatus } from '@klerkph/contracts';

export function formatMoneyCentavos(centavos: number, currency: 'PHP' | 'USD' = 'PHP'): string {
  const amount = centavos / 100;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2
  }).format(amount);
}

export function formatPhtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso)) + ' PHT';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const ENTITY_TYPE_LABELS: Record<PhEntityType, string> = {
  domestic_corporation: 'Domestic Corporation (SEC)',
  opc: 'One Person Corporation (OPC)',
  partnership: 'Partnership (SEC)',
  sole_proprietorship: 'Sole Proprietorship (DTI)',
  foreign_branch: 'Foreign Branch / ROHQ'
};

export const VAT_STATUS_LABELS: Record<PhVatStatus, string> = {
  vat: '12% VAT Registered',
  non_vat_percentage: 'Non-VAT (Percentage Tax)',
  zero_rated: '0% VAT (Zero-Rated Export)',
  exempt: 'VAT Exempt'
};

export const DOC_TYPE_META: Record<
  DocType,
  { label: string; statuteHint: string; confidential: boolean; accept: string }
> = {
  BIR_2303_COR: {
    label: 'BIR Form 2303 (Certificate of Registration)',
    statuteHint: 'RA 11976 EOPT — 14-digit TIN + VAT status (Isolated in Confidential Vault)',
    confidential: true,
    accept: '.pdf,.png,.jpg,.jpeg'
  },
  SEC_DTI_KYB: {
    label: 'SEC Certificate + GIS / Secretary’s Cert (or DTI)',
    statuteHint: 'RA 11232 KYB — Verifies corporate registration & authorized signatories',
    confidential: true,
    accept: '.pdf,.png,.jpg,.jpeg'
  },
  MSA_SOW: {
    label: 'Signed MSA / Statement of Work (SOW)',
    statuteHint: 'RA 8792 & RA 11976 — Checks signature, VAT treatment, budget & Service Invoice wording',
    confidential: false,
    accept: '.pdf'
  },
  NDA_DPA: {
    label: 'Signed NDA & RA 10173 Data Processing Agreement',
    statuteHint: 'RA 10173 DPA — Checks PIC/PIP privacy clauses & governing law',
    confidential: false,
    accept: '.pdf'
  },
  BRAND_GUIDE: {
    label: 'Brand Guidelines PDF',
    statuteHint: 'Optional — Extracts hex palette, typography & brand tone automatically',
    confidential: false,
    accept: '.pdf'
  },
  BRAND_ASSETS_ZIP: {
    label: 'Brand Asset Package (.zip / High-Res Media)',
    statuteHint: 'Direct 8 MiB chunked upload up to 2 GB into 5 TB Google Drive',
    confidential: false,
    accept: '.zip,.png,.jpg,.jpeg,.svg'
  },
  KICKOFF_MEDIA: {
    label: 'Kickoff Meeting Recording (.mp4 / .wav / .mp3)',
    statuteHint: 'Gemini Multimodal AI generates a Kickoff Intelligence Brief Google Doc',
    confidential: false,
    accept: '.mp4,.mov,.webm,.mp3,.wav,.m4a'
  }
};

export function caseStatusBadgeClass(status: CaseStatus): string {
  switch (status) {
    case 'ACTIVE_CLIENT':
    case 'APPROVED':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'HITL_REVIEW':
    case 'ACTION_REQUIRED':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'REJECTED':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'VALIDATING':
    case 'INTAKE_IN_PROGRESS':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  }
}

export function docStatusBadgeClass(status: DocStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'FLAGGED':
    case 'MANUAL_REVIEW_OPT_OUT':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'REJECTED':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'PROCESSING':
    case 'UPLOADED':
    case 'EXTRACTED':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  }
}

export function severityBadgeClass(sev: FlagSeverity): string {
  switch (sev) {
    case 'critical':
    case 'high':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'medium':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  }
}
