import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import {
  AnalyzeDocumentRequestSchema,
  evaluatePhComplianceRules,
  KLERKPH_HEADERS,
  verifyWebhookSignature,
  type CaseRuleContext
} from '@klerkph/contracts';
import {
  defaultStreamTransport,
  FileTooLargeError,
  SpoofedFileError,
  streamDriveFileToGemini,
  type StreamTransport
} from './drive-stream.js';
import {
  defaultGeminiTransport,
  runStructuredGeminiExtraction,
  waitForGeminiFileActive,
  type GeminiClientTransport
} from './gemini-client.js';
import { PROMPT_VERSION } from './prompts.js';

export interface AiWorkerConfig {
  hmacSecret: string;
  geminiApiKey: string;
  primaryModel: string;
  fallbackModel: string;
  streamTransport?: StreamTransport;
  geminiTransport?: GeminiClientTransport;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

async function readRawBody(req: IncomingMessage, maxBytes = 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > maxBytes) {
      throw new Error('Request JSON payload exceeded 1 MB limit.');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createAiWorkerServer(config: AiWorkerConfig) {
  const streamTransport = config.streamTransport ?? defaultStreamTransport;
  const geminiTransport = config.geminiTransport ?? defaultGeminiTransport;

  return createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = req.url ?? '/';

    if (method === 'GET' && url === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        service: 'klerkph-ai-worker',
        promptVersion: PROMPT_VERSION,
        primaryModel: config.primaryModel,
        fallbackModel: config.fallbackModel
      });
      return;
    }

    if (method === 'POST' && url === '/v1/analyze-document') {
      const startedAt = Date.now();
      let rawBody: string;
      try {
        rawBody = await readRawBody(req);
      } catch (err) {
        sendJson(res, 413, { error: (err as Error).message });
        return;
      }

      const verifyResult = verifyWebhookSignature({
        secret: config.hmacSecret,
        rawBody,
        timestampHeader: req.headers[KLERKPH_HEADERS.TIMESTAMP] as string | undefined,
        signatureHeader: req.headers[KLERKPH_HEADERS.SIGNATURE] as string | undefined
      });

      if (!verifyResult.valid) {
        sendJson(res, 401, { error: 'Unauthorized HMAC signature', reason: verifyResult.reason });
        return;
      }

      const correlationId =
        (req.headers[KLERKPH_HEADERS.CORRELATION_ID] as string | undefined) ?? 'unknown';

      let parsedInput;
      try {
        parsedInput = AnalyzeDocumentRequestSchema.parse(JSON.parse(rawBody));
      } catch (err) {
        sendJson(res, 400, { error: 'Invalid request contract', details: String(err) });
        return;
      }

      if (!config.geminiApiKey) {
        sendJson(res, 503, { error: 'GEMINI_API_KEY is not configured on ai-worker.' });
        return;
      }

      // Skip Gemini for raw binary ZIP archives (vaulted directly to 5 TB Drive)
      if (parsedInput.docType === 'BRAND_ASSETS_ZIP') {
        sendJson(res, 200, {
          correlationId,
          skippedAi: true,
          reason: 'Binary archive vaulted directly without LLM extraction.',
          processingMs: Date.now() - startedAt
        });
        return;
      }

      let uploadedFileName: string | null = null;
      try {
        const streamed = await streamDriveFileToGemini({
          driveFileId: parsedInput.driveFileId,
          driveAccessToken: parsedInput.driveAccessToken,
          geminiApiKey: config.geminiApiKey,
          docType: parsedInput.docType,
          expectedMimeType: parsedInput.expectedMimeType,
          displayName: `${parsedInput.docType}_${parsedInput.documentId}`,
          transport: streamTransport
        });
        uploadedFileName = streamed.fileName;

        await waitForGeminiFileActive({
          apiKey: config.geminiApiKey,
          fileName: streamed.fileName,
          transport: geminiTransport
        });

        const extractionResult = await runStructuredGeminiExtraction({
          apiKey: config.geminiApiKey,
          primaryModel: config.primaryModel,
          fallbackModel: config.fallbackModel,
          docType: parsedInput.docType,
          fileUri: streamed.fileUri,
          mimeType: parsedInput.expectedMimeType,
          transport: geminiTransport
        });

        const compliance = evaluatePhComplianceRules({
          docType: parsedInput.docType,
          extraction: extractionResult.extractedPayload,
          context: parsedInput.caseContext as CaseRuleContext
        });

        sendJson(res, 200, {
          correlationId,
          sha256Hash: streamed.sha256Hash,
          totalBytes: streamed.totalBytes,
          modelUsed: extractionResult.modelUsed,
          promptVersion: PROMPT_VERSION,
          schemaVersion: '1.0.0-ph',
          extractedPayload: extractionResult.extractedPayload,
          compliance,
          tokenUsage: extractionResult.tokenUsage,
          processingMs: Date.now() - startedAt
        });
      } catch (err) {
        if (err instanceof SpoofedFileError || err instanceof FileTooLargeError) {
          sendJson(res, 422, {
            correlationId,
            errorCode: 'SPOOFED_OR_INVALID_FILE',
            error: err.message,
            processingMs: Date.now() - startedAt
          });
          return;
        }
        sendJson(res, 502, {
          correlationId,
          error: err instanceof Error ? err.message : 'Unexpected ai-worker error',
          processingMs: Date.now() - startedAt
        });
      } finally {
        // RA 10173 ephemeral hygiene: always purge temporary Gemini File API object
        if (uploadedFileName) {
          await geminiTransport.deleteFile(config.geminiApiKey, uploadedFileName);
        }
      }
      return;
    }

    sendJson(res, 404, { error: 'Not Found' });
  });
}
