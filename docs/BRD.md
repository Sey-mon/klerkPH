# Business Requirements & Automation Discovery Document (BRD)

**Product:** KlerkPH — Enterprise Client Onboarding & Philippine Regulatory Document Intelligence Platform  
**Jurisdiction & Defaults:** Republic of the Philippines · Timezone `Asia/Manila (UTC+08:00)` · Default Currency `PHP (₱)`

---

## 1. The Problem

### What task is being automated, and how is it done manually today?
KlerkPH automates end-to-end B2B client onboarding, Philippine tax/corporate compliance validation, and project kickoff preparation. In typical manual workflows:
1. A new engagement is approved and operations staff manually provision 5–6 cloud folders and email checklists to the client.
2. Clients submit **BIR Form 2303 (Certificate of Registration)**, **SEC/DTI registration & Secretary’s Certificate**, signed **MSA/SOW**, signed **NDA/DPA**, brand assets, and kickoff recordings across fragmented email threads—frequently hitting the 25 MB email attachment ceiling or omitting signatures.
3. Account Managers and Finance teams manually open every PDF to verify signatures, budget alignment, **12% VAT-Inclusive vs. VAT-Exclusive** treatment, **Ease of Paying Taxes (RA 11976)** *"Service Invoice"* vs. outdated *"Official Receipt"* terminology, **RA 10173** data privacy clauses, and corporate signatory authority.
4. Staff manually transcribe metadata into tracking spreadsheets and summarize 30–60 minute kickoff call recordings into briefing docs.

### Frequency and Current Effort
* **Frequency:** 5–25 new B2B client onboardings per month (plus contract renewals and ongoing asset uploads).
* **Current Manual Cost:** **3.5 to 6 hours** of fragmented active staff time per client spread across **3 to 5 business days**.

### Definition of Success
* **Cycle Time & Effort:** Reduce active internal onboarding time to **< 15 minutes per client** (exception-only review).
* **Compliance Accuracy:** Detect **100%** of missing signatures, > 5% budget variances, ambiguous 12% VAT treatment, legacy *"Official Receipt"* clauses (RA 11976), missing RA 10173 DPA clauses, and unverified corporate signatories before kickoff.
* **Privacy & Audit Readiness:** Immutable **NPC Circular 2023-04** consent proofs, **RA 8792** SHA-256 document integrity hashes, owner-only SPI storage isolation, and zero Sensitive Personal Information (SPI) leaked into spreadsheets or chat channels.

---

## 2. Users & Access Control

### Target Users & Technical Comfort
* **External B2B Clients (Founders, Finance, Procurement, Marketing):** Mixed technical comfort. Interact via a passwordless tokenized web portal (desktop/mobile) or standard Gmail—no account registration or training required.
* **Account & Onboarding Managers:** Moderate–high technical comfort. Operate the Internal Ops Console (`/ops`) and read-only Google Sheets dashboard.
* **Compliance & Finance Reviewers (DPO / Accounting):** Moderate technical comfort. Resolve high-severity BIR/SEC/DPA flags, audit `consent_records`, and access owner-isolated confidential Drive folders.
* **Platform & Automation Engineers:** High technical comfort. Operate Docker Compose, versioned n8n workflows, Supabase migrations, and DLQ replays.

### Role-Based Permissions (RBAC)
| Role | View Cases & Masked Data | Provision Cases | Approve Low/Med Flags | Override High PH Compliance Flags | Audit Consent & SPI Vault | Replay DLQ & Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Client (Tokenized)** | Own case only | — | — | — | Manage own consent | — |
| **`viewer`** | Yes | — | — | — | Read-only consent metadata | — |
| **`account_manager`** | Yes | Yes | Yes | Request revision only | Read-only | — |
| **`compliance_officer`** | Yes | Yes | Yes | Yes | Yes | — |
| **`admin`** | Yes | Yes | Yes | Yes | Yes | Yes |

---

## 3. Inputs, Rules & Outputs

### Process Triggers
1. **Ops Console Button (`WF-01`):** Provision new onboarding case, 5 TB Drive vault, and welcome email.
2. **Client Portal Actions (`WF-02` / `WF-03`):** Granular RA 10173 consent capture, intake submission, and Direct-to-Drive upload completion.
3. **Inbound Email (`WF-04`):** New Gmail message labeled `KlerkPH/Inbound` matching `[PH-XXXX]` or company domain.
4. **Ops Resolution / Replay (`WF-06` / `WF-09`):** Human HITL decision or DLQ replay request.

### Data Sources & Formats
* **Structured JSON:** Client intake metadata and NPC Circular 2023-04 consent proofs.
* **Regulatory & Legal PDFs (≤ 50 MB):** MSA/SOW, NDA/DPA, BIR Form 2303 (COR), SEC Certificate + GIS/Secretary’s Certificate or DTI Certificate, Brand Guide PDFs.
* **High-Volume Media & Archives (≤ 2 GB each):** Brand kits (`.zip`, `.png`, `.svg`) and Kickoff Recordings (`.mp4`, `.mov`, `.webm`, `.mp3`, `.wav`, `.m4a`).

