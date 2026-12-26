import { buildSignedWebhookHeaders } from '@klerkph/contracts';

export async function callN8nWebhook<TResponse = Record<string, unknown>>(params: {
  path: string;
  body: unknown;
  idempotencyKey: string;
  correlationId?: string;
}): Promise<{ ok: boolean; status: number; data: TResponse; simulated?: boolean }> {
  const baseUrl = process.env.N8N_WEBHOOK_BASE_URL;
  const secret = process.env.KLERKPH_HMAC_SECRET;

  if (!baseUrl || !secret) {
    return {
      ok: true,
      status: 200,
      simulated: true,
      data: { ok: true, simulated: true, message: 'Preview mode — configure N8N_WEBHOOK_BASE_URL & KLERKPH_HMAC_SECRET to dispatch live n8n workflows.' } as TResponse
    };
  }

  const rawBody = JSON.stringify(params.body);
  const headers = buildSignedWebhookHeaders({
    secret,
    rawBody,
    idempotencyKey: params.idempotencyKey,
    correlationId: params.correlationId
  });

  const cleanBase = baseUrl.replace(/\/$/, '');
  const cleanPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  const res = await fetch(`${cleanBase}${cleanPath}`, {
    method: 'POST',
    headers,
    body: rawBody,
    cache: 'no-store'
  });

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }

  return {
    ok: res.ok,
    status: res.status,
    data: parsed as TResponse
  };
}
