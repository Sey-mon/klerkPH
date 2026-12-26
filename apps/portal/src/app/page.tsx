import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  HardDrive,
  Lock,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { SectionHeader } from '@/components/SectionHeader';
import { InteractivePipelineTour } from '@/components/InteractivePipelineTour';

const PH_STATUTES = [
  {
    code: 'RA 10173 · NPC Circular 2023-04',
    title: 'Data Privacy Act of 2012 & Granular Consent Guidelines',
    body: 'KlerkPH never pre-ticks consent checkboxes. Clients separately authorize Contractual Onboarding vs. Optional Gemini AI processing, can withdraw AI consent in 1 click (cleanly routing files to manual review), and every government ID (BIR TIN, PhilSys PSN, SSS, PhilHealth, Pag-IBIG) is isolated in an owner-only Drive folder and masked before database or spreadsheet indexing.'
  },
  {
    code: 'RA 11976 · RR No. 7-2024 & 6-2026',
    title: 'Ease of Paying Taxes (EOPT) Act & BIR Form 2303 Intelligence',
    body: 'Extracts and validates 14-digit BIR TINs (9-digit base + 5-digit branch code), flags legacy 3-digit branch codes, enforces 12% VAT-Inclusive vs. VAT-Exclusive clarity on SOWs for VAT-registered clients, tracks Expanded Withholding Tax (BIR Form 2307), and flags outdated "Official Receipt (OR)" wording in favor of Service Invoices.'
  },
  {
    code: 'RA 11232',
    title: 'Revised Corporation Code & Authorized Signatory KYB',
    body: 'Ingests SEC Certificates of Incorporation, GIS filings, Corporate Secretary’s Certificates, or DTI Business Name Certificates, and deterministically cross-checks whether the MSA/SOW/NDA signer matches an authorized corporate officer.'
  },
  {
    code: 'RA 8792 · A.M. No. 01-7-01-SC',
    title: 'Electronic Commerce Act & Electronic Evidence Integrity',
    body: 'Computes streaming SHA-256 cryptographic hashes on every uploaded file, maintains append-only Asia/Manila audit logs with correlation IDs, detects missing client signatures, and validates Philippine governing law for domestic engagements.'
  }
];

