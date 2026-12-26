'use client';

import { useState, type FormEvent } from 'react';
import type { DocType, PhEntityType, PhVatStatus } from '@klerkph/contracts';
import { AlertTriangle, CheckCircle2, FileText, ShieldCheck } from 'lucide-react';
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

const PIPELINE_STEPS = [
  { key: 'CONSENT', label: '1. RA 10173 Consent' },
  { key: 'INTAKE', label: '2. PH Entity & Tax Intake' },
  { key: 'UPLOADS', label: '3. Vault & Multimodal Upload' },
  { key: 'ACTIVE', label: '4. Verified & Kickoff Ready' }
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

  const openFlags = caseData.documents.flatMap((d) =>
    (d.latestExtraction?.validationFlags ?? []).map((f) => ({ doc: d.originalFilename, ...f }))
  );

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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {previewMode ? (
        <div className="rounded-lg border border-brand/30 bg-brand/5 px-4 py-2.5 text-xs text-subtle">
          <strong className="text-ink">Interactive Preview Mode:</strong> Showing synthetic Philippine compliance data.
          Configure <code className="font-mono">apps/portal/.env.local</code> to connect live Supabase Realtime &amp;
          n8n workflows.
        </div>
      ) : null}

      {/* Top Case Summary Banner */}
      <div className="rounded-2xl border border-line bg-elevated p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                {caseData.organization.clientCode}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${caseStatusBadgeClass(caseData.status)}`}
              >
                {caseData.status.replace(/_/g, ' ')}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              {caseData.organization.legalName}
            </h1>
            <p className="mt-1 text-sm text-subtle">
              Primary Contact: {caseData.primaryContactName} ({caseData.primaryContactEmail}) · Expected Engagement:{' '}
              <span className="font-mono font-semibold text-ink">
                {formatMoneyCentavos(caseData.expectedBudgetCentavos, caseData.currency)}
              </span>
            </p>
          </div>

          <div className="min-w-[180px] rounded-xl border border-line bg-muted/50 p-3.5 text-right">
            <p className="text-xs font-medium text-subtle">Onboarding Completeness</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{caseData.completenessScore}%</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${caseData.completenessScore}%` }}
              />
            </div>
          </div>
        </div>

        {/* Live Stepper */}
        <ol className="mt-6 grid gap-2 sm:grid-cols-4">
          {PIPELINE_STEPS.map((step, idx) => {
            const done =
              (idx === 0 && consentState.contractual) ||
              (idx === 1 && consentState.contractual) ||
              (idx === 2 && caseData.documents.length > 0) ||
              (idx === 3 && (caseData.status === 'APPROVED' || caseData.status === 'ACTIVE_CLIENT'));
            return (
              <li
                key={step.key}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                  done
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-line bg-muted/40 text-subtle'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{step.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Action Required Compliance Callout */}
      {openFlags.length > 0 ? (
        <section
          aria-label="Action Required Compliance Notices"
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-ink">
                Philippine Compliance Items Flagged ({openFlags.length})
              </h2>
              <ul className="space-y-1.5 text-xs text-ink">
                {openFlags.map((flag, i) => (
                  <li key={`${flag.code}-${i}`} className="flex flex-wrap items-baseline gap-2">
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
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

      {/* Step 1: RA 10173 / NPC Circular 2023-04 Consent Center */}
      <ConsentCenter
        token={token}
        subjectName={caseData.primaryContactName}
        subjectEmail={caseData.primaryContactEmail}
        initialContractualGranted={consentState.contractual}
        initialAiGranted={consentState.ai}
        onConsentUpdated={setConsentState}
      />

      {/* Step 2: Structured PH Business & Tax Intake Form */}
      <section className="rounded-2xl border border-line bg-elevated p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">
            Philippine Entity, Tax &amp; Signatory Ground Truth
          </h2>
        </div>
        <p className="mt-1 text-xs text-subtle">
          KlerkPH cross-validates your uploaded BIR Form 2303, SEC/DTI certificate, and MSA/SOW against these fields.
        </p>

        <form onSubmit={handleSaveIntake} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="legalName" className="block text-xs font-semibold text-ink">
              Registered Legal Name (per SEC / DTI &amp; BIR 2303)
            </label>
            <span id="legalName-hint" className="mb-1 block text-[11px] text-subtle">
              Exact corporate or sole proprietor name on your COR.
            </span>
            <input
              id="legalName"
              required
              minLength={2}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              aria-describedby="legalName-hint"
              className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <div className="klerk-field-error">Error: Please enter your registered legal entity name.</div>
          </div>

          <div>
            <label htmlFor="entityType" className="block text-xs font-semibold text-ink">
              Philippine Entity Classification (RA 11232)
            </label>
            <span className="mb-1 block text-[11px] text-subtle">Determines SEC vs. DTI KYB cross-checks.</span>
            <select
              id="entityType"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as PhEntityType)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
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
            <span className="mb-1 block text-[11px] text-subtle">Used to validate 12% VAT treatment on SOWs.</span>
            <select
              id="vatStatus"
              value={vatStatus}
              onChange={(e) => setVatStatus(e.target.value as PhVatStatus)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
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
            <span id="budget-hint" className="mb-1 block text-[11px] text-subtle">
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
              className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
            />
            <div className="klerk-field-error">Error: Enter a positive contract budget amount.</div>
          </div>

          <div>
            <label htmlFor="signatoryName" className="block text-xs font-semibold text-ink">
              Authorized Signatory Full Name
            </label>
            <span className="mb-1 block text-[11px] text-subtle">
              Must match officer listed in SEC GIS / Secretary&apos;s Certificate.
            </span>
            <input
              id="signatoryName"
              required
              minLength={2}
              value={signatoryName}
              onChange={(e) => setSignatoryName(e.target.value)}
              className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <div className="klerk-field-error">Error: Enter the authorized corporate signatory name.</div>
          </div>

          <div>
            <label htmlFor="signatoryTitle" className="block text-xs font-semibold text-ink">
              Signatory Title / Corporate Role
            </label>
            <span className="mb-1 block text-[11px] text-subtle">e.g., President &amp; CEO, Corporate Secretary.</span>
            <input
              id="signatoryTitle"
              required
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <div className="klerk-field-error">Error: Enter the signatory&apos;s official title.</div>
          </div>

          <div className="flex items-center justify-between gap-4 sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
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
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingIntake ? 'Saving...' : 'Save PH Intake Details'}
            </button>
          </div>
        </form>
        {intakeSavedMsg ? <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">{intakeSavedMsg}</p> : null}
      </section>

      {/* Step 3: Direct-to-Drive 5 TB Vault Upload Grid */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Direct-to-Drive Onboarding Vault Uploads (Up to 2 GB / File)
          </h2>
          <p className="text-xs text-subtle">
            Files stream directly from your browser into your isolated Google Drive 5 TB folder in 8 MiB chunks—never
            buffered through proxy servers.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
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

      {/* Vaulted Documents History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-ink">Submitted Artifacts &amp; Verification Status</h2>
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
              {caseData.documents.map((doc) => (
                <tr key={doc.id}>
                  <th scope="row">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-4 w-4 shrink-0 text-subtle" aria-hidden="true" />
                      <span className="truncate">{doc.originalFilename}</span>
                    </span>
                  </th>
                  <td data-label="Category">
                    <span className="font-mono text-xs">{doc.docType}</span>
                  </td>
                  <td data-label="Channel" className="capitalize">
                    {doc.sourceChannel}
                  </td>
                  <td data-label="Size" className="font-mono text-xs">
                    {formatBytes(doc.sizeBytes)}
                  </td>
                  <td data-label="SHA-256" className="font-mono text-xs text-subtle">
                    {doc.sha256Hash ? `${doc.sha256Hash.slice(0, 12)}…` : 'Pending'}
                  </td>
                  <td data-label="Status">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${docStatusBadgeClass(doc.status)}`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td data-label="Updated" className="text-xs text-subtle">
                    {formatPhtDateTime(doc.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
