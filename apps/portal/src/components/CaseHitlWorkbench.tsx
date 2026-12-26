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
  ShieldCheck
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

export function CaseHitlWorkbench({
  caseData,
  previewMode
}: {
  caseData: PortalCaseView;
  previewMode: boolean;
}) {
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ops"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Pipeline
        </Link>
        {previewMode ? (
          <span className="rounded-full border border-brand/30 bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand">
            Preview Mode
          </span>
        ) : null}
      </div>

      {/* Case Header */}
      <div className="rounded-2xl border border-line bg-elevated p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                {caseData.organization.clientCode}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${caseStatusBadgeClass(caseData.status)}`}
              >
                {caseData.status.replace(/_/g, ' ')}
              </span>
              <span className="rounded-full border border-line bg-muted/60 px-2.5 py-0.5 text-xs text-subtle">
                {ENTITY_TYPE_LABELS[caseData.organization.entityType]}
              </span>
              <span className="rounded-full border border-line bg-muted/60 px-2.5 py-0.5 text-xs text-subtle">
                {VAT_STATUS_LABELS[caseData.organization.vatStatus]}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              {caseData.organization.legalName}
            </h1>
            <p className="mt-1 text-sm text-subtle">
              Masked BIR TIN:{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                {caseData.organization.tinMasked ?? 'Pending BIR 2303'}
              </code>{' '}
              · RDO: <code className="font-mono text-xs">{caseData.organization.rdoCode ?? '—'}</code> · Expected
              Budget:{' '}
              <strong className="font-mono text-ink">
                {formatMoneyCentavos(caseData.expectedBudgetCentavos, caseData.currency)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {caseData.kickoffDocUrl ? (
              <a
                href={caseData.kickoffDocUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Kickoff Intelligence Brief (Doc)
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            {caseData.driveRootFolderId ? (
              <a
                href={`https://drive.google.com/drive/folders/${caseData.driveRootFolderId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-muted"
              >
                Open 5 TB Drive Vault
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {/* HITL Decision Panel (when open review exists) */}
      {openReview ? (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">Human-in-the-Loop Compliance Action Required</h2>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold uppercase ${severityBadgeClass(openReview.severity)}`}
            >
              {openReview.severity} severity
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {openReview.reasonCodes.map((code) => (
              <span
                key={code}
                className="rounded border border-amber-500/30 bg-elevated px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300"
              >
                {code}
              </span>
            ))}
          </div>

          <div className="mt-4">
            <label htmlFor="hitl-notes" className="block text-xs font-semibold text-ink">
              Reviewer Decision Notes (sent to client if Revision Requested)
            </label>
            <textarea
              id="hitl-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-elevated p-3 text-sm text-ink"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleResolve('REVISION_REQUESTED')}
              className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-500/25 dark:text-amber-200"
            >
              Request Client Revision (Send Gmail)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleResolve('OVERRIDDEN')}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-ink hover:bg-muted"
            >
              Override Advisory &amp; Approve
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleResolve('APPROVED')}
              className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Approve Artifact
            </button>
          </div>

          {decisionStatus ? <p className="mt-3 text-xs font-medium text-brand">{decisionStatus}</p> : null}
        </section>
      ) : null}

      {/* Extracted Artifacts Grid */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-ink">AI Document Extractions &amp; PH Compliance Signals</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {caseData.documents.map((doc) => (
            <article key={doc.id} className="rounded-xl border border-line bg-elevated p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-brand">{doc.docType}</span>
                    {doc.isConfidentialSpi ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Owner-Only SPI
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-ink">{doc.originalFilename}</h3>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${docStatusBadgeClass(doc.status)}`}
                >
                  {doc.status}
                </span>
              </div>

              {doc.latestExtraction ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-subtle">
                    <span>
                      Model: <code className="font-mono text-ink">{doc.latestExtraction.modelUsed}</code>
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
                    <ul className="space-y-1.5 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs">
                      {doc.latestExtraction.validationFlags.map((flag, idx) => (
                        <li key={`${flag.code}-${idx}`}>
                          <span className="font-mono font-semibold text-red-700 dark:text-red-300">{flag.code}</span>{' '}
                          <span className="text-ink">— {flag.message}</span>{' '}
                          <span className="text-subtle">({flag.statuteRef})</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      All Philippine compliance rules passed cleanly.
                    </p>
                  )}

                  <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-muted/60 p-3 font-mono text-[11px] text-ink">
                    {JSON.stringify(doc.latestExtraction.extractedPayload, null, 2)}
                  </pre>
                </div>
              ) : (
                <p className="mt-3 text-xs text-subtle">Awaiting AI extraction or routed for manual review.</p>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* RA 10173 Consent Audit & Immutable Event Trail */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-elevated p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">NPC Circular 2023-04 Consent Ledger</h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs">
            {caseData.consents.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2"
              >
                <div>
                  <p className="font-mono font-semibold text-ink">{c.consentType}</p>
                  <p className="text-subtle">
                    Policy {c.policyVersion} · Recorded {formatPhtDateTime(c.recordedAt)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    c.granted && !c.withdrawnAt
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {c.withdrawnAt ? 'WITHDRAWN' : c.granted ? 'GRANTED' : 'OPTED OUT'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-elevated p-5">
          <h2 className="text-sm font-semibold text-ink">Immutable Audit Timeline (RA 8792 / RA 10173)</h2>
          <ol className="mt-3 space-y-2.5 text-xs">
            {caseData.auditEvents.map((ev) => (
              <li key={ev.id} className="rounded-lg border border-line bg-surface p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-ink">{ev.eventType}</span>
                  <span className="text-subtle">{formatPhtDateTime(ev.createdAt)}</span>
                </div>
                <p className="mt-1 text-subtle">
                  Actor: <code className="font-mono text-ink">{ev.actorType}:{ev.actorId}</code> · Correlation:{' '}
                  <code className="font-mono">{ev.correlationId.slice(0, 8)}</code>
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
