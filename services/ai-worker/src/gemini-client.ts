import {
  EXTRACTION_SCHEMA_BY_DOCTYPE,
  GEMINI_RESPONSE_SCHEMAS,
  maskSpiDeep,
  type AnyDocumentExtraction,
  type DocType
} from '@klerkph/contracts';
import { DOC_TYPE_PROMPTS } from './prompts.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export interface GeminiTokenUsage {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export interface GeminiClientTransport {
  getFileStatus: (apiKey: string, fileName: string) => Promise<{ state: string; error?: string }>;
  deleteFile: (apiKey: string, fileName: string) => Promise<void>;
  generateContent: (params: {
    apiKey: string;
    model: string;
    fileUri: string;
    mimeType: string;
    prompt: string;
    responseSchema: Record<string, unknown>;
  }) => Promise<{ rawText: string; tokenUsage: GeminiTokenUsage }>;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const defaultGeminiTransport: GeminiClientTransport = {
  async getFileStatus(apiKey, fileName) {
    const cleanName = fileName.startsWith('files/') ? fileName : `files/${fileName}`;
    const res = await fetch(`${GEMINI_API_BASE}/${cleanName}?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) {
      throw new Error(`Gemini file status check failed (HTTP ${res.status})`);
    }
    const json = (await res.json()) as { state?: string; error?: { message?: string } };
    return { state: json.state ?? 'PROCESSING', error: json.error?.message };
  },

  async deleteFile(apiKey, fileName) {
    const cleanName = fileName.startsWith('files/') ? fileName : `files/${fileName}`;
    await fetch(`${GEMINI_API_BASE}/${cleanName}?key=${encodeURIComponent(apiKey)}`, {
      method: 'DELETE'
    }).catch(() => undefined);
  },

  async generateContent({ apiKey, model, fileUri, mimeType, prompt, responseSchema }) {
    const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { file_data: { mime_type: mimeType, file_uri: fileUri } },
              { text: prompt }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(`Gemini generateContent failed (HTTP ${res.status}): ${errText.slice(0, 300)}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: GeminiTokenUsage;
    };

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) {
      throw new Error('Gemini returned empty candidate text.');
    }
    return {
      rawText,
      tokenUsage: json.usageMetadata ?? {}
    };
  },

  sleep: defaultSleep
};

export async function waitForGeminiFileActive(params: {
  apiKey: string;
  fileName: string;
  maxAttempts?: number;
  transport?: GeminiClientTransport;
}): Promise<void> {
  const transport = params.transport ?? defaultGeminiTransport;
  const sleep = transport.sleep ?? defaultSleep;
  const maxAttempts = params.maxAttempts ?? 24;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const status = await transport.getFileStatus(params.apiKey, params.fileName);
    if (status.state === 'ACTIVE') return;
    if (status.state === 'FAILED') {
      throw new Error(`Gemini File API indexing FAILED: ${status.error ?? 'unknown error'}`);
    }
    const delayMs = Math.min(1000 * Math.pow(1.4, attempt), 10_000);
    await sleep(delayMs);
  }
  throw new Error(`Timed out waiting for Gemini file ${params.fileName} to reach ACTIVE state.`);
}

export async function runStructuredGeminiExtraction(params: {
  apiKey: string;
  primaryModel: string;
  fallbackModel: string;
  docType: DocType;
  fileUri: string;
  mimeType: string;
  maxRetriesPerModel?: number;
  transport?: GeminiClientTransport;
}): Promise<{
  modelUsed: string;
  extractedPayload: AnyDocumentExtraction;
  tokenUsage: GeminiTokenUsage;
}> {
  const transport = params.transport ?? defaultGeminiTransport;
  const sleep = transport.sleep ?? defaultSleep;
  const zodSchema = EXTRACTION_SCHEMA_BY_DOCTYPE[params.docType];
  const responseSchema = GEMINI_RESPONSE_SCHEMAS[params.docType];

  if (!zodSchema || !responseSchema) {
    throw new Error(`No structured extraction schema configured for docType=${params.docType}`);
  }

  const prompt = DOC_TYPE_PROMPTS[params.docType];
  const modelsToTry =
    params.fallbackModel && params.fallbackModel !== params.primaryModel
      ? [params.primaryModel, params.fallbackModel]
      : [params.primaryModel];
  const maxRetries = params.maxRetriesPerModel ?? 3;

  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const { rawText, tokenUsage } = await transport.generateContent({
          apiKey: params.apiKey,
          model,
          fileUri: params.fileUri,
          mimeType: params.mimeType,
          prompt,
          responseSchema
        });

        const parsedJson = JSON.parse(rawText) as unknown;
        const validated = zodSchema.parse(parsedJson) as AnyDocumentExtraction;
        // Deterministically mask all Philippine SPI BEFORE leaving the AI Worker boundary
        const masked = maskSpiDeep(validated);

        return {
          modelUsed: model,
          extractedPayload: masked,
          tokenUsage
        };
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const isRetriable =
          status === 429 ||
          (status !== undefined && status >= 500) ||
          err instanceof SyntaxError;

        if (!isRetriable || attempt === maxRetries) {
          break; // Advance to fallback model or fail cleanly into DLQ
        }
        const backoffMs = Math.min(500 * Math.pow(2, attempt - 1), 4000);
        await sleep(backoffMs);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini extraction failed across all models.');
}
