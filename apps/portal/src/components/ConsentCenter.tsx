'use client';

import { useState } from 'react';
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ConsentCenterProps {
  token: string;
  subjectName: string;
  subjectEmail: string;
  initialContractualGranted: boolean;
  initialAiGranted: boolean;
  onConsentUpdated: (state: { contractual: boolean; ai: boolean }) => void;
}

/**
 * NPC Circular No. 2023-04 & RA 10173 Granular Consent Gate:
 * - Zero pre-ticked checkboxes when consent has not yet been affirmatively granted.
 * - Separate opt-in for optional Automated Gemini AI Multimodal Processing.
 * - Easy 1-click Withdrawal drawer honoring data subject rights.
 */
export function ConsentCenter({
  token,
  subjectName,
  subjectEmail,
  initialContractualGranted,
  initialAiGranted,
  onConsentUpdated
}: ConsentCenterProps) {
  const [contractualGranted, setContractualGranted] = useState(initialContractualGranted);
  const [aiGranted, setAiGranted] = useState(initialAiGranted);

  // Unchecked by default per NPC Circular No. 2023-04 (never pre-ticked)
  const [checkPrivacy, setCheckPrivacy] = useState(false);
  const [checkContractual, setCheckContractual] = useState(false);
  const [checkAi, setCheckAi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const policyVersion = process.env.NEXT_PUBLIC_PRIVACY_POLICY_VERSION || '2026.1-PH';
  const dpoEmail = process.env.NEXT_PUBLIC_DPO_EMAIL || 'dpo@example.ph';

  const handleRecordConsent = async () => {
    if (!checkPrivacy || !checkContractual) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/portal/consent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token,
          subjectName,
          subjectEmail,
          policyVersion,
          consents: [
            { consentType: 'privacy_notice_ack', granted: true },
            { consentType: 'onboarding_contractual', granted: true },
            { consentType: 'ai_multimodal_processing', granted: checkAi }
          ]
        })
      });
      if (!res.ok) throw new Error('Unable to record consent');
      setContractualGranted(true);
      setAiGranted(checkAi);
      onConsentUpdated({ contractual: true, ai: checkAi });
      setNotice(
        checkAi
          ? 'RA 10173 consent recorded with Gemini AI verification enabled.'
          : 'RA 10173 consent recorded. Automated AI is opted out—uploads will route directly to manual compliance review.'
      );
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawAi = async () => {
    setSubmitting(true);
    try {
      await fetch('/api/portal/consent', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token,
          consentType: 'ai_multimodal_processing',
          subjectEmail
        })
      });
      setAiGranted(false);
      onConsentUpdated({ contractual: contractualGranted, ai: false });
      setNotice('AI processing consent withdrawn (NPC Circular 2023-04). Future uploads will skip Gemini AI.');
      setManageOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (contractualGranted) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-ink">
                RA 10173 Data Privacy Consent Active{' '}
                <span className="font-mono text-xs font-normal text-subtle">({policyVersion})</span>
              </p>
              <p className="mt-0.5 text-xs text-subtle">
                Contractual Onboarding: <strong className="text-ink">Granted</strong> · Automated Gemini AI Analysis:{' '}
                <strong className="text-ink">{aiGranted ? 'Granted' : 'Opted Out (Manual Review Only)'}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setManageOpen(true)}
            className="cursor-pointer rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-muted"
          >
            Manage / Withdraw Consent
          </button>
        </div>

        {notice ? <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">{notice}</p> : null}

        <ModalDialog
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          title="RA 10173 Consent & Data Subject Rights"
          subtitle={`Policy ${policyVersion} · DPO Contact: ${dpoEmail}`}
        >
          <div className="space-y-4 text-sm">
            <p className="text-subtle">
              Under <strong>NPC Circular No. 2023-04</strong>, withdrawing consent is as straightforward as giving it.
              Withdrawing automated AI consent keeps your onboarding active while routing all future documents straight
              to human compliance reviewers.
            </p>
            <div className="rounded-lg border border-line bg-muted/60 p-3 text-xs text-subtle">
              <p className="font-semibold text-ink">Retention &amp; SPI Protections</p>
              <p className="mt-1">
                BIR Form 2303 &amp; SEC/DTI records are isolated in an owner-only confidential Drive folder, masked before
                database indexing, and temporary Gemini File API copies are purged immediately upon completion.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              {aiGranted ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleWithdrawAi}
                  className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
                >
                  Withdraw Automated AI Consent
                </button>
              ) : (
                <span className="rounded-lg bg-muted px-3 py-2 text-xs text-subtle">
                  Automated AI Consent is currently withdrawn.
                </span>
              )}
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                className="cursor-pointer rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
              >
                Done
              </button>
            </div>
          </div>
        </ModalDialog>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="ra10173-heading"
      className="rounded-xl border border-brand/30 bg-elevated p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="ra10173-heading" className="text-base font-semibold text-ink">
            Philippine Data Privacy Notice &amp; Granular Consent (RA 10173)
          </h2>
          <p className="mt-1 text-sm text-subtle">
            Before uploading onboarding documents, please review how KlerkPH processes corporate records and Sensitive
            Personal Information (BIR TIN, signatory details) under Republic Act No. 10173 and{' '}
            <strong>NPC Circular No. 2023-04</strong>. No checkboxes are pre-selected.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-lg border border-line bg-muted/50 p-3.5 text-xs text-subtle sm:grid-cols-3">
        <div>
          <p className="font-semibold text-ink">SPI Isolation &amp; Masking</p>
          <p className="mt-0.5">BIR Form 2303 &amp; SEC records stay in an owner-only folder; TINs are masked automatically.</p>
        </div>
        <div>
          <p className="font-semibold text-ink">Ephemeral AI Hygiene</p>
          <p className="mt-0.5">Files sent to Gemini File API are purged immediately after extraction—never retained.</p>
        </div>
        <div>
          <p className="font-semibold text-ink">Data Subject Rights &amp; DPO</p>
          <p className="mt-0.5">Access, rectify, or withdraw consent anytime. Contact: {dpoEmail}</p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 hover:bg-muted/40">
          <input
            type="checkbox"
            checked={checkPrivacy}
            onChange={(e) => setCheckPrivacy(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand"
          />
          <span className="text-sm text-ink">
            <strong>Required:</strong> I have read and understood the KlerkPH Data Privacy Notice ({policyVersion}),
            retention schedule, and my rights under RA 10173.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 hover:bg-muted/40">
          <input
            type="checkbox"
            checked={checkContractual}
            onChange={(e) => setCheckContractual(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand"
          />
          <span className="text-sm text-ink">
            <strong>Required (Contractual Necessity):</strong> I authorize vaulting and verification of my submitted
            MSA/SOW, NDA/DPA, BIR Form 2303, SEC/DTI registration, and onboarding media for client engagement setup.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 hover:bg-muted/40">
          <input
            type="checkbox"
            checked={checkAi}
            onChange={(e) => setCheckAi(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand"
          />
          <span className="text-sm text-ink">
            <strong>Optional (Explicit AI Consent):</strong> I consent to automated document extraction and kickoff
            recording summarization via the Gemini API to accelerate onboarding.{' '}
            <span className="text-subtle">(Leave unchecked to request manual human review only.)</span>
          </span>
        </label>
      </div>

      {!checkAi ? (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-subtle">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          Optional AI consent is currently unchecked—documents will bypass Gemini and route cleanly to human reviewers.
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-subtle">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Timestamped &amp; IP-hashed evidentiary record
        </span>
        <button
          type="button"
          disabled={!checkPrivacy || !checkContractual || submitting}
          onClick={handleRecordConsent}
          className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Recording Consent...' : 'Confirm Preferences & Unlock Portal'}
        </button>
      </div>
    </section>
  );
}
