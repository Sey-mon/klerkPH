import Link from 'next/link';
import { ArrowRight, CheckCircle2, Database, FileCheck2, HardDrive, Lock, ShieldAlert } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
      {/* Product Hero */}
      <section className="rounded-3xl border border-line bg-elevated p-8 shadow-sm sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
          <span>RA 10173 · RA 11976 (EOPT) · RA 11232 · RA 8792</span>
        </div>

        <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-ink sm:text-5xl">
          Philippine-Compliant Client Onboarding &amp; Multimodal Document Intelligence.
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-subtle">
          KlerkPH automates B2B client onboarding across a self-hosted <strong>n8n Queue Backbone</strong>,{' '}
          <strong>Supabase System of Record</strong>, <strong>5 TB Google Drive Vaults</strong>, and{' '}
          <strong>Gemini Multimodal AI</strong>—enforcing NPC Circular 2023-04 granular consent, BIR Form 2303
          14-digit TIN masking, Service Invoice checks, and SEC/DTI signatory authority verification out of the box.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/portal/klerkph_demo_maharlika_2026"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            Launch Client Onboarding Portal
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/ops"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-muted"
          >
            Open Internal Ops Console
          </Link>
          <Link
            href="/ops/cases/22222222-2222-4222-8222-222222222202"
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Inspect Flagged EOPT Case
          </Link>
        </div>
      </section>

      {/* Core Backbone Pillars */}
      <section aria-labelledby="pillars-heading" className="space-y-4">
        <h2 id="pillars-heading" className="text-lg font-bold tracking-tight text-ink">
          Enterprise Architecture Highlights
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-2xl border border-line bg-elevated p-5">
            <HardDrive className="h-5 w-5 text-brand" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">Zero-Blob 5 TB Drive Uploads</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-subtle">
              8 MiB (256 KiB-aligned) resumable uploads stream directly from browser to Google Drive—bypassing
              Cloudflare&apos;s 100 MB cap and n8n memory limits for 2 GB kickoff videos.
            </p>
          </article>

          <article className="rounded-2xl border border-line bg-elevated p-5">
            <Lock className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">NPC Circular 2023-04 Gate</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-subtle">
              Unchecked-by-default granular consent, 1-click AI opt-out routing to human reviewers, owner-only
              BIR/SPI vault folders, and deterministic TIN/PhilSys/SSS masking.
            </p>
          </article>

          <article className="rounded-2xl border border-line bg-elevated p-5">
            <FileCheck2 className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">10 PH Regulatory Rules</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-subtle">
              Automatically flags unsigned contracts, SEC signatory mismatches, &gt;5% budget variance, 12% VAT
              ambiguity, legacy &quot;Official Receipt&quot; clauses, and missing RA 10173 DPAs.
            </p>
          </article>

          <article className="rounded-2xl border border-line bg-elevated p-5">
            <Database className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-ink">FSM, Audit &amp; DLQ Replay</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-subtle">
              Postgres-enforced case FSM, RA 8792 SHA-256 deduplication, append-only audit logs, and centralized WF-09
              Dead-Letter Queue with 1-click Ops replay.
            </p>
          </article>
        </div>
      </section>

      {/* Quick Demo Walkthrough Links */}
      <section className="rounded-2xl border border-line bg-elevated p-6">
        <h2 className="text-sm font-semibold text-ink">Interactive Portfolio Demo Scenarios</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            href="/portal/klerkph_demo_maharlika_2026"
            className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-brand/50"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-ink">1. Happy Path Client Portal</p>
              <p className="mt-0.5 text-xs text-subtle">
                Maharlika Cloud Technologies, Inc. (12% VAT Corp, 14-digit TIN masked, Kickoff MP4 Brief).
              </p>
            </div>
          </Link>

          <Link
            href="/ops/cases/22222222-2222-4222-8222-222222222202"
            className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-brand/50"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-ink">2. HITL EOPT &amp; VAT Workbench</p>
              <p className="mt-0.5 text-xs text-subtle">
                Makati FinTech Ventures OPC — 5 PH compliance flags awaiting Account Manager decision.
              </p>
            </div>
          </Link>

          <Link
            href="/ops/dlq"
            className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-brand/50"
          >
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-ink">3. Dead-Letter Queue Replay</p>
              <p className="mt-0.5 text-xs text-subtle">
                Inspect SPI-scrubbed WF-09 error incidents and test Admin 1-Click Replay recovery.
              </p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
