import type { DocType } from './enums.js';

/**
 * Google Drive resumable upload chunks MUST be multiples of 256 KiB
 * (except for the final trailing chunk).
 */
export const GOOGLE_DRIVE_CHUNK_GRANULARITY = 256 * 1024; // 262,144 bytes
export const DEFAULT_RESUMABLE_CHUNK_SIZE = 32 * GOOGLE_DRIVE_CHUNK_GRANULARITY; // 8 MiB

export const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_LARGE_ASSET_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB (5 TB Drive)

export interface AllowlistPolicy {
  allowedMimes: readonly string[];
  allowedExtensions: readonly string[];
  maxBytes: number;
}

export const DOC_ALLOWLIST: Record<DocType, AllowlistPolicy> = {
  MSA_SOW: {
    allowedMimes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
    maxBytes: MAX_PDF_BYTES
  },
  NDA_DPA: {
    allowedMimes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
    maxBytes: MAX_PDF_BYTES
  },
  BIR_2303_COR: {
    allowedMimes: ['application/pdf', 'image/png', 'image/jpeg'],
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    maxBytes: MAX_PDF_BYTES
  },
  SEC_DTI_KYB: {
    allowedMimes: ['application/pdf', 'image/png', 'image/jpeg'],
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    maxBytes: MAX_PDF_BYTES
  },
  BRAND_GUIDE: {
    allowedMimes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
    maxBytes: MAX_PDF_BYTES
  },
  BRAND_ASSETS_ZIP: {
    allowedMimes: [
      'application/zip',
      'application/x-zip-compressed',
      'image/png',
      'image/jpeg',
      'image/svg+xml'
    ],
    allowedExtensions: ['.zip', '.png', '.jpg', '.jpeg', '.svg'],
    maxBytes: MAX_LARGE_ASSET_BYTES
  },
  KICKOFF_MEDIA: {
    allowedMimes: [
      'video/mp4',
      'video/quicktime',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/mp4',
      'audio/x-m4a'
    ],
    allowedExtensions: ['.mp4', '.mov', '.webm', '.mp3', '.wav', '.m4a'],
    maxBytes: MAX_LARGE_ASSET_BYTES
  }
};

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateFileMetadata(params: {
  docType: DocType;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}): FileValidationResult {
  const policy = DOC_ALLOWLIST[params.docType];
  const lowerName = params.filename.trim().toLowerCase();
  const ext = lowerName.includes('.') ? `.${lowerName.split('.').pop()}` : '';

  if (!params.filename.trim()) {
    return { valid: false, reason: 'Filename cannot be empty.' };
  }
  if (params.sizeBytes <= 0) {
    return { valid: false, reason: 'File size must be greater than 0 bytes.' };
  }
  if (params.sizeBytes > policy.maxBytes) {
    const maxMb = Math.round(policy.maxBytes / (1024 * 1024));
    return {
      valid: false,
      reason: `File exceeds maximum allowed size (${maxMb} MB) for ${params.docType}.`
    };
  }
  if (!policy.allowedExtensions.includes(ext)) {
    return {
      valid: false,
      reason: `Extension "${ext || '(none)'}" is not permitted for ${params.docType}. Allowed: ${policy.allowedExtensions.join(', ')}.`
    };
  }
  if (!policy.allowedMimes.includes(params.mimeType.toLowerCase())) {
    return {
      valid: false,
      reason: `MIME type "${params.mimeType}" is not permitted for ${params.docType}.`
    };
  }
  return { valid: true };
}

/**
 * Inspects leading magic bytes to block renamed executables or spoofed uploads.
 */
export function verifyMagicBytes(header: Uint8Array, expectedMime: string): boolean {
  if (header.length < 4) return false;
  const mime = expectedMime.toLowerCase();

  if (mime === 'application/pdf') {
    // %PDF-
    return header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46;
  }
  if (mime === 'image/png') {
    return header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (mime === 'application/zip' || mime === 'application/x-zip-compressed') {
    return header[0] === 0x50 && header[1] === 0x4b && (header[2] === 0x03 || header[2] === 0x05);
  }
  if (mime === 'image/svg+xml') {
    const snippet = new TextDecoder('utf-8', { fatal: false }).decode(header.slice(0, 256)).trimStart();
    return snippet.startsWith('<svg') || snippet.startsWith('<?xml');
  }
  if (mime === 'video/mp4' || mime === 'video/quicktime' || mime === 'audio/mp4' || mime === 'audio/x-m4a') {
    // ISO Base Media File Format: bytes 4..7 == 'ftyp'
    return (
      header.length >= 8 &&
      header[4] === 0x66 &&
      header[5] === 0x74 &&
      header[6] === 0x79 &&
      header[7] === 0x70
    );
  }
  if (mime === 'video/webm') {
    // EBML header: 1A 45 DF A3
    return header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  }
  if (mime === 'audio/wav' || mime === 'audio/x-wav') {
    // RIFF....WAVE
    return (
      header.length >= 12 &&
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x41 &&
      header[10] === 0x56 &&
      header[11] === 0x45
    );
  }
  if (mime === 'audio/mpeg') {
    const isId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
    const isSyncFrame = header[0] === 0xff && ((header[1] ?? 0) & 0xe0) === 0xe0;
    return isId3 || isSyncFrame;
  }
  return false;
}

/**
 * Computes valid Google Drive chunk byte ranges aligned to 256 KiB boundaries.
 */
export function computeDriveChunkRanges(
  totalBytes: number,
  chunkSize: number = DEFAULT_RESUMABLE_CHUNK_SIZE
): Array<{ start: number; end: number; contentRange: string }> {
  if (totalBytes <= 0) {
    throw new Error('totalBytes must be positive');
  }
  if (chunkSize <= 0 || chunkSize % GOOGLE_DRIVE_CHUNK_GRANULARITY !== 0) {
    throw new Error('chunkSize must be a positive multiple of 256 KiB (262144 bytes)');
  }

  const ranges: Array<{ start: number; end: number; contentRange: string }> = [];
  let offset = 0;
  while (offset < totalBytes) {
    const end = Math.min(offset + chunkSize - 1, totalBytes - 1);
    ranges.push({
      start: offset,
      end,
      contentRange: `bytes ${offset}-${end}/${totalBytes}`
    });
    offset = end + 1;
  }
  return ranges;
}

export function sanitizeFilename(name: string): string {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 120);
}

export function buildStandardizedFilename(params: {
  docType: DocType;
  versionNumber: number;
  originalFilename: string;
  dateIso?: string;
}): string {
  const datePart = (params.dateIso ?? new Date().toISOString()).slice(0, 10);
  const safeBase = sanitizeFilename(params.originalFilename);
  return `${datePart}_${params.docType}_v${params.versionNumber}_${safeBase}`;
}
