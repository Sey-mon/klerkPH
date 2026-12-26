'use client';

import { useState } from 'react';
import {
  FolderPlus,
  ShieldCheck,
  UploadCloud,
  Cpu,
  Scale,
  RefreshCw,
  ArrowRight
} from 'lucide-react';

const TOUR_STEPS = [
  {
    step: '01',
    workflow: 'WF-01',
    title: 'Vault Provisioning',
    icon: FolderPlus,
    statute: 'RA 10173 SPI Isolation',
    summary:
      'One click in Ops Console provisions a 6-folder client vault inside your 5 TB Google Drive, locks down 00_Confidential_BIR_and_SPI as owner-only, and dispatches a SHA-256 tokenized invite link via Gmail.',
    highlights: [
      'Generates unique client code (e.g., PH-1001) & normalized Drive folder tree',
      'Stores only SHA-256 token hash in Supabase — never plaintext invite tokens',
      'Appends immutable CASE_PROVISIONED audit record with correlation UUID'
    ]
  },
  {
    step: '02',
    workflow: 'NPC 2023-04',
    title: 'Granular Consent Gate',
    icon: ShieldCheck,
    statute: 'RA 10173 · NPC Circular 2023-04',
    summary:
      'Clients review a plain-language Philippine Data Privacy Notice with zero pre-ticked checkboxes, granting or opting out of automated Gemini AI analysis separately with 1-click withdrawal anytime.',
    highlights: [
      'Records immutable policy version, Asia/Manila timestamp & hashed IP in consent_records',
      'Honors AI opt-out cleanly by bypassing Gemini and routing straight to manual HITL review',
      'Zero passwords required — cryptographically scoped to a single onboarding case'
    ]
  },
  {
    step: '03',
    workflow: 'WF-02 / WF-03',
    title: 'Zero-Blob 5 TB Uploads',
    icon: UploadCloud,
    statute: 'RA 8792 Integrity',
    summary:
      'Browser streams 8 MiB (256 KiB-aligned) resumable chunks straight into Google Drive using a short-lived, origin-bound session URI minted by n8n — bypassing Cloudflare 100 MB caps and n8n RAM limits.',
    highlights: [
      'Handles 2 GB brand asset .zip kits & 4K kickoff recordings effortlessly',
      'Resumes cleanly on HTTP 308 Resume Incomplete if connection drops',
      'Parallel Gmail Intake Watcher (WF-04) handles <25 MB emailed attachments'
    ]
  },
  {
    step: '04',
    workflow: 'WF-05 + ai-worker',
    title: 'Streaming Gemini AI',
    icon: Cpu,
    statute: 'O(1) Memory · Ephemeral Hygiene',
    summary:
      'Private-network ai-worker streams Drive bytes directly into Gemini File API while computing RA 8792 SHA-256 and checking magic bytes — extracting strict JSON, masking PH SPI, and deleting temporary AI files immediately.',
    highlights: [
      'Blocks spoofed executables disguised as PDFs before ever calling Gemini',
      'Automatic 3x backoff retry + fallback from Primary to Fallback Gemini model',
      'Auto-generates formatted Kickoff Intelligence Brief Google Doc from recordings'
    ]
  },
  {
    step: '05',
    workflow: 'WF-06',
    title: '10 PH Rules & HITL',
    icon: Scale,
    statute: 'RA 11976 EOPT · RA 11232 KYB',
    summary:
      'Deterministic TypeScript rules catch unsigned contracts, SEC signatory mismatches, >5% budget variances, ambiguous 12% VAT treatment, outdated "Official Receipt" terms, and missing DPA clauses.',
    highlights: [
      'Clean passes (>=85% confidence, 0 flags) auto-approve with live completeness updates',
      'Flagged artifacts alert Ops via Slack/Discord + Gmail and open HITL review workbench',
      '1-click Request Revision dispatches exact statutory fix instructions to the client'
    ]
  },
  {
    step: '06',
    workflow: 'WF-07 / WF-09',
    title: 'Zero-SPI Sync & DLQ',
    icon: RefreshCw,
    statute: '72-Hr Breach Audit Readiness',
    summary:
      'Every state transition syncs idempotently to a Zero-SPI 3-tab Google Sheet Ops Dashboard while WF-09 captures any unhandled error into Supabase Dead-Letter Queue with 1-click Admin Replay.',
    highlights: [
      'Deterministic PH SPI scrubber masks BIR TIN, PhilSys PSN, SSS, PhilHealth & tokens',
      'Postgres FSM trigger blocks illegal state jumps across distributed workers',
      'Full correlation-ID traceability across Portal -> n8n -> ai-worker -> Supabase'
    ]
  }
] as const;

export function InteractivePipelineTour() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = TOUR_STEPS[activeIdx]!;
  const Icon = current.icon;

  return (
    <div className="space-y-6">
      {/* Interactive Horizontal Step Pills */}
      <div
        role="tablist"
        aria-label="KlerkPH 6-Stage Automation Pipeline"
        className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
      >
        {TOUR_STEPS.map((item, idx) => {
          const StepIcon = item.icon;
          const active = idx === activeIdx;
          return (
            <button
              key={item.step}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIdx(idx)}
              className={`flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                active
                  ? 'border-brand bg-brand/10 shadow-sm'
                  : 'border-line bg-elevated hover:border-brand/40 hover:bg-muted/60'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-bold ${
                    active ? 'text-brand' : 'text-subtle'
                  }`}
                >
                  {item.step}
                </span>
                <StepIcon
                  className={`h-4 w-4 ${active ? 'text-brand' : 'text-subtle'}`}
                  aria-hidden="true"
                />
              </div>
              <span className="text-xs font-semibold leading-snug text-ink">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Active Stage Detail Card */}
      <div
        key={current.step}
        role="tabpanel"
        className="klerk-reveal rounded-2xl border border-line bg-elevated p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div className="flex items-start gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-bold text-ink">
                  Stage {current.step} · {current.workflow}
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {current.statute}
                </span>
              </div>
              <h3 className="mt-2 text-lg font-bold tracking-tight text-ink">{current.title}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveIdx((prev) => (prev + 1) % TOUR_STEPS.length)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-muted"
          >
            Next Stage
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-5 max-w-3xl text-sm leading-relaxed text-subtle">{current.summary}</p>

        <ul className="mt-5 grid gap-3 sm:grid-cols-3">
          {current.highlights.map((pt) => (
            <li
              key={pt}
              className="rounded-xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-ink"
            >
              {pt}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
