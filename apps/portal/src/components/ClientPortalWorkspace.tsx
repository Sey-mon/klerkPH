'use client';

import { useState, type FormEvent } from 'react';
import type { DocType, PhEntityType, PhVatStatus } from '@klerkph/contracts/browser';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import type { PortalCaseView } from '@/lib/demo-data';
import {
  caseStatusBadgeClass,
  docStatusBadgeClass,
  ENTITY_TYPE_LABELS,
  formatBytes,
  formatMoneyCentavos,
  formatPhtDateTime,
  VAT_STATUS_LABELS
} from '@/lib/formatters';
import { ConsentCenter } from './ConsentCenter';
import { ChunkedDriveUploader } from './ChunkedDriveUploader';
import { SectionHeader } from './SectionHeader';
import { CopyButton } from './CopyButton';

const PIPELINE_STEPS = [
  { key: 'CONSENT', label: '01 · RA 10173 Consent', anchor: '#topic-consent' },
  { key: 'INTAKE', label: '02 · PH Tax Intake', anchor: '#topic-intake' },
  { key: 'UPLOADS', label: '03 · 5 TB Vault Uploads', anchor: '#topic-uploads' },
  { key: 'ACTIVE', label: '04 · Verification Ledger', anchor: '#topic-ledger' }
] as const;

const UPLOAD_DOC_TYPES: DocType[] = [
  'BIR_2303_COR',
  'SEC_DTI_KYB',
  'MSA_SOW',
  'NDA_DPA',
  'BRAND_GUIDE',
  'BRAND_ASSETS_ZIP',
  'KICKOFF_MEDIA'
];

