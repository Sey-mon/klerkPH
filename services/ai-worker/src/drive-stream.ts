import { createHash } from 'node:crypto';
import {
  DOC_ALLOWLIST,
  DEFAULT_RESUMABLE_CHUNK_SIZE,
  verifyMagicBytes,
  type DocType
} from '@klerkph/contracts';

export class SpoofedFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpoofedFileError';
  }
}

export class FileTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FileTooLargeError';
  }
}

export interface StreamedGeminiUploadResult {
  fileUri: string;
  fileName: string;
  sha256Hash: string;
  totalBytes: number;
}

export interface StreamTransport {
  fetchDriveMedia: (driveFileId: string, accessToken: string) => Promise<Response>;
  initGeminiResumableUpload: (params: {
    apiKey: string;
    mimeType: string;
    displayName: string;
  }) => Promise<string>;
  uploadGeminiChunk: (params: {
    uploadUrl: string;
    offset: number;
    chunk: Uint8Array;
    isFinal: boolean;
  }) => Promise<{ fileUri?: string; fileName?: string }>;
}

const GEMINI_UPLOAD_ENDPOINT = 'https://generativelanguage.googleapis.com/upload/v1beta/files';

export const defaultStreamTransport: StreamTransport = {
  async fetchDriveMedia(driveFileId, accessToken) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok || !res.body) {
      throw new Error(`Google Drive download failed (HTTP ${res.status}) for file ${driveFileId}`);
    }
    return res;
  },

  async initGeminiResumableUpload({ apiKey, mimeType, displayName }) {
    const res = await fetch(`${GEMINI_UPLOAD_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ file: { display_name: displayName } })
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Gemini File API init failed (HTTP ${res.status}): ${body.slice(0, 300)}`);
    }

    const uploadUrl = res.headers.get('x-goog-upload-url');
    if (!uploadUrl) {
      throw new Error('Gemini File API response omitted x-goog-upload-url header.');
    }
    return uploadUrl;
  },

  async uploadGeminiChunk({ uploadUrl, offset, chunk, isFinal }) {
    const command = isFinal ? 'upload, finalize' : 'upload';
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'Content-Length': String(chunk.byteLength),
        'X-Goog-Upload-Offset': String(offset),
        'X-Goog-Upload-Command': command
      },
      body: chunk
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Gemini File API chunk upload failed (HTTP ${res.status}): ${text.slice(0, 300)}`);
    }

    if (!isFinal) {
      return {};
    }

    const json = (await res.json()) as { file?: { uri?: string; name?: string } };
    if (!json.file?.uri || !json.file?.name) {
      throw new Error('Gemini File API finalize response missing file.uri or file.name.');
    }
    return { fileUri: json.file.uri, fileName: json.file.name };
  }
};

/**
 * Single-pass O(1)-memory streaming pipeline:
 * Google Drive (`alt=media`) -> Magic-Byte Verification -> RA 8792 SHA-256 Digest
 * -> 8 MiB chunked upload straight into Gemini Resumable File API.
 *
 * Peak memory remains ~16 MiB even when ingesting a 2 GB 4K kickoff recording.
 */
export async function streamDriveFileToGemini(params: {
  driveFileId: string;
  driveAccessToken: string;
  geminiApiKey: string;
  docType: DocType;
  expectedMimeType: string;
  displayName: string;
  chunkSizeBytes?: number;
  transport?: StreamTransport;
}): Promise<StreamedGeminiUploadResult> {
  const transport = params.transport ?? defaultStreamTransport;
  const maxBytes = DOC_ALLOWLIST[params.docType].maxBytes;
  const chunkSize = params.chunkSizeBytes ?? DEFAULT_RESUMABLE_CHUNK_SIZE;

  const driveRes = await transport.fetchDriveMedia(params.driveFileId, params.driveAccessToken);
  if (!driveRes.body) {
    throw new Error('Google Drive media response has no readable body stream.');
  }

  const reader = driveRes.body.getReader();
  const hasher = createHash('sha256');

  let headerChecked = false;
  let headerSample = new Uint8Array(0);
  let uploadUrl: string | null = null;
  let totalBytes = 0;
  let uploadedOffset = 0;

  // Bounded O(1) accumulator flushed every `chunkSize` bytes
  let bufferedParts: Uint8Array[] = [];
  let bufferedLen = 0;

  const drainChunk = (exactLength: number): Uint8Array => {
    const out = new Uint8Array(exactLength);
    let written = 0;
    const remaining: Uint8Array[] = [];

    for (const part of bufferedParts) {
      if (written >= exactLength) {
        remaining.push(part);
        continue;
      }
      const needed = exactLength - written;
      if (part.byteLength <= needed) {
        out.set(part, written);
        written += part.byteLength;
      } else {
        out.set(part.subarray(0, needed), written);
        written += needed;
        remaining.push(part.subarray(needed));
      }
    }

    bufferedParts = remaining;
    bufferedLen -= written;
    return out;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel('File exceeds allowlist max size');
        throw new FileTooLargeError(
          `Streamed file exceeded maximum limit of ${maxBytes} bytes for ${params.docType}.`
        );
      }

      hasher.update(value);

      if (!headerChecked) {
        const combined = new Uint8Array(Math.min(headerSample.byteLength + value.byteLength, 256));
        combined.set(headerSample, 0);
        const take = Math.min(value.byteLength, combined.byteLength - headerSample.byteLength);
        combined.set(value.subarray(0, take), headerSample.byteLength);
        headerSample = combined;

        if (headerSample.byteLength >= 16) {
          if (!verifyMagicBytes(headerSample, params.expectedMimeType)) {
            await reader.cancel('Magic-byte mismatch');
            throw new SpoofedFileError(
              `File magic bytes do not match declared MIME type "${params.expectedMimeType}".`
            );
          }
          headerChecked = true;
          uploadUrl = await transport.initGeminiResumableUpload({
            apiKey: params.geminiApiKey,
            mimeType: params.expectedMimeType,
            displayName: params.displayName
          });
        }
      }

      bufferedParts.push(value);
      bufferedLen += value.byteLength;

      // Flush full intermediate chunks while keeping at least 1 byte for finalization
      while (uploadUrl && bufferedLen > chunkSize) {
        const chunk = drainChunk(chunkSize);
        await transport.uploadGeminiChunk({
          uploadUrl,
          offset: uploadedOffset,
          chunk,
          isFinal: false
        });
        uploadedOffset += chunk.byteLength;
      }
    }

    if (totalBytes === 0) {
      throw new SpoofedFileError('Uploaded file is empty (0 bytes).');
    }

    if (!headerChecked) {
      if (!verifyMagicBytes(headerSample, params.expectedMimeType)) {
        throw new SpoofedFileError(
          `Small file magic bytes do not match declared MIME type "${params.expectedMimeType}".`
        );
      }
      uploadUrl = await transport.initGeminiResumableUpload({
        apiKey: params.geminiApiKey,
        mimeType: params.expectedMimeType,
        displayName: params.displayName
      });
    }

    const finalChunk = drainChunk(bufferedLen);
    const finalized = await transport.uploadGeminiChunk({
      uploadUrl: uploadUrl!,
      offset: uploadedOffset,
      chunk: finalChunk,
      isFinal: true
    });

    if (!finalized.fileUri || !finalized.fileName) {
      throw new Error('Gemini upload completed without file URI or name.');
    }

    return {
      fileUri: finalized.fileUri,
      fileName: finalized.fileName,
      sha256Hash: hasher.digest('hex'),
      totalBytes
    };
  } finally {
    reader.releaseLock();
  }
}
