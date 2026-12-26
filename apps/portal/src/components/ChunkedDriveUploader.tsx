'use client';

import { useState, type DragEvent } from 'react';
import {
  computeDriveChunkRanges,
  DEFAULT_RESUMABLE_CHUNK_SIZE,
  validateFileMetadata,
  type DocType
} from '@klerkph/contracts/browser';
import { CheckCircle2, Lock, UploadCloud, AlertCircle, FileUp } from 'lucide-react';
import { DOC_TYPE_META, formatBytes } from '@/lib/formatters';

interface ChunkedDriveUploaderProps {
  caseId: string;
  token: string;
  docType: DocType;
  disabled?: boolean;
  onUploaded?: (info: { filename: string; docType: DocType; simulated?: boolean }) => void;
}

/**
 * Interactive Drag-and-Drop Zero-Blob Direct-to-Drive Resumable Uploader:
 * Streams 8 MiB (256 KiB-aligned) chunks directly from Browser -> Google Drive.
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
  const [dragging, setDragging] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [activeFilename, setActiveFilename] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file || disabled) return;
    setDetail(null);
    setActiveFilename(file.name);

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
    setProgressPct(4);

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

      if (initJson.simulated || !initJson.sessionUri) {
        const ranges = computeDriveChunkRanges(file.size, DEFAULT_RESUMABLE_CHUNK_SIZE);
        setProgressPct(100);
        setStatus('done');
        setDetail(
          `Validated ${formatBytes(file.size)} across ${ranges.length} × 8 MiB aligned chunk(s). Activate n8n WF-02 for live 5 TB Drive upload.`
        );
        onUploaded?.({ filename: file.name, docType, simulated: true });
        return;
      }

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

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled && status !== 'uploading') setDragging(true);
  };

  const handleDragLeave = () => setDragging(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || status === 'uploading') return;
    const dropped = e.dataTransfer.files?.[0];
    void handleFileSelected(dropped);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`klerk-card-interactive rounded-2xl border p-5 ${
        dragging
          ? 'border-dashed border-brand bg-brand/5 ring-2 ring-brand/20'
          : status === 'done'
            ? 'border-emerald-500/40 bg-emerald-500/[0.03]'
            : 'border-line bg-elevated'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">{meta.label}</h3>
            {meta.confidential ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Confidential SPI Vault
              </span>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-subtle">{meta.statuteHint}</p>
        </div>

        <label
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
            disabled
              ? 'cursor-not-allowed border-line bg-muted text-subtle opacity-60'
              : 'cursor-pointer border-brand/30 bg-brand/10 text-brand hover:bg-brand hover:text-white'
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{status === 'uploading' ? `${progressPct}%` : status === 'done' ? 'Replace File' : 'Upload File'}</span>
          <input
            type="file"
            accept={meta.accept}
            disabled={disabled || status === 'uploading'}
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-dashed border-line bg-surface/80 px-3.5 py-2.5 text-[11px] text-subtle">
        <span className="inline-flex items-center gap-1.5 truncate">
          <FileUp className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
          {dragging
            ? 'Drop file here to stream straight to 5 TB Drive'
            : activeFilename
              ? `Selected: ${activeFilename}`
              : 'Drag & drop a file here, or click Upload File'}
        </span>
        <span className="shrink-0 font-mono text-[10px] uppercase">{meta.accept.replace(/\./g, '')}</span>
      </div>

      {status === 'uploading' ? (
        <div className="mt-3 space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="font-mono text-[11px] text-subtle">Streaming 8 MiB aligned chunks… {progressPct}%</p>
        </div>
      ) : null}

      {detail ? (
        <p
          className={`mt-3 flex items-start gap-1.5 text-xs leading-relaxed ${
            status === 'error'
              ? 'text-red-600 dark:text-red-400'
              : 'text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {status === 'error' ? (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{detail}</span>
        </p>
      ) : null}
    </div>
  );
}
