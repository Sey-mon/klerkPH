import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

export const KLERKPH_HEADERS = {
  TIMESTAMP: 'x-klerkph-timestamp',
  SIGNATURE: 'x-klerkph-signature',
  CORRELATION_ID: 'x-klerkph-correlation-id',
  IDEMPOTENCY_KEY: 'x-klerkph-idempotency-key'
} as const;

export const DEFAULT_MAX_REPLAY_DRIFT_SEC = 300; // 5 minutes

export function sha256Hex(input: string | Uint8Array): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Generates a cryptographically strong 32-byte URL-safe portal token
 * plus its SHA-256 hash. Only `tokenHash` is persisted in Supabase.
 */
export function generateInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: sha256Hex(token) };
}

/**
 * Privacy-by-design IP hashing for RA 10173 consent evidentiary records.
 */
export function hashClientIp(ipAddress: string, salt: string): string {
  return createHmac('sha256', salt).update(ipAddress.trim()).digest('hex');
}

export function signWebhookPayload(params: {
  secret: string;
  rawBody: string;
  timestampSec?: number;
}): { timestamp: string; signature: string } {
  const timestamp = String(params.timestampSec ?? Math.floor(Date.now() / 1000));
  const digest = createHmac('sha256', params.secret)
    .update(`${timestamp}.${params.rawBody}`)
    .digest('hex');
  return {
    timestamp,
    signature: `v1=${digest}`
  };
}

export interface WebhookVerifyResult {
  valid: boolean;
  reason?: string;
}

export function verifyWebhookSignature(params: {
  secret: string;
  rawBody: string;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  nowSec?: number;
  maxDriftSec?: number;
}): WebhookVerifyResult {
  if (!params.secret || params.secret.length < 16) {
    return { valid: false, reason: 'Server HMAC secret is not configured.' };
  }
  if (!params.timestampHeader || !params.signatureHeader) {
    return { valid: false, reason: 'Missing required HMAC timestamp or signature header.' };
  }

  const parsedTs = Number(params.timestampHeader);
  if (!Number.isInteger(parsedTs) || parsedTs <= 0) {
    return { valid: false, reason: 'Malformed timestamp header.' };
  }

  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const maxDriftSec = params.maxDriftSec ?? DEFAULT_MAX_REPLAY_DRIFT_SEC;
  if (Math.abs(nowSec - parsedTs) > maxDriftSec) {
    return { valid: false, reason: 'Webhook timestamp outside allowed replay window.' };
  }

  if (!params.signatureHeader.startsWith('v1=')) {
    return { valid: false, reason: 'Unsupported signature version prefix.' };
  }

  const expected = signWebhookPayload({
    secret: params.secret,
    rawBody: params.rawBody,
    timestampSec: parsedTs
  }).signature;

  const providedBuf = Buffer.from(params.signatureHeader, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (providedBuf.length !== expectedBuf.length) {
    return { valid: false, reason: 'Signature length mismatch.' };
  }

  const match = timingSafeEqual(providedBuf, expectedBuf);
  return match ? { valid: true } : { valid: false, reason: 'Invalid HMAC signature.' };
}

export function buildSignedWebhookHeaders(params: {
  secret: string;
  rawBody: string;
  idempotencyKey: string;
  correlationId?: string;
  timestampSec?: number;
}): Record<string, string> {
  const { timestamp, signature } = signWebhookPayload({
    secret: params.secret,
    rawBody: params.rawBody,
    timestampSec: params.timestampSec
  });
  return {
    'content-type': 'application/json',
    [KLERKPH_HEADERS.TIMESTAMP]: timestamp,
    [KLERKPH_HEADERS.SIGNATURE]: signature,
    [KLERKPH_HEADERS.CORRELATION_ID]: params.correlationId ?? randomUUID(),
    [KLERKPH_HEADERS.IDEMPOTENCY_KEY]: params.idempotencyKey
  };
}
