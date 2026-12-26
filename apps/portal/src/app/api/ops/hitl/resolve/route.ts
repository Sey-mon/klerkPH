import { NextResponse } from 'next/server';
import { HitlResolveRequestSchema } from '@klerkph/contracts';
import { callN8nWebhook } from '@/lib/n8n-client';

export async function POST(req: Request) {
  const parsed = HitlResolveRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid HITL decision payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const n8nRes = await callN8nWebhook({
    path: '/v1/hitl/resolve',
    body: parsed.data,
    idempotencyKey: `hitl:${parsed.data.reviewId}:${parsed.data.decision}`
  });

  if (!n8nRes.ok) {
    return NextResponse.json({ error: 'WF-06 HITL Resolver failed', details: n8nRes.data }, { status: 502 });
  }

  return NextResponse.json(n8nRes.data);
}
