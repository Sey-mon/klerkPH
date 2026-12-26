import { NextResponse } from 'next/server';
import { DlqReplayRequestSchema } from '@klerkph/contracts';
import { callN8nWebhook } from '@/lib/n8n-client';

export async function POST(req: Request) {
  const parsed = DlqReplayRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid DLQ replay payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const n8nRes = await callN8nWebhook({
    path: '/v1/dlq/replay',
    body: parsed.data,
    idempotencyKey: `dlq-replay:${parsed.data.dlqJobId}:${Date.now()}`
  });

  if (!n8nRes.ok) {
    return NextResponse.json({ error: 'WF-09 DLQ Replay failed', details: n8nRes.data }, { status: 502 });
  }

  return NextResponse.json(n8nRes.data);
}
