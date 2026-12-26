'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  History
} from 'lucide-react';
import type { PortalCaseView } from '@/lib/demo-data';
import {
  caseStatusBadgeClass,
  docStatusBadgeClass,
  ENTITY_TYPE_LABELS,
  formatMoneyCentavos,
  formatPhtDateTime,
  severityBadgeClass,
  VAT_STATUS_LABELS
} from '@/lib/formatters';
import { SectionHeader } from './SectionHeader';
import { CopyButton } from './CopyButton';

type WorkbenchTab = 'extractions' | 'consents' | 'audit';

export function CaseHitlWorkbench({
  caseData,
  previewMode
}: {
  caseData: PortalCaseView;
  previewMode: boolean;
}) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('extractions');
  const [notes, setNotes] = useState(
    'Please upload a signed SOW reflecting 12% VAT-Exclusive pricing, Service Invoice terminology (RA 11976 EOPT), and RA 10173 DPA provisions.'
  );
  const [decisionStatus, setDecisionStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const openReview = caseData.hitlReviews.find((r) => r.status === 'OPEN');

  const handleResolve = async (decision: 'APPROVED' | 'REVISION_REQUESTED' | 'OVERRIDDEN') => {
    if (!openReview) return;
    setSubmitting(true);
    setDecisionStatus(null);
    try {
      const res = await fetch('/api/ops/hitl/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reviewId: openReview.id,
          caseId: caseData.id,
          documentId: openReview.documentId,
          decision,
          decisionNotes: notes,
          reviewerId: '00000000-0000-4000-8000-000000000001'
        })
      });
      const json = (await res.json()) as { simulated?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Failed to dispatch HITL resolution.');
      setDecisionStatus(
        json.simulated
          ? `Preview mode: Dispatched ${decision} decision via HMAC contract to WF-06.`
          : `Decision "${decision}" applied and synced cleanly.`
      );
    } catch (err) {
      setDecisionStatus((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 sm:py-12">
      {/* Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ops"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-subtle transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Pipeline
        </Link>
        {previewMode ? (
          <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
            Preview Mode
          </span>
        ) : null}
      </div>

      {/* Case Hero Summary with Multimodal AI Visual */}
      <section className="klerk-reveal klerk-hero-grid overflow-hidden rounded-3xl border border-line bg-elevated shadow-sm">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-8">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 font-mono text-xs font-bold text-ink">
                  {caseData.organization.clientCode}
                  <CopyButton value={caseData.organization.clientCode} label="Copy client code" />
                </span>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${caseStatusBadgeClass(caseData.status)}`}
                >
                  {caseData.status.replace(/_/g, ' ')}
                </span>
                <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-subtle">
                  {ENTITY_TYPE_LABELS[caseData.organization.entityType]}
                </span>
                <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-subtle">
                  {VAT_STATUS_LABELS[caseData.organization.vatStatus]}
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {caseData.organization.legalName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-subtle">
                <span className="inline-flex items-center gap-1.5">
                  Masked BIR TIN:
                  <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                    {caseData.organization.tinMasked ?? 'Pending BIR 2303'}
                  </code>
                  {caseData.organization.tinMasked ? (
                    <CopyButton value={caseData.organization.tinMasked} label="Copy masked BIR TIN" />
                  ) : null}
                </span>
                <span>
                  RDO: <code className="font-mono text-xs font-semibold text-ink">{caseData.organization.rdoCode ?? '—'}</code>
                </span>
                <span>
                  Expected Budget:{' '}
                  <strong className="font-mono text-ink">
                    {formatMoneyCentavos(caseData.expectedBudgetCentavos, caseData.currency)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {caseData.kickoffDocUrl ? (
                <a
                  href={caseData.kickoffDocUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Kickoff Brief (Google Doc)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
              {caseData.driveRootFolderId ? (
                <a
                  href={`https://drive.google.com/drive/folders/${caseData.driveRootFolderId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-muted"
                >
                  Open 5 TB Drive Vault
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="relative border-t border-line bg-surface lg:col-span-4 lg:border-l lg:border-t-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ai-multimodal-engine.jpg"
              alt="Optical prism transforming raw contracts and audio waveforms into verified structured compliance fields"
              width={1200}
              height={900}
              fetchPriority="high"
              decoding="async"
              className="h-full min-h-[200px] w-full object-cover dark:brightness-95"
            />
          </div>
        </div>
      </section>

      {/* Topic 01 — HITL Decision Workbench (when open review exists) */}
      {openReview ? (
        <section className="space-y-6">
          <SectionHeader
            step="01"
            eyebrow="Human-in-the-Loop Decision Gate · WF-06"
            title="Compliance Review Action Required"
            description="Resolve flagged Philippine legal, tax, or corporate authority findings below. Requesting a revision dispatches a targeted Gmail checklist directly to the client."
          />

          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/[0.06] p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <h3 className="text-sm font-bold text-ink">Active Statutory &amp; Consistency Flags</h3>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold uppercase ${severityBadgeClass(openReview.severity)}`}
              >
                {openReview.severity} severity
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {openReview.reasonCodes.map((code) => (
                <span
                  key={code}
                  className="rounded-lg border border-amber-500/30 bg-elevated px-2.5 py-1 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300"
                >
                  {code}
                </span>
              ))}
            </div>

            <div className="mt-5">
              <label htmlFor="hitl-notes" className="block text-xs font-semibold text-ink">
                Reviewer Decision Notes (emailed to client if Revision Requested)
              </label>
              <textarea
                id="hitl-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-line bg-elevated p-3.5 text-sm leading-relaxed text-ink"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResolve('REVISION_REQUESTED')}
                className="cursor-pointer rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-500/25 dark:text-amber-200"
              >
                Request Client Revision (Send Gmail)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResolve('OVERRIDDEN')}
                className="cursor-pointer rounded-xl border border-line bg-elevated px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-muted"
              >
                Override Advisory &amp; Approve
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResolve('APPROVED')}
                className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                Approve Artifact
              </button>
            </div>

            {decisionStatus ? (
              <p className="mt-4 rounded-xl border border-brand/30 bg-brand/10 px-3.5 py-2.5 text-xs font-medium text-ink">
                {decisionStatus}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Topic 02 — Interactive Tabbed Compliance Evidence Inspector */}
      <section className="space-y-6 pb-8">
        <SectionHeader
          step={openReview ? '02' : '01'}
          eyebrow="Compliance Evidence Inspector"
          title="Extractions, Consent Proofs &amp; Audit Ledger"
          description="Switch tabs to inspect SPI-masked Gemini extractions, NPC Circular 2023-04 consent proofs, or immutable RA 8792 event history."
          action={
            <div role="tablist" aria-label="Case Evidence Tabs" className="inline-flex rounded-xl border border-line bg-elevated p-1 text-xs">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'extractions'}
                onClick={() => setActiveTab('extractions')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  activeTab === 'extractions' ? 'bg-brand text-white' : 'text-subtle hover:text-ink'
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Extractions ({caseData.documents.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'consents'}
                onClick={() => setActiveTab('consents')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  activeTab === 'consents' ? 'bg-brand text-white' : 'text-subtle hover:text-ink'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Consent ({caseData.consents.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'audit'}
                onClick={() => setActiveTab('audit')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  activeTab === 'audit' ? 'bg-brand text-white' : 'text-subtle hover:text-ink'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Audit ({caseData.auditEvents.length})
              </button>
            </div>
          }
        />

        {activeTab === 'extractions' ? (
          <div key="tab-extractions" role="tabpanel" className="klerk-reveal grid gap-5 lg:grid-cols-2">
            {caseData.documents.length === 0 ? (
              <div className="rounded-2xl border border-line bg-elevated p-10 text-center text-sm text-subtle lg:col-span-2">
                No documents uploaded to this case yet.
              </div>
            ) : (
              caseData.documents.map((doc) => (
                <article
                  key={doc.id}
                  className="klerk-card-interactive flex flex-col justify-between gap-4 rounded-2xl border border-line bg-elevated p-6"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-brand/10 px-2 py-0.5 font-mono text-xs font-bold text-brand">
                            {doc.docType}
                          </span>
                          {doc.isConfidentialSpi ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Owner-Only SPI
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-ink">{doc.originalFilename}</h3>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${docStatusBadgeClass(doc.status)}`}
                      >
                        {doc.status}
                      </span>
                    </div>

                    {doc.latestExtraction ? (
                      <>
                        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs text-subtle">
                          <span>
                            Model: <code className="font-mono font-semibold text-ink">{doc.latestExtraction.modelUsed}</code>
                          </span>
                          <span>
                            Confidence:{' '}
                            <strong className="font-mono text-ink">
                              {(doc.latestExtraction.confidenceScore * 100).toFixed(1)}%
                            </strong>
                          </span>
                          <span>
                            Latency: <code className="font-mono">{doc.latestExtraction.processingMs} ms</code>
                          </span>
                        </div>

                        {doc.latestExtraction.validationFlags.length > 0 ? (
                          <ul className="space-y-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3.5 text-xs leading-relaxed">
                            {doc.latestExtraction.validationFlags.map((flag, idx) => (
                              <li key={`${flag.code}-${idx}`}>
                                <span className="font-mono font-semibold text-red-700 dark:text-red-300">
                                  {flag.code}
                                </span>{' '}
                                <span className="text-ink">— {flag.message}</span>{' '}
                                <span className="text-subtle">({flag.statuteRef})</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            All Philippine compliance rules passed cleanly.
                          </p>
                        )}

                        <details className="klerk-accordion">
                          <summary>Inspect SPI-Masked Extraction JSON</summary>
                          <div className="border-t border-line p-3.5">
                            <div className="mb-2 flex justify-end">
                              <CopyButton
                                value={JSON.stringify(doc.latestExtraction.extractedPayload, null, 2)}
                                label={`Copy JSON extraction for ${doc.originalFilename}`}
                                compact={false}
                              />
                            </div>
                            <pre className="max-h-60 overflow-auto rounded-lg bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink">
                              {JSON.stringify(doc.latestExtraction.extractedPayload, null, 2)}
                            </pre>
                          </div>
                        </details>
                      </>
                    ) : (
                      <p className="text-xs text-subtle">Awaiting AI extraction or routed for manual human review.</p>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        ) : null}

        {activeTab === 'consents' ? (
          <div key="tab-consents" role="tabpanel" className="klerk-reveal rounded-2xl border border-line bg-elevated p-6">
            <ul className="space-y-3 text-xs">
              {caseData.consents.length === 0 ? (
                <li className="py-6 text-center text-sm text-subtle">No RA 10173 consent records captured yet.</li>
              ) : (
                caseData.consents.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3.5"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-ink">{c.consentType}</p>
                      <p className="mt-0.5 text-subtle">
                        Policy {c.policyVersion} · Recorded {formatPhtDateTime(c.recordedAt)}
                        {c.withdrawnAt ? ` · Withdrawn ${formatPhtDateTime(c.withdrawnAt)}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        c.granted && !c.withdrawnAt
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {c.withdrawnAt ? 'WITHDRAWN' : c.granted ? 'GRANTED' : 'OPTED OUT'}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}

        {activeTab === 'audit' ? (
          <div key="tab-audit" role="tabpanel" className="klerk-reveal rounded-2xl border border-line bg-elevated p-6">
            <ol className="space-y-3 text-xs">
              {caseData.auditEvents.length === 0 ? (
                <li className="py-6 text-center text-sm text-subtle">No immutable audit events recorded yet.</li>
              ) : (
                caseData.auditEvents.map((ev) => (
                  <li key={ev.id} className="rounded-xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-ink">{ev.eventType}</span>
                      <span className="text-subtle">{formatPhtDateTime(ev.createdAt)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-subtle">
                      <span>
                        Actor: <code className="font-mono text-ink">{ev.actorType}:{ev.actorId}</code>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        Correlation: <code className="font-mono text-ink">{ev.correlationId.slice(0, 12)}…</code>
                        <CopyButton value={ev.correlationId} label="Copy full correlation UUID" />
                      </span>
                    </div>
                  </li>
                ))
              )}
            </ol>
          </div>
        ) : null}
      </section>
    </div>
  );
}
