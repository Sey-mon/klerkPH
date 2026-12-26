'use client';

import { useState } from 'react';
import { RefreshCw, ShieldAlert, CheckCircle2 } from 'lucide-react';
import type { DlqJobView } from '@/lib/demo-data';
import { formatPhtDateTime } from '@/lib/formatters';

export function DlqConsole({
  initialJobs,
  previewMode
}: {
  initialJobs: DlqJobView[];
  previewMode: boolean;
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Dead-Letter Queue &amp; 1-Click Replay</h1>
          <p className="mt-1 text-sm text-subtle">
            Centralized WF-09 failure ledger — all Philippine SPI &amp; Bearer tokens scrubbed prior to persistence.
          </p>
        </div>
        {previewMode ? (
          <span className="rounded-full border border-brand/30 bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand">
            Preview Mode
          </span>
        ) : null}
      </div>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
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
              <th scope="col">Redacted Error</th>
              <th scope="col">Correlation ID</th>
              <th scope="col">Retries</th>
              <th scope="col">Status</th>
              <th scope="col">Captured (PHT)</th>
              <th scope="col">Recovery</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id}>
                <th scope="row">
                  <div>
                    <p className="font-semibold text-ink">{job.workflowName}</p>
                    <p className="font-mono text-xs font-normal text-subtle">{job.nodeName ?? 'unknown node'}</p>
                  </div>
                </th>
                <td data-label="Error">
                  <p className="max-w-md text-xs text-ink">{job.errorMessage}</p>
                </td>
                <td data-label="Correlation" className="font-mono text-xs text-subtle">
                  {job.correlationId.slice(0, 12)}…
                </td>
                <td data-label="Retries" className="font-mono text-xs">
                  {job.retryCount}
                </td>
                <td data-label="Status">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busyId === job.id ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {busyId === job.id ? 'Replaying...' : '1-Click Replay'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
