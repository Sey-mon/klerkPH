'use client';

import { useState } from 'react';
import { RefreshCw, ShieldAlert, CheckCircle2 } from 'lucide-react';
import type { DlqJobView } from '@/lib/demo-data';
import { formatPhtDateTime } from '@/lib/formatters';
import { CopyButton } from './CopyButton';

export function DlqConsole({
  initialJobs,
  previewMode
}: {
  initialJobs: DlqJobView[];
  previewMode: boolean;
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleJobs = jobs.filter((j) => (filter === 'ALL' ? true : j.status === filter));

  const handleReplay = async (job: DlqJobView) => {
    setBusyId(job.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/ops/dlq/replay', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          dlqJobId: job.id,
          requestedBy: '00000000-0000-4000-8000-000000000001'
        })
      });
      const json = (await res.json()) as { simulated?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'DLQ replay request failed.');

      setJobs((prev) =>
        prev.map((j) =>
          j.id === job.id ? { ...j, status: 'RESOLVED', retryCount: j.retryCount + 1 } : j
        )
      );
      setFeedback(
        json.simulated
          ? `Preview mode: Dispatched HMAC 1-Click Replay for ${job.workflowName} to WF-09.`
          : `Replay dispatched for job ${job.id}.`
      );
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 sm:py-12">
      <section className="space-y-8">
        <div className="klerk-reveal klerk-hero-grid grid items-center gap-6 overflow-hidden rounded-3xl border border-line bg-elevated p-6 shadow-sm sm:p-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <span className="inline-flex items-center rounded-md bg-brand/10 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-brand">
              01 · Resilience &amp; Recovery · WF-09
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Dead-Letter Queue &amp; 1-Click Replay
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-subtle">
              Centralized failure capture across WF-01–WF-08. All Philippine SPI and OAuth Bearer tokens are
              deterministically scrubbed before persistence.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {previewMode ? (
                <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                  Preview Mode
                </span>
              ) : null}
              <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs">
                {(['ALL', 'OPEN', 'RESOLVED'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                      filter === tab ? 'bg-brand text-white' : 'text-subtle hover:text-ink'
                    }`}
                  >
                    {tab === 'ALL' ? `All (${jobs.length})` : tab}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="lg:col-span-4">
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/ops-shield-resilience.jpg"
                alt="Minimalist architectural shield representing zero-loss workflow recovery and Dead-Letter Queue protection"
                width={1200}
                height={900}
                fetchPriority="high"
                decoding="async"
                className="aspect-[16/10] w-full object-cover dark:brightness-95"
              />
            </div>
          </div>
        </div>

        {feedback ? (
          <div className="klerk-reveal flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        ) : null}

        <div tabIndex={0} role="region" aria-labelledby="dlq-table-caption" className="klerk-table-wrapper">
          <table className="klerk-table">
            <caption id="dlq-table-caption" className="visually-hidden">
              Dead-letter workflow incidents awaiting replay
            </caption>
            <thead>
              <tr>
                <th scope="col">Workflow &amp; Node</th>
                <th scope="col">Redacted Error &amp; Stack</th>
                <th scope="col">Correlation ID</th>
                <th scope="col">Retries</th>
                <th scope="col">Status</th>
                <th scope="col">Captured (PHT)</th>
                <th scope="col">Recovery</th>
              </tr>
            </thead>
            <tbody>
              {visibleJobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-subtle">
                    Zero failed jobs in this view — all KlerkPH workflows are running cleanly.
                  </td>
                </tr>
              ) : (
                visibleJobs.map((job) => (
                  <tr key={job.id}>
                    <th scope="row">
                      <div>
                        <p className="font-semibold text-ink">{job.workflowName}</p>
                        <p className="font-mono text-xs font-normal text-subtle">{job.nodeName ?? 'unknown node'}</p>
                      </div>
                    </th>
                    <td data-label="Error">
                      <div className="max-w-md space-y-2">
                        <p className="text-xs leading-relaxed text-ink">{job.errorMessage}</p>
                        {job.errorStack ? (
                          <details className="klerk-accordion">
                            <summary>Stack Trace (Scrubbed)</summary>
                            <pre className="overflow-auto border-t border-line bg-surface p-2.5 font-mono text-[11px] text-subtle">
                              {job.errorStack}
                            </pre>
                          </details>
                        ) : null}
                      </div>
                    </td>
                    <td data-label="Correlation">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-subtle">
                        {job.correlationId.slice(0, 12)}…
                        <CopyButton value={job.correlationId} label="Copy incident correlation UUID" />
                      </span>
                    </td>
                    <td data-label="Retries" className="font-mono text-xs">
                      {job.retryCount}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          job.status === 'OPEN'
                            ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {job.status === 'OPEN' ? <ShieldAlert className="h-3 w-3" aria-hidden="true" /> : null}
                        {job.status}
                      </span>
                    </td>
                    <td data-label="Captured" className="text-xs text-subtle">
                      {formatPhtDateTime(job.createdAt)}
                    </td>
                    <td data-label="Recovery">
                      <button
                        type="button"
                        disabled={busyId === job.id || job.status !== 'OPEN'}
                        onClick={() => void handleReplay(job)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${busyId === job.id ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        {busyId === job.id ? 'Replaying…' : '1-Click Replay'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
