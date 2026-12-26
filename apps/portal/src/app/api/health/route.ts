import { NextResponse } from 'next/server';
import { createServiceSupabase, isSupabaseConfigured } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/**
 * Zero-secret runtime health & database connectivity check.
 * Never returns environment variable values or credentials.
 */
export async function GET() {
  const configured = isSupabaseConfigured();
  const sb = createServiceSupabase();

  if (!configured || !sb) {
    return NextResponse.json({
      ok: true,
      mode: 'preview',
      supabaseConnected: false,
      reason: 'Supabase URL or Service Role Key is not loaded in portal runtime.'
    });
  }

  const startedAt = Date.now();
  const { count: casesCount, error: casesErr } = await sb
    .from('onboarding_cases')
    .select('*', { count: 'exact', head: true });

  const { count: orgsCount, error: orgsErr } = await sb
    .from('organizations')
    .select('*', { count: 'exact', head: true });

  if (casesErr || orgsErr) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'live',
        supabaseConnected: false,
        latencyMs: Date.now() - startedAt,
        error: casesErr?.message ?? orgsErr?.message ?? 'Supabase query failed'
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    mode: 'live',
    supabaseConnected: true,
    latencyMs: Date.now() - startedAt,
    counts: {
      organizations: orgsCount ?? 0,
      onboardingCases: casesCount ?? 0
    }
  });
}
