import { describe, expect, it } from 'vitest';
import { maskBirTin, maskFreeTextSpi, maskSpiDeep } from '../pii.js';

describe('@klerkph/contracts Philippine SPI Redaction Engine (RA 10173)', () => {
  it('masks 14-digit EOPT BIR TINs and legacy 12-digit TINs while retaining suffix & branch', () => {
    expect(maskBirTin('123-456-789-00000')).toBe('***-***-789-00000');
    expect(maskBirTin('123-456-789-000')).toBe('***-***-789-000');
    expect(maskBirTin('12345678900001')).toBe('***-***-789-00001');
  });

  it('masks inline Philippine government IDs and mobile numbers in free text', () => {
    const raw =
      'TIN 214-889-321-00000, PhilSys 1234-5678-9012-3456, SSS 34-1234567-8, PhilHealth 12-123456789-0, Pag-IBIG 1212-3434-5656, Mobile +63 917 555 8899 or 0918-444-1122';
    const masked = maskFreeTextSpi(raw);

    expect(masked).toContain('***-***-321-00000');
    expect(masked).toContain('****-****-****-3456');
    expect(masked).toContain('**-*****67-8');
    expect(masked).toContain('**-*******89-0');
    expect(masked).toContain('****-****-5656');
    expect(masked).toContain('+63 *** *** 8899');
    expect(masked).toContain('+63 *** *** 1122');
    expect(masked).not.toContain('214-889');
    expect(masked).not.toContain('1234-5678');
  });

  it('recursively masks SPI and scrubs secrets in nested JSON objects', () => {
    const payload = {
      registered_taxpayer_name: 'Maharlika Cloud Technologies, Inc.',
      tin_masked: '214-889-321-00000',
      driveAccessToken: 'ya29.secret_oauth_token',
      authorization: 'Bearer abc',
      bank_account: '001234567890',
      notes: 'Contact Juan at 0917 222 9090 regarding TIN 214-889-321-00000'
    };

    const scrubbed = maskSpiDeep(payload);
    expect(scrubbed.tin_masked).toBe('***-***-321-00000');
    expect(scrubbed.authorization).toBe('[REDACTED_SPI_OR_SECRET]');
    expect(scrubbed.bank_account).toBe('[REDACTED_SPI_OR_SECRET]');
    expect(scrubbed.notes).not.toContain('214-889');
    expect(scrubbed.notes).not.toContain('0917 222');
    expect(scrubbed.notes).toContain('+63 *** *** 9090');
  });
});
