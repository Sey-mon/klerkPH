/**
 * Deterministic Philippine Sensitive Personal Information (SPI) & Financial
 * Redaction Engine — built for RA 10173 (Data Privacy Act of 2012).
 *
 * Executed before persisting AI extractions to Supabase, syncing Google Sheets,
 * dispatching Slack/Discord alerts, or recording Dead-Letter Queue payloads.
 */

// 14-digit BIR TIN (RA 11976 EOPT 5-digit branch code) or legacy 12-digit / 9-digit TIN
const BIR_TIN_14_REGEX = /\b(\d{3})-(\d{3})-(\d{3})-(\d{5})\b/g;
const BIR_TIN_12_REGEX = /\b(\d{3})-(\d{3})-(\d{3})-(\d{3})\b/g;
// PhilSys National ID (PSN) — 16 digits grouped 4-4-4-4
const PHILSYS_PSN_REGEX = /\b(\d{4})-(\d{4})-(\d{4})-(\d{4})\b/g;
// SSS Number — XX-XXXXXXX-X
const SSS_REGEX = /\b(\d{2})-(\d{5})(\d{2})-(\d)\b/g;
// PhilHealth Number — XX-XXXXXXXXX-X
const PHILHEALTH_REGEX = /\b(\d{2})-(\d{7})(\d{2})-(\d)\b/g;
// Pag-IBIG / HDMF MID — XXXX-XXXX-XXXX
const PAGIBIG_REGEX = /\b(\d{4})-(\d{4})-(\d{4})\b/g;
// Philippine Mobile Numbers (+63 9XX XXX XXXX or 09XX-XXX-XXXX)
const PH_MOBILE_REGEX = /(?:\+63[\s-]?|0)(9\d{2})[\s-]?(\d{3})[\s-]?(\d{4})\b/g;

const SENSITIVE_KEY_PATTERN =
  /(?:^|_|-)(?:token|access_token|refresh_token|secret|password|authorization|api_key|tin_raw|raw_tin|psn|philsys|sss|philhealth|pagibig|hdmf|bank_account|account_number|iban|routing_number|card_number)(?:$|_|-)/i;

/**
 * Masks Philippine BIR TIN while preserving the last 3 core digits + branch code
 * for Finance verification without exposing full SPI.
 * Example: `123-456-789-00000` -> `***-***-789-00000`
 */
export function maskBirTin(tin: string): string {
  const trimmed = tin.trim();
  if (/^\d{3}-\d{3}-\d{3}-\d{5}$/.test(trimmed)) {
    const parts = trimmed.split('-');
    return `***-***-${parts[2]}-${parts[3]}`;
  }
  if (/^\d{3}-\d{3}-\d{3}-\d{3}$/.test(trimmed)) {
    const parts = trimmed.split('-');
    return `***-***-${parts[2]}-${parts[3]}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 14) {
    return `***-***-${digits.slice(6, 9)}-${digits.slice(9, 14)}`;
  }
  if (digits.length === 12) {
    return `***-***-${digits.slice(6, 9)}-${digits.slice(9, 12)}`;
  }
  if (digits.length === 9) {
    return `***-***-${digits.slice(6, 9)}`;
  }
  return maskLastFour(trimmed);
}

export function maskLastFour(value: string): string {
  const clean = value.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(clean.length - 4, 8))}${clean.slice(-4)}`;
}

/**
 * Scans free text for inline Philippine government IDs and mobile numbers
 * and deterministically masks them.
 */
export function maskFreeTextSpi(text: string): string {
  return text
    .replace(BIR_TIN_14_REGEX, '***-***-$3-$4')
    .replace(BIR_TIN_12_REGEX, '***-***-$3-$4')
    .replace(PHILSYS_PSN_REGEX, '****-****-****-$4')
    .replace(PHILHEALTH_REGEX, '**-*******$3-$4')
    .replace(SSS_REGEX, '**-*****$3-$4')
    .replace(PAGIBIG_REGEX, '****-****-$3')
    .replace(PH_MOBILE_REGEX, '+63 *** *** $3');
}

/**
 * Recursively walks arbitrary JSON payloads, scrubbing secret keys and masking
 * Philippine SPI fields and inline free-text matches.
 */
export function maskSpiDeep<T>(input: T): T {
  if (input === null || input === undefined) return input;

  if (typeof input === 'string') {
    return maskFreeTextSpi(input) as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => maskSpiDeep(item)) as unknown as T;
  }

  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key === 'tin_masked' && typeof value === 'string') {
        out[key] = maskBirTin(value);
        continue;
      }
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        if (typeof value === 'string' && value.length > 0) {
          out[key] = '[REDACTED_SPI_OR_SECRET]';
        } else {
          out[key] = value === null ? null : '[REDACTED_SPI_OR_SECRET]';
        }
        continue;
      }
      out[key] = maskSpiDeep(value);
    }
    return out as T;
  }

  return input;
}
