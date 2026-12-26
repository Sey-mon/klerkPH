import { describe, expect, it } from 'vitest';
import {
  buildStandardizedFilename,
  computeDriveChunkRanges,
  DEFAULT_RESUMABLE_CHUNK_SIZE,
  GOOGLE_DRIVE_CHUNK_GRANULARITY,
  validateFileMetadata,
  verifyMagicBytes
} from '../allowlist.js';

describe('@klerkph/contracts Allowlist, Magic Bytes & 256 KiB Chunk Math', () => {
  it('validates allowed PDF and rejects executable spoof extensions or oversize PDFs', () => {
    expect(
      validateFileMetadata({
        docType: 'BIR_2303_COR',
        filename: 'bir_2303.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2 * 1024 * 1024
      }).valid
    ).toBe(true);

    expect(
      validateFileMetadata({
        docType: 'MSA_SOW',
        filename: 'contract.exe',
        mimeType: 'application/pdf',
        sizeBytes: 1024
      }).valid
    ).toBe(false);

    expect(
      validateFileMetadata({
        docType: 'MSA_SOW',
        filename: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 60 * 1024 * 1024
      }).valid
    ).toBe(false);
  });

  it('verifies magic bytes for PDF, WAV, MP4 and rejects MZ Windows PE spoofed as PDF', () => {
    const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    const exeHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const wavHeader = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45
    ]);
    const mp4Header = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);

    expect(verifyMagicBytes(pdfHeader, 'application/pdf')).toBe(true);
    expect(verifyMagicBytes(exeHeader, 'application/pdf')).toBe(false);
    expect(verifyMagicBytes(wavHeader, 'audio/wav')).toBe(true);
    expect(verifyMagicBytes(mp4Header, 'video/mp4')).toBe(true);
  });

  it('computes 256 KiB aligned Google Drive resumable chunk ranges', () => {
    const total = 20 * 1024 * 1024 + 500; // 20 MiB + 500 B
    const ranges = computeDriveChunkRanges(total, DEFAULT_RESUMABLE_CHUNK_SIZE);
    expect(ranges).toHaveLength(3);
    expect(ranges[0]?.contentRange).toBe(`bytes 0-${DEFAULT_RESUMABLE_CHUNK_SIZE - 1}/${total}`);
    expect(ranges[2]?.end).toBe(total - 1);

    expect(() => computeDriveChunkRanges(total, GOOGLE_DRIVE_CHUNK_GRANULARITY + 1)).toThrow();
  });

  it('builds deterministic standardized filenames', () => {
    expect(
      buildStandardizedFilename({
        docType: 'BIR_2303_COR',
        versionNumber: 2,
        originalFilename: 'My BIR 2303 (Final)!.pdf',
        dateIso: '2026-12-26T00:00:00Z'
      })
    ).toBe('2026-12-26_BIR_2303_COR_v2_My_BIR_2303_Final_.pdf');
  });
});