### Automated Rules vs. Human Judgment
* **Automated:** RA 10173 AI consent gate, magic-byte & size allowlist, RA 8792 SHA-256 deduplication, confidential folder isolation, PH SPI masking, and 10 deterministic compliance rules (`MISSING_SIGNATURE`, `UNVERIFIED_SIGNATORY_AUTHORITY`, `BUDGET_MISMATCH`, `VAT_TREATMENT_AMBIGUOUS`, `EOPT_OR_TERMINOLOGY_WARNING`, `LEGACY_TIN_BRANCH_FORMAT`, `MISSING_RA10173_DPA_CLAUSE`, `ENTITY_NAME_MISMATCH`, `NON_PH_GOVERNING_LAW`, `LOW_AI_CONFIDENCE`).
* **Human Judgment (`HITL_REVIEW`):** Commercial variance overrides, legal red-flag clause review, manual review when a client withholds/withdraws AI consent under NPC Circular 2023-04, and engagement rejection.

### System Outputs
* Standardized 6-folder **Google Drive 5 TB** client vault (`00_Confidential_BIR_and_SPI/` owner-only).
* AI-generated **Kickoff Intelligence Brief (Google Doc)** inside `03_Kickoff_and_Recordings/`.
* Authoritative **Supabase** records (`onboarding_cases`, `consent_records`, `case_documents`, `ai_extractions`, `hitl_reviews`, immutable `audit_events`).
* **Zero-SPI 3-tab Google Sheet** Ops Projection (`01_Active_Pipeline`, `02_Document_Ledger`, `03_SLA_and_Compliance_Metrics`).
* Real-time portal status updates, Slack/Discord alerts, and targeted Gmail client communications.

---

## 4. Connected Systems & Runtime Targets

* **Google AI Pro (5 TB):** Drive API v3 (resumable uploads), Gmail API, Docs API, Sheets API, Gemini API + File API.
* **Supabase Cloud:** PostgreSQL (System of Record), Auth (RBAC), Realtime.
* **Self-Hosted Docker Backbone:** n8n Main + Redis Queue Worker + Internal Postgres + `ai-worker` streaming sidecar + Cloudflare Tunnel (`cloudflared`).
* **Alerting:** Pluggable Slack / Discord webhook + Gmail fallback.
* **Accounting Extensibility:** Normalized BIR 2303 & SOW tax fields allow future downstream integration with Xero, QuickBooks, JuanTax, or Taxumo via an additive workflow (`WF-10`) without altering the core backbone.
* **Device Target:** Desktop & mobile web browsers (Portal/Ops Console); Docker Desktop or Linux VPS (Backend).

---

## 5. Exceptions, Failure Recovery & Data Protection

### Handled Edge Cases
* Email attachments > 25 MB → automated Gmail reply with Direct-to-Drive Portal link.
* Duplicate uploads → blocked via DB unique `(case_id, sha256_hash)` & `idempotency_key` (zero duplicate AI spend).
* Corrupt/spoofed files → rejected by `ai-worker` magic-byte inspection.
* Mid-upload browser disconnect on GB-scale video → Google Drive resumable upload resumes from last verified 8 MiB chunk.
* Client withdraws AI consent → immediate bypass of Gemini (`WF-05`) into manual `HITL_REVIEW`.
* Gemini 429/5xx → 3× jittered exponential backoff → automatic fallback to `GEMINI_FALLBACK_MODEL` → DLQ capture.

### Failure Notification & Manual Continuity
Unhandled failures trigger `WF-09` (Global Error Handler) → SPI-redacted ticket in `dead_letter_jobs` → `CRITICAL` alert via Slack/Discord + Ops Fallback Gmail. Staff retain independent access to Drive and Supabase for manual continuity and can execute **1-Click Replay** in `/ops/dlq` once the transient outage resolves.

### Data Protection (RA 10173 Compliance)
* Owner-only isolation of BIR/SEC/SPI files in Drive; deterministic PH SPI masking before DB extractions, Sheets, chat, or DLQ storage.
* Immediate `finally`-block deletion of temporary Gemini File API objects.
* HMAC-SHA256 webhook signatures with 5-minute replay protection, RLS on all 9 Supabase tables, hashed invite tokens/IPs, configurable retention deadlines (`retention_until`), and append-only audit trails for 72-hour NPC breach readiness.

---

## 6. Practicalities, Budget & Phased Scope

* **Recurring Infrastructure Cost:** **\$0/month extra** beyond an existing Google AI Pro (5 TB) subscription (self-hosted Docker Compose + Supabase Cloud Free Tier + Cloudflare Quick Tunnel + Gemini AI Studio credits).
* **Maintainability:** Version-controlled monorepo with shared `@klerkph/contracts`, sanitized n8n workflow JSONs, automated Vitest suites, and 6 Architecture Decision Records (`docs/adrs/`).
* **Minimum Useful V1 Spine:** Case provisioning (`WF-01`) + NPC 2023-04 Consent & Direct-to-Drive Upload (`WF-02`/`WF-03`) + BIR 2303 & MSA/SOW AI extraction (`ai-worker`/`WF-05`) + HITL Ops Console, Zero-SPI Sheets Sync, Alerts & DLQ (`WF-06`–`WF-09`).
* **Full Production Release (included in this build):** Adds Gmail Intake Watcher (`WF-04`), SEC/DTI Signatory Authority Cross-Check, Multimodal Kickoff Audio/Video → Google Doc Brief, and the 4-Scenario Synthetic PH Compliance Test Harness.