const VISUAL_PILLARS = [
  {
    src: '/images/portal-vault-banner.jpg',
    alt: 'Minimalist 3D illustration of frosted glass data blocks streaming along a cobalt rail into a dark slate modular cloud vault with an emerald locked compartment',
    badge: '5 TB Google Drive · WF-02',
    title: 'Zero-Blob Direct-to-Drive Vaults',
    body: '8 MiB (256 KiB-aligned) resumable uploads stream straight from client browsers into owner-isolated Drive folders—handling 2 GB brand kits and 4K kickoff recordings without touching proxy memory.',
    icon: HardDrive,
    width: 1280,
    height: 720
  },
  {
    src: '/images/ai-multimodal-engine.jpg',
    alt: 'Minimalist 3D optical prism illustration transforming raw paper documents and audio waveforms into neatly aligned emerald-accented structured data cubes',
    badge: 'Gemini File API · O(1) RAM',
    title: 'Multimodal Document & Media Intelligence',
    body: 'Our private ai-worker streams PDFs and kickoff recordings straight to Gemini with strict JSON schemas, masks Philippine SPI deterministically, generates Kickoff Brief Google Docs, and purges temporary AI copies immediately.',
    icon: FileCheck2,
    width: 1200,
    height: 900
  },
  {
    src: '/images/ops-shield-resilience.jpg',
    alt: 'Minimalist 3D architectural shield interlocked with a frosted cobalt ring and three balanced emerald spheres representing Philippine regulatory governance and zero-loss recovery',
    badge: 'RA 10173 · FSM · WF-09 DLQ',
    title: 'Philippine Compliance & Self-Healing Recovery',
    body: '10 deterministic Philippine statutory checks, NPC Circular 2023-04 non-pre-ticked consent gates, Postgres-enforced case state transitions, and a centralized Dead-Letter Queue with 1-Click Replay.',
    icon: Lock,
    width: 1200,
    height: 900
  }
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:space-y-20 sm:px-6 sm:py-16">
      {/* Topic 00 — Split Editorial Hero Banner with LCP Visual */}
      <section className="klerk-reveal klerk-hero-grid relative overflow-hidden rounded-3xl border border-line bg-elevated p-7 shadow-sm sm:p-10 lg:p-12">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3.5 py-1 text-xs font-semibold text-brand">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>RA 10173 · RA 11976 (EOPT) · RA 11232 · RA 8792</span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.1]">
              Philippine-Compliant Client Onboarding &amp; Document Intelligence.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-subtle">
              KlerkPH orchestrates B2B onboarding across a self-hosted{' '}
              <strong className="text-ink">n8n Queue Backbone</strong>,{' '}
              <strong className="text-ink">Supabase System of Record</strong>,{' '}
              <strong className="text-ink">5 TB Google Drive Vaults</strong>, and{' '}
              <strong className="text-ink">Gemini Multimodal AI</strong>—built natively around Philippine tax, corporate
              KYB, and data privacy standards.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/portal/klerkph_demo_maharlika_2026"
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
              >
                Launch Client Portal
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/ops"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-muted"
              >
                Open Ops Console
              </Link>
              <Link
                href="/ops/cases/22222222-2222-4222-8222-222222222202"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Inspect Flagged Case
              </Link>
            </div>
          </div>

          {/* LCP Hero Editorial Sculpture */}
          <div className="lg:col-span-5">
            <figure className="group relative overflow-hidden rounded-2xl border border-line bg-surface shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-compliance-vault.jpg"
                alt="Isometric frosted-glass compliance document layers floating above a matte-slate vault pedestal with an emerald verification orb"
                width={1200}
                height={900}
                fetchPriority="high"
                decoding="async"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] dark:brightness-95"
              />
              <figcaption className="flex items-center justify-between gap-2 border-t border-line bg-elevated/90 px-4 py-2.5 text-[11px] font-medium text-subtle backdrop-blur-sm">
                <span className="font-mono font-semibold text-ink">Verified Document Prism</span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Zero-SPI Architecture
                </span>
              </figcaption>
            </figure>
          </div>
        </div>

        <dl className="mt-10 grid gap-4 border-t border-line pt-8 sm:grid-cols-3">
          <div>
            <dt className="font-mono text-[11px] font-semibold uppercase tracking-wider text-subtle">
              Active Onboarding Effort
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-ink">&lt; 15 mins</dd>
            <p className="mt-0.5 text-xs text-subtle">Down from 3.5–6 hrs of manual PDF checking</p>
          </div>
          <div>
            <dt className="font-mono text-[11px] font-semibold uppercase tracking-wider text-subtle">
              Direct-to-Drive Ceiling
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-ink">2 GB / file</dd>
            <p className="mt-0.5 text-xs text-subtle">8 MiB chunks straight to 5 TB Google Drive</p>
          </div>
          <div>
            <dt className="font-mono text-[11px] font-semibold uppercase tracking-wider text-subtle">
              Automated PH Rules
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-ink">10 checks</dd>
            <p className="mt-0.5 text-xs text-subtle">Deterministic validation after Gemini extraction</p>
          </div>
        </dl>
      </section>

      {/* Topic 01 — Interactive 6-Stage End-to-End Pipeline Walkthrough */}
      <section aria-labelledby="pipeline-tour-heading" className="space-y-8">
        <SectionHeader
          step="01"
          eyebrow="Interactive Walkthrough"
          id="pipeline-tour-heading"
          title="How KlerkPH Automates Every Stage"
          description="Click any stage below to inspect the exact workflow, Philippine statutory control, and architectural guarantee running under the hood."
        />
        <InteractivePipelineTour />
      </section>

      {/* Topic 02 — Visual Architecture Pillars */}
      <section aria-labelledby="pillars-heading" className="space-y-8">
        <SectionHeader
          step="02"
          eyebrow="System Architecture"
          id="pillars-heading"
          title="Built Like an Enterprise Platform"
          description="Strict data-plane separation, O(1)-memory streaming for multi-GB media, and defense-in-depth Philippine privacy controls."
        />

        <div className="grid gap-6 lg:grid-cols-3">
          {VISUAL_PILLARS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                style={{ '--stagger-delay': `${idx * 70}ms` } as React.CSSProperties}
                className="klerk-reveal klerk-card-interactive group flex flex-col overflow-hidden rounded-2xl border border-line bg-elevated"
              >
                <div className="relative overflow-hidden border-b border-line bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.alt}
                    width={item.width}
                    height={item.height}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04] dark:brightness-95"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-brand/10 px-2 py-0.5 font-mono text-[11px] font-bold text-brand">
                      {item.badge}
                    </span>
                    <Icon className="h-4 w-4 text-subtle" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-bold tracking-tight text-ink">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-subtle">{item.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Topic 03 — Philippine Statutory Alignment Accordion */}
      <section aria-labelledby="ph-law-heading" className="space-y-8">
        <SectionHeader
          step="03"
          eyebrow="Philippine Regulatory Alignment"
          id="ph-law-heading"
          title="Engineered Around Philippine Laws &amp; Standards"
          description="Expand any statute below to see how KlerkPH enforces Philippine legal, tax, and privacy obligations automatically."
        />

        <div className="space-y-3">
          {PH_STATUTES.map((law, index) => (
            <details key={law.code} className="klerk-accordion" open={index === 0}>
              <summary>
                <span className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded bg-brand/10 px-2 py-0.5 font-mono text-[11px] font-bold text-brand">
                    {law.code}
                  </span>
                  <span>{law.title}</span>
                </span>
              </summary>
              <div className="border-t border-line px-5 py-4 text-sm leading-relaxed text-subtle">
                {law.body}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Topic 04 — Live Application Surfaces */}
      <section aria-labelledby="surfaces-heading" className="space-y-8 pb-6">
        <SectionHeader
          step="04"
          eyebrow="Explore Live Surfaces"
          id="surfaces-heading"
          title="Jump Into Any Interactive Workspace"
          description="Every route below reads directly from your connected Supabase Cloud database with real-time compliance controls."
        />

        <div className="grid gap-5 sm:grid-cols-3">
          <Link
            href="/portal/klerkph_demo_maharlika_2026"
            className="klerk-card-interactive group flex flex-col justify-between gap-4 rounded-2xl border border-line bg-elevated p-6"
          >
            <div>
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h3 className="mt-4 text-base font-bold text-ink">Client Onboarding Portal</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-subtle">
                Maharlika Cloud Technologies, Inc. — NPC 2023-04 Consent Center, PH Intake, and 8 MiB Direct-to-Drive
                Uploader.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-transform group-hover:translate-x-0.5">
              Open Client Portal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            href="/ops/cases/22222222-2222-4222-8222-222222222202"
            className="klerk-card-interactive group flex flex-col justify-between gap-4 rounded-2xl border border-line bg-elevated p-6"
          >
            <div>
              <ShieldAlert className="h-6 w-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h3 className="mt-4 text-base font-bold text-ink">HITL Compliance Workbench</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-subtle">
                Makati FinTech Ventures OPC — Inspect flagged EOPT/VAT/DPA compliance findings and trigger Gmail
                revision requests.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-transform group-hover:translate-x-0.5">
              Open Case Workbench <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            href="/ops/dlq"
            className="klerk-card-interactive group flex flex-col justify-between gap-4 rounded-2xl border border-line bg-elevated p-6"
          >
            <div>
              <Database className="h-6 w-6 text-brand" aria-hidden="true" />
              <h3 className="mt-4 text-base font-bold text-ink">Dead-Letter Queue Replay</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-subtle">
                Inspect SPI-scrubbed WF-09 error payloads, correlation IDs, and trigger Admin 1-Click Replay recovery.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition-transform group-hover:translate-x-0.5">
              Open DLQ Console <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
