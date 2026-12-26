import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ConsentSubmitRequestSchema, hashClientIp, sha256Hex } from '@klerkph/contracts';
import { createServiceSupabase } from '@/lib/supabase-server';

export async function POST(req: Request) {
  let parsed;
  try {
    parsed = ConsentSubmitRequestSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json({ error: 'Invalid consent payload', details: String(err) }, { status: 400 });
  }

  const sb = createServiceSupabase();
  if (!sb) {
    return NextResponse.json({
      ok: true,
      simulated: true,
      recordedAt: new Date().toISOString(),
      consents: parsed.consents
    });
  }

  const tokenHash = sha256Hex(parsed.token);
  const { data: caseRow } = await sb
    .from('onboarding_cases')
    .select('id, status')
    .eq('intake_token_hash', tokenHash)
    .maybeSingle();

  if (!caseRow) {
    return NextResponse.json({ error: 'Invalid or expired onboarding token.' }, { status: 404 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? '127.0.0.1';
  const ipHash = hashClientIp(ip, process.env.KLERKPH_HMAC_SECRET ?? 'klerkph-ip-salt');
  const userAgent = req.headers.get('user-agent') ?? 'unknown';

  const rows = parsed.consents.map((c) => ({
    case_id: caseRow.id,
    consent_type: c.consentType,
    policy_version: parsed.policyVersion,
    granted: c.granted,
    subject_name: parsed.subjectName,
    subject_email: parsed.subjectEmail,
    ip_hash: ipHash,
    user_agent: userAgent
  }));

  const { error } = await sb.from('consent_records').insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (caseRow.status === 'INVITED') {
    await sb.from('onboarding_cases').update({ status: 'INTAKE_IN_PROGRESS' }).eq('id', caseRow.id);
  }

  await sb.from('audit_events').insert({
    case_id: caseRow.id,
    correlation_id: randomUUID(),
    actor_type: 'client',
    actor_id: parsed.subjectEmail,
    event_type: 'NPC_2023_04_CONSENT_RECORDED',
    payload_redacted: {
      policy_version: parsed.policyVersion,
      consents: parsed.consents
    }
  });

  return NextResponse.json({ ok: true, recordedAt: new Date().toISOString() });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as { token?: string; consentType?: string; subjectEmail?: string };
  if (!body.token || !body.consentType) {
    return NextResponse.json({ error: 'token and consentType are required' }, { status: 400 });
  }

  const sb = createServiceSupabase();
  if (!sb) {
    return NextResponse.json({ ok: true, simulated: true, withdrawnAt: new Date().toISOString() });
  }

  const tokenHash = sha256Hex(body.token);
  const { data: caseRow } = await sb
    .from('onboarding_cases')
    .select('id')
    .eq('intake_token_hash', tokenHash)
    .maybeSingle();

  if (!caseRow) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
  }

  const withdrawnAt = new Date().toISOString();
  const { error } = await sb
    .from('consent_records')
    .update({ withdrawn_at: withdrawnAt })
    .eq('case_id', caseRow.id)
    .eq('consent_type', body.consentType)
    .is('withdrawn_at', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await sb.from('audit_events').insert({
    case_id: caseRow.id,
    correlation_id: randomUUID(),
    actor_type: 'client',
    actor_id: body.subjectEmail ?? 'client-portal',
    event_type: 'NPC_2023_04_CONSENT_WITHDRAWN',
    payload_redacted: { consent_type: body.consentType, withdrawn_at: withdrawnAt }
  });

  return NextResponse.json({ ok: true, withdrawnAt });
}
