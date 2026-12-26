import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { IntakeFormSubmitRequestSchema, sha256Hex } from '@klerkph/contracts';
import { createServiceSupabase } from '@/lib/supabase-server';

export async function POST(req: Request) {
  let parsed;
  try {
    parsed = IntakeFormSubmitRequestSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json({ error: 'Invalid intake payload', details: String(err) }, { status: 400 });
  }

  const sb = createServiceSupabase();
  if (!sb) {
    return NextResponse.json({ ok: true, simulated: true, savedAt: new Date().toISOString() });
  }

  const tokenHash = sha256Hex(parsed.token);
  const { data: caseRow } = await sb
    .from('onboarding_cases')
    .select('id, organization_id')
    .eq('intake_token_hash', tokenHash)
    .maybeSingle();

  if (!caseRow) {
    return NextResponse.json({ error: 'Invalid onboarding token.' }, { status: 404 });
  }

  await sb
    .from('organizations')
    .update({
      legal_name: parsed.legalName,
      trade_name: parsed.tradeName ?? null,
      entity_type: parsed.entityType,
      vat_status: parsed.vatStatus
    })
    .eq('id', caseRow.organization_id);

  await sb
    .from('onboarding_cases')
    .update({
      expected_budget_centavos: Math.round(parsed.expectedBudgetPhp * 100),
      currency: parsed.currency,
      vat_inclusive_expected: parsed.vatInclusiveExpected,
      authorized_signatory_name: parsed.authorizedSignatoryName,
      authorized_signatory_title: parsed.authorizedSignatoryTitle,
      target_start_date: parsed.targetStartDate || null,
      intake_submitted_at: new Date().toISOString()
    })
    .eq('id', caseRow.id);

  await sb.from('audit_events').insert({
    case_id: caseRow.id,
    correlation_id: randomUUID(),
    actor_type: 'client',
    actor_id: parsed.authorizedSignatoryName,
    event_type: 'PH_INTAKE_SUBMITTED',
    payload_redacted: {
      entity_type: parsed.entityType,
      vat_status: parsed.vatStatus,
      currency: parsed.currency
    }
  });

  return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
}
