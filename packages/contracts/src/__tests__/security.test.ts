import { describe, expect, it } from 'vitest';
import {
  buildSignedWebhookHeaders,
  generateInviteToken,
  hashClientIp,
  KLERKPH_HEADERS,
  sha256Hex,
  signWebhookPayload,
  verifyWebhookSignature
} from '../security.js';

describe('@klerkph/contracts security & HMAC webhook protocol', () => {
  const secret = 'klerkph_test_secret_key_must_be_at_least_32_bytes_long';

  it('signs and verifies valid HMAC-SHA256 webhook payloads', () => {
    const rawBody = JSON.stringify({ caseId: '123', action: 'ingest' });
    const nowSec = 1_760_000_000;
    const { timestamp, signature } = signWebhookPayload({ secret, rawBody, timestampSec: nowSec });

    const verified = verifyWebhookSignature({
      secret,
      rawBody,
      timestampHeader: timestamp,
      signatureHeader: signature,
      nowSec: nowSec + 120
    });
    expect(verified).toEqual({ valid: true });
  });

  it('rejects replayed timestamps outside the 5-minute window', () => {
    const rawBody = '{"ok":true}';
    const nowSec = 1_760_000_000;
    const { timestamp, signature } = signWebhookPayload({
      secret,
      rawBody,
      timestampSec: nowSec - 301
    });

    const verified = verifyWebhookSignature({
      secret,
      rawBody,
      timestampHeader: timestamp,
      signatureHeader: signature,
      nowSec
    });
    expect(verified.valid).toBe(false);
    expect(verified.reason).toContain('replay window');
  });

  it('rejects tampered payloads even with valid timestamp', () => {
    const nowSec = 1_760_000_000;
    const { timestamp, signature } = signWebhookPayload({
      secret,
      rawBody: '{"amount":480000}',
      timestampSec: nowSec
    });

    const verified = verifyWebhookSignature({
      secret,
      rawBody: '{"amount":100}',
      timestampHeader: timestamp,
      signatureHeader: signature,
      nowSec
    });
    expect(verified.valid).toBe(false);
  });

  it('builds complete signed headers and hashes invite tokens & IPs safely', () => {
    const headers = buildSignedWebhookHeaders({
      secret,
      rawBody: '{"hello":"world"}',
      idempotencyKey: 'portal:case-1:file-1'
    });
    expect(headers[KLERKPH_HEADERS.SIGNATURE]).toMatch(/^v1=[a-f0-9]{64}$/);
    expect(headers[KLERKPH_HEADERS.IDEMPOTENCY_KEY]).toBe('portal:case-1:file-1');
    expect(headers[KLERKPH_HEADERS.CORRELATION_ID]).toBeTruthy();

    const { token, tokenHash } = generateInviteToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(tokenHash).toBe(sha256Hex(token));
    expect(tokenHash).not.toBe(token);

    const ipHash = hashClientIp('203.177.10.5', secret);
    expect(ipHash).toMatch(/^[a-f0-9]{64}$/);
  });
});
