'use client';

import { useState } from 'react';
import {
  computeDriveChunkRanges,
  DEFAULT_RESUMABLE_CHUNK_SIZE,
  validateFileMetadata,
  type DocType
} from '@klerkph/contracts/browser';
import { CheckCircle2, Lock, UploadCloud, AlertCircle } from 'lucide-react';
import { DOC_TYPE_META, formatBytes } from '@/lib/formatters';

interface ChunkedDriveUploaderProps {
  caseId: string;
  token: string;
  docType: DocType;
  disabled?: boolean;
  onUploaded?: (info: { filename: string; docType: DocType; simulated?: boolean }) => void;
}

/**
 * Zero-Blob Direct-to-Drive Resumable Uploader:
 * - Requests single-file, origin-bound Drive Location URI from n8n WF-02.
 * - Streams 8 MiB (256 KiB-aligned) chunks directly from Browser -> Google Drive
 *   without sending Authorization headers, bypassing Cloudflare 100 MB & n8n RAM caps.
 */
export function ChunkedDriveUploader({
  caseId,
  token,
  docType,
  disabled,
  onUploaded
}: ChunkedDriveUploaderProps) {
  const meta = DOC_TYPE_META[docType];
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [detail, setDetail] = useState<string | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file || disabled) return;
    setDetail(null);

    const mime = file.type || 'application/octet-stream';
    const check = validateFileMetadata({
      docType,
      filename: file.name,
      mimeType: mime,
      sizeBytes: file.size
    });

    if (!check.valid) {
      setStatus('error');
      setDetail(check.reason ?? 'File failed allowlist verification.');
      return;
    }

    setStatus('uploading');
    setProgressPct(2);

    try {
      const initRes = await fetch('/api/portal/upload/init', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token,
          caseId,
          docType,
          originalFilename: file.name,
          mimeType: mime,
          sizeBytes: file.size
        })
      });

      const initJson = (await initRes.json()) as {
        ok?: boolean;
        documentId?: string;
        sessionUri?: string;
        simulated?: boolean;
        error?: string;
      };

      if (!initRes.ok) {
        throw new Error(initJson.error ?? 'Failed to initialize Google Drive resumable upload session.');
      }

      // Portfolio Preview Mode when n8n webhook URL isn't connected yet
      if (initJson.simulated || !initJson.sessionUri) {
        const ranges = computeDriveChunkRanges(file.size, DEFAULT_RESUMABLE_CHUNK_SIZE);
        setProgressPct(100);
        setStatus('done');
        setDetail(
          `Preview mode: validated ${formatBytes(file.size)} across ${ranges.length} × 8 MiB aligned chunk(s). Connect n8n WF-02 for live 5 TB Drive upload.`
        );
        onUploaded?.({ filename: file.name, docType, simulated: true });
        return;
      }

      // Live Zero-Blob Direct-to-Drive 8 MiB chunk loop (no Authorization header on PUT)
      const ranges = computeDriveChunkRanges(file.size, DEFAULT_RESUMABLE_CHUNK_SIZE);
      let driveFileId: string | null = null;

      for (let i = 0; i < ranges.length; i++) {
        const r = ranges[i]!;
        const slice = file.slice(r.start, r.end + 1);
        const putRes = await fetch(initJson.sessionUri, {
          method: 'PUT',
          headers: {
            'Content-Type': mime,
            'Content-Range': r.contentRange
          },
          body: slice
        });

        if (putRes.status === 308) {
          setProgressPct(Math.round(((r.end + 1) / file.size) * 95));
          continue;
        }
        if (putRes.status === 200 || putRes.status === 201) {
          const driveJson = (await putRes.json()) as { id?: string };
          driveFileId = driveJson.id ?? null;
          setProgressPct(98);
          break;
        }
        throw new Error(`Google Drive rejected chunk ${i + 1}/${ranges.length} (HTTP ${putRes.status}).`);
      }

      if (!driveFileId || !initJson.documentId) {
        throw new Error('Google Drive completed upload without returning a file ID.');
      }

      const completeRes = await fetch('/api/portal/upload/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          caseId,
          documentId: initJson.documentId,
          driveFileId,
          sourceChannel: 'portal'
        })
      });

      if (!completeRes.ok) {
        throw new Error('Upload vaulted in Drive, but WF-03 ingestion trigger failed.');
      }

      setProgressPct(100);
      setStatus('done');
      setDetail(`Uploaded ${file.name} (${formatBytes(file.size)}) — queued for PH compliance intelligence.`);
      onUploaded?.({ filename: file.name, docType });
    } catch (err) {
      setStatus('error');
      setDetail((err as Error).message);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-elevated p-4 transition-colors hover:border-brand/40">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">{meta.label}</h3>
            {meta.confidential ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Confidential SPI Vault
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-subtle">{meta.statuteHint}</p>
        </div>

        <label
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            disabled
              ? 'cursor-not-allowed border-line bg-muted text-subtle opacity-60'
              : 'cursor-pointer border-brand/30 bg-brand/10 text-brand hover:bg-brand hover:text-white'
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{status === 'uploading' ? `Uploading ${progressPct}%` : 'Select File'}</span>
          <input
            type="file"
            accept={meta.accept}
            disabled={disabled || status === 'uploading'}
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
      </div>

      {status === 'uploading' ? (
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {detail ? (
        <p
          className={`mt-2.5 flex items-center gap-1.5 text-xs ${
            status === 'error'
              ? 'text-red-600 dark:text-red-400'
              : 'text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {status === 'error' ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{detail}</span>
        </p>
      ) : null}
    </div>
  );
}
