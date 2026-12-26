import { NextResponse } from 'next/server';
import {
  InitResumableUploadRequestSchema,
  sha256Hex,
  validateFileMetadata
} from '@klerkph/contracts';
import { createServiceSupabase } from '@/lib/supabase-server';
import { callN8nWebhook } from '@/lib/n8n-client';

export async function POST(req: Request) {
  const body = (await req.json()) as Record<string, unknown>;
  const token = String(body.token ?? '');
  const clientOrigin = req.headers.get('origin') ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

  const parsed = InitResumableUploadRequestSchema.safeParse({
    caseId: body.caseId,
    docType: body.docType,
    originalFilename: body.originalFilename,
    mimeType: body.mimeType,
    sizeBytes: body.sizeBytes,
    clientOrigin
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid upload request', details: parsed.error.flatten() }, { status: 400 });
  }

  const allow = validateFileMetadata({
    docType: parsed.data.docType,
    filename: parsed.data.originalFilename,
    mimeType: parsed.data.mimeType,
    sizeBytes: parsed.data.sizeBytes
  });

  if (!allow.valid) {
    return NextResponse.json({ error: allow.reason }, { status: 422 });
  }

  const sb = createServiceSupabase();
  if (sb) {
    const { data: caseRow } = await sb
      .from('onboarding_cases')
      .select('id')
      .eq('id', parsed.data.caseId)
      .eq('intake_token_hash', sha256Hex(token))
      .maybeSingle();

    if (!caseRow) {
      return NextResponse.json({ error: 'Unauthorized portal token for this case.' }, { status: 403 });
    }
  }

  const n8nRes = await callN8nWebhook<{ ok: boolean; documentId?: string; sessionUri?: string; simulated?: boolean }>({
    path: '/v1/storage/init-resumable',
    body: parsed.data,
    idempotencyKey: `upload-init:${parsed.data.caseId}:${parsed.data.docType}:${Date.now()}`
  });

  if (!n8nRes.ok) {
    return NextResponse.json({ error: 'Failed to initialize Drive resumable session', details: n8nRes.data }, { status: 502 });
  }

  return NextResponse.json(n8nRes.data);
}