export function ClientPortalWorkspace({
  token,
  caseData,
  previewMode
}: {
  token: string;
  caseData: PortalCaseView;
  previewMode: boolean;
}) {
  const hasContractual = caseData.consents.some(
    (c) => c.consentType === 'onboarding_contractual' && c.granted && !c.withdrawnAt
  );
  const hasAi = caseData.consents.some(
    (c) => c.consentType === 'ai_multimodal_processing' && c.granted && !c.withdrawnAt
  );

  const [consentState, setConsentState] = useState({ contractual: hasContractual, ai: hasAi });
  const [legalName, setLegalName] = useState(caseData.organization.legalName);
  const [entityType, setEntityType] = useState<PhEntityType>(caseData.organization.entityType);
  const [vatStatus, setVatStatus] = useState<PhVatStatus>(caseData.organization.vatStatus);
  const [budgetPhp, setBudgetPhp] = useState(String(caseData.expectedBudgetCentavos / 100));
  const [vatInclusive, setVatInclusive] = useState(caseData.vatInclusiveExpected);
  const [signatoryName, setSignatoryName] = useState(caseData.authorizedSignatoryName ?? caseData.primaryContactName);
  const [signatoryTitle, setSignatoryTitle] = useState(caseData.authorizedSignatoryTitle ?? 'President / Authorized Signatory');
  const [intakeSavedMsg, setIntakeSavedMsg] = useState<string | null>(null);
  const [savingIntake, setSavingIntake] = useState(false);
  const [docFilter, setDocFilter] = useState<'ALL' | 'APPROVED' | 'FLAGGED'>('ALL');

  const openFlags = caseData.documents.flatMap((d) =>
    (d.latestExtraction?.validationFlags ?? []).map((f) => ({ doc: d.originalFilename, ...f }))
  );

  const filteredDocs = caseData.documents.filter((d) => {
    if (docFilter === 'ALL') return true;
    return d.status === docFilter;
  });

  const handleSaveIntake = async (e: FormEvent) => {
    e.preventDefault();
    setSavingIntake(true);
    setIntakeSavedMsg(null);
    try {
      const res = await fetch('/api/portal/intake', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token,
          legalName,
          entityType,
          vatStatus,
          expectedBudgetPhp: Number(budgetPhp),
          currency: caseData.currency,
          vatInclusiveExpected: vatInclusive,
          authorizedSignatoryName: signatoryName,
          authorizedSignatoryTitle: signatoryTitle
        })
      });
      if (!res.ok) throw new Error('Could not save intake profile.');
      setIntakeSavedMsg('Philippine entity & tax ground truth saved for automated cross-validation.');
    } catch (err) {
      setIntakeSavedMsg((err as Error).message);
    } finally {
      setSavingIntake(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:space-y-16 sm:px-6 sm:py-12">
      {previewMode ? (
        <div className="rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-xs text-subtle">
          <strong className="text-ink">Interactive Preview Mode:</strong> Showing synthetic Philippine compliance data.
        </div>
      ) : null}

      {/* Case Overview Card + Visual Vault Banner + Jump Stepper */}
      <section className="klerk-reveal klerk-hero-grid overflow-hidden rounded-3xl border border-line bg-elevated shadow-sm">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 font-mono text-xs font-bold text-ink">
                  {caseData.organization.clientCode}
                  <CopyButton value={caseData.organization.clientCode} label="Copy client reference code" />
                </span>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${caseStatusBadgeClass(caseData.status)}`}
                >
                  {caseData.status.replace(/_/g, ' ')}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {caseData.organization.legalName}
              </h1>
              <p className="text-sm leading-relaxed text-subtle">
                Primary Contact: <strong className="text-ink">{caseData.primaryContactName}</strong> (
                {caseData.primaryContactEmail}) · Expected Engagement:{' '}
                <span className="font-mono font-semibold text-ink">
                  {formatMoneyCentavos(caseData.expectedBudgetCentavos, caseData.currency)}
                </span>
              </p>
            </div>

            <div className="mt-6 rounded-2xl border border-line bg-surface/90 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-subtle">
                  Onboarding Readiness
                </p>
                <p className="font-mono text-lg font-bold text-ink">{caseData.completenessScore}%</p>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${caseData.completenessScore}%` }}
                />
              </div>
            </div>
          </div>

          <div className="relative border-t border-line bg-surface lg:col-span-5 lg:border-l lg:border-t-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/portal-vault-banner.jpg"
              alt="Secure Direct-to-Drive onboarding vault visual showing encrypted files gliding into an isolated modular vault"
              width={1280}
              height={720}
              fetchPriority="high"
              decoding="async"
              className="h-full min-h-[200px] w-full object-cover dark:brightness-95"
            />
          </div>
        </div>

        {/* Interactive Anchor Jump Stepper */}
        <nav aria-label="Onboarding Steps" className="grid gap-2.5 border-t border-line bg-surface/50 p-4 sm:grid-cols-4 sm:px-8">
          {PIPELINE_STEPS.map((step, idx) => {
            const done =
              (idx === 0 && consentState.contractual) ||
              (idx === 1 && consentState.contractual) ||
              (idx === 2 && caseData.documents.length > 0) ||
              (idx === 3 && (caseData.status === 'APPROVED' || caseData.status === 'ACTIVE_CLIENT'));
            return (
              <a
                key={step.key}
                href={step.anchor}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all hover:-translate-y-0.5 ${
                  done
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-line bg-surface/80 text-subtle hover:border-brand/40 hover:text-ink'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{step.label}</span>
              </a>
            );
          })}
        </nav>
      </section>

      {/* Action Required Compliance Callout */}
      {openFlags.length > 0 ? (
        <section
          aria-label="Action Required Compliance Notices"
          className="klerk-reveal rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6"
        >
          <div className="flex items-start gap-3.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-ink">
                Philippine Compliance Items Flagged ({openFlags.length})
              </h2>
              <ul className="space-y-2 text-xs leading-relaxed text-ink">
                {openFlags.map((flag, i) => (
                  <li key={`${flag.code}-${i}`} className="flex flex-wrap items-baseline gap-2">
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold">
                      {flag.code}
                    </span>
                    <span>
                      <strong>{flag.doc}:</strong> {flag.message}{' '}
                      <span className="text-subtle">({flag.statuteRef})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {/* Topic 01 — RA 10173 / NPC Circular 2023-04 Consent Center */}
      <section id="topic-consent" className="scroll-mt-24 space-y-6">
        <SectionHeader
          step="01"
          eyebrow="Privacy & Consent · RA 10173"
          title="Philippine Data Privacy Preferences"
          description="Granular, affirmative consent per NPC Circular No. 2023-04. You may grant or withdraw optional Gemini AI analysis at any time."
          divided={false}
        />
        <ConsentCenter
          token={token}
          subjectName={caseData.primaryContactName}
          subjectEmail={caseData.primaryContactEmail}
          initialContractualGranted={consentState.contractual}
          initialAiGranted={consentState.ai}
          onConsentUpdated={setConsentState}
        />
      </section>

      {/* Topic 02 — Structured PH Business & Tax Intake Form */}
      <section id="topic-intake" className="scroll-mt-24 space-y-6">
        <SectionHeader
          step="02"
          eyebrow="Entity & Tax Profile · RA 11976 & RA 11232"
          title="Philippine Business &amp; Signatory Ground Truth"
          description="KlerkPH cross-validates your uploaded BIR Form 2303, SEC/DTI registration, and MSA/SOW against these authoritative declarations."
        />

        <div className="rounded-2xl border border-line bg-elevated p-6 shadow-sm sm:p-8">
          <form onSubmit={handleSaveIntake} className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="legalName" className="block text-xs font-semibold text-ink">
                Registered Legal Name (per SEC / DTI &amp; BIR 2303)
              </label>
              <span id="legalName-hint" className="mb-1.5 block text-[11px] text-subtle">
                Exact corporate or sole proprietor name printed on your COR.
              </span>
              <input
                id="legalName"
                required
                minLength={2}
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                aria-describedby="legalName-hint"
                className="klerk-input w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Please enter your registered legal entity name.</div>
            </div>

            <div>
              <label htmlFor="entityType" className="block text-xs font-semibold text-ink">
                Philippine Entity Classification (RA 11232)
              </label>
              <span className="mb-1.5 block text-[11px] text-subtle">Determines SEC vs. DTI KYB cross-checks.</span>
              <select
                id="entityType"
                value={entityType}
                onChange={(e) => setEntityType(e.target.value as PhEntityType)}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
              >
                {Object.entries(ENTITY_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="vatStatus" className="block text-xs font-semibold text-ink">
                BIR Tax Registration Status (RA 11976 EOPT)
              </label>
              <span className="mb-1.5 block text-[11px] text-subtle">Used to validate 12% VAT treatment on SOWs.</span>
              <select
                id="vatStatus"
                value={vatStatus}
                onChange={(e) => setVatStatus(e.target.value as PhVatStatus)}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
              >
                {Object.entries(VAT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="budgetPhp" className="block text-xs font-semibold text-ink">
                Expected Contract Value ({caseData.currency})
              </label>
              <span id="budget-hint" className="mb-1.5 block text-[11px] text-subtle">
                Numeric amount (e.g., 480000). Variances &gt; 5% flag HITL review.
              </span>
              <input
                id="budgetPhp"
                type="number"
                required
                min={1}
                step="any"
                value={budgetPhp}
                onChange={(e) => setBudgetPhp(e.target.value)}
                aria-describedby="budget-hint"
                className="klerk-input w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Enter a positive contract budget amount.</div>
            </div>

            <div>
              <label htmlFor="signatoryName" className="block text-xs font-semibold text-ink">
                Authorized Signatory Full Name
              </label>
              <span className="mb-1.5 block text-[11px] text-subtle">
                Must match officer listed in SEC GIS / Secretary&apos;s Certificate.
              </span>
              <input
                id="signatoryName"
                required
                minLength={2}
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                className="klerk-input w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Enter the authorized corporate signatory name.</div>
            </div>

            <div>
              <label htmlFor="signatoryTitle" className="block text-xs font-semibold text-ink">
                Signatory Title / Corporate Role
              </label>
              <span className="mb-1.5 block text-[11px] text-subtle">e.g., President &amp; CEO, Corporate Secretary.</span>
              <input
                id="signatoryTitle"
                required
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
                className="klerk-input w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Enter the signatory&apos;s official title.</div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={vatInclusive}
                  onChange={(e) => setVatInclusive(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>Expected contract figure above is 12% VAT-Inclusive</span>
              </label>
              <button
                type="submit"
                disabled={!consentState.contractual || savingIntake}
                className="cursor-pointer rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingIntake ? 'Saving…' : 'Save PH Intake Details'}
              </button>
            </div>
          </form>
          {intakeSavedMsg ? (
            <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {intakeSavedMsg}
            </p>
          ) : null}
        </div>
      </section>

      {/* Topic 03 — Direct-to-Drive 5 TB Vault Upload Grid */}
      <section id="topic-uploads" className="scroll-mt-24 space-y-6">
        <SectionHeader
          step="03"
          eyebrow="Zero-Blob 5 TB Drive Vault · WF-02"
          title="Upload Onboarding Documents &amp; Kickoff Media"
          description="Drag &amp; drop files directly into any card below. Large brand kits and kickoff videos (up to 2 GB) stream in 8 MiB aligned chunks straight to your isolated Google Drive vault."
        />

        <div className="grid gap-5 md:grid-cols-2">
          {UPLOAD_DOC_TYPES.map((docType) => (
            <ChunkedDriveUploader
              key={docType}
              caseId={caseData.id}
              token={token}
              docType={docType}
              disabled={!consentState.contractual}
            />
          ))}
        </div>
      </section>

      {/* Topic 04 — Vaulted Documents Verification Ledger */}
      <section id="topic-ledger" className="scroll-mt-24 space-y-6 pb-6">
        <SectionHeader
          step="04"
          eyebrow="RA 8792 Electronic Evidence Ledger"
          title="Submitted Artifacts &amp; Verification Status"
          description="Every vaulted file carries a streaming SHA-256 integrity hash and real-time Philippine compliance verification status."
          action={
            <div className="inline-flex rounded-xl border border-line bg-elevated p-1 text-xs">
              {(['ALL', 'APPROVED', 'FLAGGED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDocFilter(tab)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                    docFilter === tab ? 'bg-brand text-white' : 'text-subtle hover:text-ink'
                  }`}
                >
                  {tab === 'ALL' ? `All (${caseData.documents.length})` : tab}
                </button>
              ))}
            </div>
          }
        />

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="portal-docs-caption"
          className="klerk-table-wrapper"
        >
          <table className="klerk-table">
            <caption id="portal-docs-caption" className="visually-hidden">
              Submitted onboarding documents and compliance verification status
            </caption>
            <thead>
              <tr>
                <th scope="col">Document</th>
                <th scope="col">Category</th>
                <th scope="col">Channel</th>
                <th scope="col">Size</th>
                <th scope="col">RA 8792 SHA-256</th>
                <th scope="col">Status</th>
                <th scope="col">Updated (PHT)</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-subtle">
                    No documents match this filter yet. Upload files in Section 03 above to begin verification.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id}>
                    <th scope="row">
                      <span className="inline-flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-subtle" aria-hidden="true" />
                        <span className="truncate">{doc.originalFilename}</span>
                      </span>
                    </th>
                    <td data-label="Category">
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{doc.docType}</span>
                    </td>
                    <td data-label="Channel" className="capitalize">
                      {doc.sourceChannel}
                    </td>
                    <td data-label="Size" className="font-mono text-xs">
                      {formatBytes(doc.sizeBytes)}
                    </td>
                    <td data-label="SHA-256">
                      {doc.sha256Hash ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-subtle">
                          <span>{doc.sha256Hash.slice(0, 12)}…</span>
                          <CopyButton value={doc.sha256Hash} label={`Copy SHA-256 for ${doc.originalFilename}`} />
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-subtle">Pending</span>
                      )}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${docStatusBadgeClass(doc.status)}`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td data-label="Updated" className="text-xs text-subtle">
                      {formatPhtDateTime(doc.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
