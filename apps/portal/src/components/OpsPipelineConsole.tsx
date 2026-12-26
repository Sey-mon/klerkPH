'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { PhEntityType, PhVatStatus } from '@klerkph/contracts';
import { ExternalLink, FolderKanban, Plus, ShieldAlert, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import type { PortalCaseView } from '@/lib/demo-data';
import {
  caseStatusBadgeClass,
  ENTITY_TYPE_LABELS,
  formatMoneyCentavos,
  formatPhtDateTime,
  VAT_STATUS_LABELS
} from '@/lib/formatters';
import { ModalDialog } from './ModalDialog';

export function OpsPipelineConsole({
  initialCases,
  previewMode
}: {
  initialCases: PortalCaseView[];
  previewMode: boolean;
}) {
  const [cases] = useState(initialCases);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [provisionResult, setProvisionResult] = useState<string | null>(null);

  const [legalName, setLegalName] = useState('');
  const [primaryDomain, setPrimaryDomain] = useState('');
  const [entityType, setEntityType] = useState<PhEntityType>('domestic_corporation');
  const [vatStatus, setVatStatus] = useState<PhVatStatus>('vat');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [budgetPhp, setBudgetPhp] = useState('450000');

  const openHitlCount = cases.reduce(
    (sum, c) => sum + c.hitlReviews.filter((r) => r.status === 'OPEN').length,
    0
  );
  const activeCount = cases.filter((c) => c.status === 'ACTIVE_CLIENT' || c.status === 'APPROVED').length;
  const avgCompleteness =
    cases.length > 0 ? Math.round(cases.reduce((acc, c) => acc + c.completenessScore, 0) / cases.length) : 0;

  const sheetsUrl = process.env.NEXT_PUBLIC_OPS_SHEETS_URL;

  const handleProvision = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setProvisionResult(null);
    try {
      const res = await fetch('/api/ops/cases', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          legalName,
          primaryDomain,
          entityType,
          vatStatus,
          isExportClient: vatStatus === 'zero_rated',
          primaryContactName: contactName,
          primaryContactEmail: contactEmail,
          expectedBudgetCentavos: Math.round(Number(budgetPhp) * 100),
          currency: 'PHP',
          vatInclusiveExpected: false
        })
      });
      const json = (await res.json()) as { portalUrl?: string; clientCode?: string; simulated?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Failed to provision client case.');
      setProvisionResult(
        json.simulated
          ? 'Preview mode: WF-01 HMAC payload validated. Connect n8n to create live 5 TB Drive folders & Gmail invite.'
          : `Provisioned ${json.clientCode}! Portal URL: ${json.portalUrl}`
      );
    } catch (err) {
      setProvisionResult((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {previewMode ? (
        <div className="rounded-lg border border-brand/30 bg-brand/5 px-4 py-2.5 text-xs text-subtle">
          <strong className="text-ink">Ops Console Preview Mode:</strong> Displaying synthetic Philippine agency cases.
          Apply <code className="font-mono">supabase/migrations/0001..0003.sql</code> and set env vars for live data.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Onboarding Operations Console</h1>
          <p className="mt-1 text-sm text-subtle">
            Authoritative Supabase pipeline · Zero-SPI Sheets projection · PH Regulatory HITL Queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sheetsUrl ? (
            <a
              href={sheetsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-ink hover:bg-muted"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Zero-SPI Sheets View
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setProvisionResult(null);
              setModalOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Client Onboarding
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-elevated p-4">
          <p className="text-xs font-medium text-subtle">Total Pipeline Cases</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink">{cases.length}</p>
        </div>
        <div className="rounded-xl border border-line bg-elevated p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-subtle">Open HITL Compliance Reviews</p>
            <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 dark:text-amber-300">{openHitlCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-elevated p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-subtle">Approved / Active Clients</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-elevated p-4">
          <p className="text-xs font-medium text-subtle">Avg. Onboarding Completeness</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink">{avgCompleteness}%</p>
        </div>
      </div>

      {/* Responsive Pipeline Table */}
      <div tabIndex={0} role="region" aria-labelledby="ops-pipeline-caption" className="klerk-table-wrapper">
        <table className="klerk-table">
          <caption id="ops-pipeline-caption" className="visually-hidden">
            Active Philippine client onboarding pipeline
          </caption>
          <thead>
            <tr>
              <th scope="col">Client Entity</th>
              <th scope="col">Code &amp; Tax</th>
              <th scope="col">Status</th>
              <th scope="col">Expected Budget</th>
              <th scope="col">Completeness</th>
              <th scope="col">HITL Flags</th>
              <th scope="col">Updated (PHT)</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => {
              const openReviews = c.hitlReviews.filter((r) => r.status === 'OPEN').length;
              return (
                <tr key={c.id}>
                  <th scope="row">
                    <div>
                      <p className="font-semibold text-ink">{c.organization.legalName}</p>
                      <p className="text-xs font-normal text-subtle">{c.organization.primaryDomain}</p>
                    </div>
                  </th>
                  <td data-label="Code & Tax">
                    <div className="font-mono text-xs">
                      <p className="font-semibold text-ink">{c.organization.clientCode}</p>
                      <p className="text-subtle">{c.organization.tinMasked ?? 'TIN Pending'}</p>
                    </div>
                  </td>
                  <td data-label="Status">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${caseStatusBadgeClass(c.status)}`}
                    >
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td data-label="Budget" className="font-mono text-xs font-semibold text-ink">
                    {formatMoneyCentavos(c.expectedBudgetCentavos, c.currency)}
                  </td>
                  <td data-label="Completeness">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-brand" style={{ width: `${c.completenessScore}%` }} />
                      </div>
                      <span className="font-mono text-xs">{c.completenessScore}%</span>
                    </div>
                  </td>
                  <td data-label="HITL Flags">
                    {openReviews > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {openReviews} Open
                      </span>
                    ) : (
                      <span className="text-xs text-subtle">Clear</span>
                    )}
                  </td>
                  <td data-label="Updated" className="text-xs text-subtle">
                    {formatPhtDateTime(c.updatedAt)}
                  </td>
                  <td data-label="Actions">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/ops/cases/${c.id}`}
                        className="rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
                      >
                        Inspect
                      </Link>
                      {c.driveRootFolderId ? (
                        <a
                          href={`https://drive.google.com/drive/folders/${c.driveRootFolderId}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open Google Drive vault for ${c.organization.legalName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-subtle hover:text-ink"
                        >
                          <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Native Light-Dismiss Provisioning Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Provision New PH Client Onboarding (WF-01)"
        subtitle="Creates 6-folder 5 TB Drive vault, isolates Confidential BIR/SPI folder & dispatches Portal invite."
      >
        <form onSubmit={handleProvision} className="space-y-3.5">
          <div>
            <label htmlFor="new-legal" className="block text-xs font-semibold text-ink">
              Registered Legal Name
            </label>
            <span className="mb-1 block text-[11px] text-subtle">e.g., Cebu Craft Roasters Corp.</span>
            <input
              id="new-legal"
              required
              minLength={2}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <div className="klerk-field-error">Error: Legal entity name is required.</div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-domain" className="block text-xs font-semibold text-ink">
                Company Email Domain
              </label>
              <span className="mb-1 block text-[11px] text-subtle">Format: company.com.ph</span>
              <input
                id="new-domain"
                required
                minLength={3}
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Valid domain is required for Gmail matching.</div>
            </div>

            <div>
              <label htmlFor="new-budget" className="block text-xs font-semibold text-ink">
                Expected Budget (PHP)
              </label>
              <span className="mb-1 block text-[11px] text-subtle">Numeric PHP amount (e.g., 450000)</span>
              <input
                id="new-budget"
                type="number"
                required
                min={1}
                value={budgetPhp}
                onChange={(e) => setBudgetPhp(e.target.value)}
                className="klerk-input w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Enter a positive PHP amount.</div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-entity" className="block text-xs font-semibold text-ink">
                Entity Type
              </label>
              <select
                id="new-entity"
                value={entityType}
                onChange={(e) => setEntityType(e.target.value as PhEntityType)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              >
                {Object.entries(ENTITY_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-vat" className="block text-xs font-semibold text-ink">
                BIR VAT Status
              </label>
              <select
                id="new-vat"
                value={vatStatus}
                onChange={(e) => setVatStatus(e.target.value as PhVatStatus)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              >
                {Object.entries(VAT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-cname" className="block text-xs font-semibold text-ink">
                Primary Contact Name
              </label>
              <input
                id="new-cname"
                required
                minLength={2}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="klerk-input mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Contact name is required.</div>
            </div>

            <div>
              <label htmlFor="new-cemail" className="block text-xs font-semibold text-ink">
                Primary Contact Email
              </label>
              <input
                id="new-cemail"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="klerk-input mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              />
              <div className="klerk-field-error">Error: Enter a valid email address.</div>
            </div>
          </div>

          {provisionResult ? (
            <p className="rounded-lg border border-brand/30 bg-brand/10 p-3 text-xs text-ink">{provisionResult}</p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cursor-pointer rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-ink hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {submitting ? 'Provisioning Vault...' : 'Provision Vault & Send Invite'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
