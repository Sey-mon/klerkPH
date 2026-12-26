import { NextResponse } from 'next/server';
import { IngestCompleteRequestSchema } from '@klerkph/contracts';
import { callN8nWebhook } from '@/lib/n8n-client';

export async function POST(req: Request) {
  const parsed = IngestCompleteRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid ingest-complete payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const n8nRes = await callN8nWebhook({
    path: '/v1/documents/ingest-complete',
    body: parsed.data,
    idempotencyKey: `portal:${parsed.data.caseId}:${parsed.data.driveFileId}`
  });

  if (!n8nRes.ok) {
    return NextResponse.json({ error: 'Ingestion gateway rejected completion event', details: n8nRes.data }, { status: 502 });
  }

  return NextResponse.json(n8nRes.data);
}
