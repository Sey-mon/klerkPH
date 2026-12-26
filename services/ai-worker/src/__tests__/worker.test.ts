import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { buildSignedWebhookHeaders, sha256Hex } from '@klerkph/contracts';
import { createAiWorkerServer } from '../server.js';
import type { StreamTransport } from '../drive-stream.js';
import type { GeminiClientTransport } from '../gemini-client.js';

function streamFromBytes(bytes: Uint8Array): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 12));
      controller.enqueue(bytes.subarray(12));
      controller.close();
    }
  });
  return new Response(stream, { status: 200 });
}

describe('@klerkph/ai-worker streaming sidecar', () => {
  const hmacSecret = 'klerkph_worker_test_hmac_secret_32_bytes_minimum';
  let activeServer: ReturnType<typeof createAiWorkerServer> | null = null;

  afterEach(async () => {
    if (activeServer) {
      await new Promise<void>((resolve) => activeServer?.close(() => resolve()));
      activeServer = null;
    }
  });

  async function startServer(deps: {
    streamTransport: StreamTransport;
    geminiTransport: GeminiClientTransport;
  }): Promise<string> {
    activeServer = createAiWorkerServer({
      hmacSecret,
      geminiApiKey: 'test-gemini-key',
      primaryModel: 'gemini-2.5-pro',
      fallbackModel: 'gemini-2.5-flash',
      streamTransport: deps.streamTransport,
      geminiTransport: deps.geminiTransport
    });
    await new Promise<void>((resolve) => activeServer!.listen(0, '127.0.0.1', () => resolve()));
    const { port } = activeServer.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  const basePayload = {
    caseId: '22222222-2222-4222-8222-222222222201',
    documentId: '33333333-3333-4333-8333-333333333301',
    docType: 'BIR_2303_COR',
    driveFileId: 'drive_file_bir_001',
    driveAccessToken: 'ya29.mock_access_token_xyz',
    expectedMimeType: 'application/pdf',
    expectedSizeBytes: 128,
    caseContext: {
      organizationLegalName: 'Maharlika Cloud Technologies, Inc.',
      entityType: 'domestic_corporation',
      vatStatus: 'vat',
      expectedBudgetAmount: 480000,
      currency: 'PHP',
      isExportClient: false
    }
  };

  it('rejects unsigned requests with HTTP 401', async () => {
    const baseUrl = await startServer({
      streamTransport: {} as StreamTransport,
      geminiTransport: {} as GeminiClientTransport
    });

    const res = await fetch(`${baseUrl}/v1/analyze-document`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(basePayload)
    });
    expect(res.status).toBe(401);
  });

  it('blocks spoofed Windows executable disguised as PDF before touching Gemini', async () => {
    let geminiTouched = false;
    const fakeExe = new Uint8Array([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00,
      0x04, 0x00, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00, 0xb8, 0x00
    ]);

    const baseUrl = await startServer({
      streamTransport: {
        fetchDriveMedia: async () => streamFromBytes(fakeExe),
        initGeminiResumableUpload: async () => {
          geminiTouched = true;
          return 'https://mock-upload';
        },
        uploadGeminiChunk: async () => ({})
      },
      geminiTransport: {
        getFileStatus: async () => ({ state: 'ACTIVE' }),
        deleteFile: async () => undefined,
        generateContent: async () => ({ rawText: '{}', tokenUsage: {} }),
        sleep: async () => undefined
      }
    });

    const rawBody = JSON.stringify(basePayload);
    const res = await fetch(`${baseUrl}/v1/analyze-document`, {
      method: 'POST',
      headers: buildSignedWebhookHeaders({
        secret: hmacSecret,
        rawBody,
        idempotencyKey: 'test-spoof-1'
      }),
      body: rawBody
    });

    expect(res.status).toBe(422);
    const json = (await res.json()) as { errorCode: string };
    expect(json.errorCode).toBe('SPOOFED_OR_INVALID_FILE');
    expect(geminiTouched).toBe(false);
  });

  it('streams PDF, computes RA 8792 SHA-256, falls back on 429, masks TIN & deletes Gemini file', async () => {
    const validPdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj << /Title (BIR 2303) >> endobj\n%%EOF');
    const deletedFiles: string[] = [];
    const modelsCalled: string[] = [];
    let pollCount = 0;

    const baseUrl = await startServer({
      streamTransport: {
        fetchDriveMedia: async () => streamFromBytes(validPdf),
        initGeminiResumableUpload: async () => 'https://mock-gemini-resumable',
        uploadGeminiChunk: async ({ isFinal }) =>
          isFinal ? { fileUri: 'https://gemini/files/abc', fileName: 'files/abc' } : {}
      },
      geminiTransport: {
        getFileStatus: async () => {
          pollCount++;
          return { state: pollCount >= 2 ? 'ACTIVE' : 'PROCESSING' };
        },
        deleteFile: async (_key, name) => {
          deletedFiles.push(name);
        },
        generateContent: async ({ model }) => {
          modelsCalled.push(model);
          if (model === 'gemini-2.5-pro') {
            const err = new Error('Rate limited') as Error & { status?: number };
            err.status = 429;
            throw err;
          }
          return {
            rawText: JSON.stringify({
              registered_taxpayer_name: 'MAHARLIKA CLOUD TECHNOLOGIES INC',
              trade_name: 'Maharlika Cloud',
              tin_masked: '123-456-789-00000', // Worker MUST mask this deterministically!
              tin_branch_code: '00000',
              tin_has_5_digit_branch: true,
              rdo_code: '044',
              registered_address: 'BGC, Taguig City',
              tax_type: 'vat',
              registration_date: '2021-04-01',
              line_of_business: 'Software Engineering',
              ewt_agent_status: true,
              confidence_score: 0.96
            }),
            tokenUsage: { promptTokenCount: 1200, candidatesTokenCount: 180, totalTokenCount: 1380 }
          };
        },
        sleep: async () => undefined
      }
    });

    const rawBody = JSON.stringify(basePayload);
    const res = await fetch(`${baseUrl}/v1/analyze-document`, {
      method: 'POST',
      headers: buildSignedWebhookHeaders({
        secret: hmacSecret,
        rawBody,
        idempotencyKey: 'test-happy-1'
      }),
      body: rawBody
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      sha256Hash: string;
      modelUsed: string;
      extractedPayload: { tin_masked: string };
      compliance: { autoApprovable: boolean; flags: unknown[] };
    };

    expect(data.sha256Hash).toBe(sha256Hex(validPdf));
    expect(data.modelUsed).toBe('gemini-2.5-flash');
    expect(modelsCalled.filter((m) => m === 'gemini-2.5-pro').length).toBe(3);
    expect(data.extractedPayload.tin_masked).toBe('***-***-789-00000');
    expect(data.compliance.autoApprovable).toBe(true);
    expect(deletedFiles).toEqual(['files/abc']);
  });
});
