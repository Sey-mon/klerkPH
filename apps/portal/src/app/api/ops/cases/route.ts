import { NextResponse } from 'next/server';
import { ProvisionCaseRequestSchema } from '@klerkph/contracts';
import { callN8nWebhook } from '@/lib/n8n-client';

export async function POST(req: Request) {
  const parsed = ProvisionCaseRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid case provisioning payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const n8nRes = await callN8nWebhook({
    path: '/v1/cases/provision',
    body: parsed.data,
    idempotencyKey: `provision:${parsed.data.primaryDomain.toLowerCase()}:${Date.now()}`
  });

  if (!n8nRes.ok) {
    return NextResponse.json({ error: 'WF-01 Case Provisioner failed', details: n8nRes.data }, { status: 502 });
  }

  return NextResponse.json(n8nRes.data);
}
