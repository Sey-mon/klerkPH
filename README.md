<div align="center">

<img src="./docs/assets/klerkph-logo-horizontal.jpg" alt="KlerkPH — Philippine-Compliant Client Onboarding & Document Intelligence" width="420" />

### Autonomous B2B Client Onboarding & Philippine Regulatory Document Intelligence

*Zero-blob 5 TB Google Drive ingestion · Consent-gated Gemini Multimodal AI · Built natively for RA 10173, RA 11976 (EOPT), RA 11232, and RA 8792*

[![Stack](https://img.shields.io/badge/Orchestrator-n8n%20Queue%20Mode-EA4B71?style=flat-square)](#system-architecture)
[![AI](https://img.shields.io/badge/Intelligence-Gemini%20Multimodal%20File%20API-2563EB?style=flat-square)](#multimodal-intelligence--ph-compliance-rules)
[![Storage](https://img.shields.io/badge/Vault-Google%20AI%20Pro%205%20TB-10B981?style=flat-square)](#5-tb-google-drive-vault-architecture)
[![System of Record](https://img.shields.io/badge/Database-Supabase%20Postgres%20%2B%20RLS-3ECF8E?style=flat-square)](#system-architecture)
[![Compliance](https://img.shields.io/badge/Jurisdiction-Philippines%20(PHT%20%7C%20PHP)-0F172A?style=flat-square)](#philippine-regulatory-alignment)

[Overview](#what-is-klerkph) · [Who It Is For](#who-klerkph-is-built-for) · [Application Walkthrough](#end-to-end-application-walkthrough) · [PH Compliance](#philippine-regulatory-alignment) · [Architecture](#system-architecture) · [Quickstart](#quickstart)

</div>

---

## What Is KlerkPH?

**KlerkPH** is an enterprise-grade automation platform designed to eliminate manual, error-prone B2B client onboarding in the Philippines.

In typical Philippine B2B service engagements, onboarding requires days of fragmented email threads to collect **BIR Form 2303 (Certificate of Registration)**, **SEC/DTI registrations**, **Secretary's Certificates**, signed **MSAs/SOWs**, **NDAs/DPAs**, multi-gigabyte brand asset kits, and kickoff call recordings—followed by hours of manual checking for signatures, 12% VAT ambiguity, outdated *"Official Receipt"* clauses under the **Ease of Paying Taxes (EOPT) Act**, and signatory authority.

KlerkPH replaces that manual patchwork with a single, auditable pipeline:

| Dimension | Traditional Manual Onboarding | With KlerkPH |
| :--- | :--- | :--- |
| **Active Internal Effort** | 3.5 – 6 hours per client across 3–5 days | **< 15 minutes** (exception-only review) |
| **Tax & Legal Pre-Checks** | Ad-hoc visual PDF scanning | **10 deterministic PH regulatory rules** run automatically on every upload |
| **Large Media Handling** | Bounced email attachments (> 25 MB) | **Direct-to-Drive 8 MiB chunked uploads** (up to 2 GB/file into 5 TB Drive) |
| **Data Privacy (RA 10173)** | Informal email threads with unmasked TINs | **NPC Circular 2023-04 granular consent gate**, SPI isolation & auto-masking |
| **Kickoff Documentation** | Manual note-taking from 45-min recordings | **Automated Gemini multimodal Kickoff Brief** saved directly to Google Docs |
| **Failure Recovery** | Silent drops or manual restarts | **Supabase Dead-Letter Queue (DLQ)** with **1-Click Replay** |

---

## Who KlerkPH Is Built For

KlerkPH separates every surface by role, technical comfort, and least-privilege access:

| User Persona | Surface | Technical Comfort | What They Can Do |
| :--- | :--- | :--- | :--- |
| **External B2B Clients** | Passwordless Tokenized Client Portal (`/portal/[token]`) & Gmail | Any (zero training needed) | Review RA 10173 privacy notice, grant/withdraw granular consent, submit PH business intake, upload PDFs & multi-GB media directly to Drive, and watch live verification progress. |
| **Account & Onboarding Managers** | Internal Ops Console (`/ops`) & Zero-SPI Google Sheet | Moderate–High | Provision new client vaults in 1 click, monitor onboarding completeness, inspect extracted terms, approve low/medium advisories, and send targeted revision requests via Gmail. |
| **Compliance & Finance Reviewers** | Ops HITL Workbench (`/ops/cases/[id]`) & Confidential Drive Vault | Moderate | Audit NPC 2023-04 consent proofs, resolve high-severity BIR/VAT/SEC signatory flags, and access owner-isolated `00_Confidential_BIR_and_SPI/` records. |
| **Platform & Automation Engineers** | Docker Stack, n8n (`WF-01`–`WF-09`), & DLQ Console (`/ops/dlq`) | High | Manage modular versioned workflows, monitor correlation-ID audit trails, run synthetic PH compliance suites, and trigger 1-click DLQ replays. |

---

## End-to-End Application Walkthrough

Follow a single Philippine client engagement through KlerkPH from creation to active kickoff:

### Step 1 — 1-Click Vault Provisioning & Invite Dispatch (`WF-01`)
An Account Manager opens `/ops`, enters the prospective client's legal name, entity type (*Domestic Corporation, OPC, Partnership, or Sole Proprietorship*), expected contract budget (`PHP` or `USD`), and primary contact email.
* KlerkPH creates an authoritative case record in **Supabase** (`DRAFT` → `INVITED`), provisions a standardized **6-folder client vault** inside your **5 TB Google Drive** (isolating `00_Confidential_BIR_and_SPI/` as owner-only), mints a cryptographically hashed tokenized invite link (`SHA-256` stored only—never plaintext), dispatches a branded welcome email via **Gmail**, and syncs the read-only **Google Sheets Ops Dashboard**.

### Step 2 — RA 10173 / NPC Circular 2023-04 Consent Center (`/portal/[token]`)
When the client opens their passwordless portal link, KlerkPH presents a plain-language **Philippine Data Privacy Notice** (PIC identity, DPO contact, retention schedule, and data subject rights) with **unchecked-by-default, granular consent checkboxes**:
1. *Contractual Onboarding Data Processing* (required to proceed).
2. *Automated Gemini AI Multimodal Analysis* (**optional**—if unchecked or later withdrawn via the 1-click **Manage / Withdraw Consent** drawer, KlerkPH honors the choice by vaulting documents securely in Drive and routing straight to manual human review instead of calling Gemini).

Every consent grant and withdrawal is recorded immutably in `consent_records` with policy version, `Asia/Manila` timestamp, and hashed IP.

### Step 3 — Zero-Blob Direct-to-Drive Chunked Uploads (`WF-02` & `WF-03`)
Clients submit their structured PH intake details and drag-and-drop **BIR Form 2303 (COR)**, **SEC/DTI + Secretary's Certificate**, **MSA/SOW**, **NDA/DPA**, multi-GB **Brand Kits (`.zip`)**, and **Kickoff Recordings (`.mp4`/`.wav`)**.
* Next.js validates the token and allowlist, then requests a short-lived, origin-bound **Google Drive Resumable Session URI** from n8n (`WF-02`) over an HMAC-SHA256 signed webhook.
* The browser streams **8 MiB (256 KiB-aligned) chunks directly into Google Drive** with live progress and resume recovery—zero binary bytes ever touch Cloudflare Tunnel (100 MB cap), Next.js RAM, or n8n memory.
* Small files (< 25 MB) emailed to the monitored `KlerkPH/Inbound` Gmail label are ingested identically via `WF-04`.

### Step 4 — Streaming Multimodal Intelligence & PH Compliance Validation (`WF-05` + `ai-worker`)
Once Drive confirms upload completion (`WF-03`):
* KlerkPH isolates tax/corporate PDFs inside `00_Confidential_BIR_and_SPI/` and invokes the private-network **`ai-worker` sidecar**.
* `ai-worker` streams bytes from Drive in `O(1)` memory—computing a **RA 8792 SHA-256 integrity hash**, checking **magic bytes** to block spoofed files, and streaming directly into the **Gemini File API**.
* Gemini extracts strict schema-bound JSON (`responseSchema`), after which `ai-worker` validates with **Zod**, **deterministically masks all Philippine SPI** (BIR TIN, PhilSys PSN, SSS, PhilHealth, Pag-IBIG, PH banks/mobile), runs all **10 PH regulatory rules**, and **immediately deletes** the temporary Gemini File API object in a `finally` block.
* For kickoff audio/video files, `WF-05` automatically generates a formatted **Kickoff Intelligence Brief Google Doc** inside `03_Kickoff_and_Recordings/`.

### Step 5 — Human-in-the-Loop (HITL) Workbench & Revision Loop (`WF-06`)
* **Clean pass (confidence ≥ 0.85 & zero flags):** The document auto-approves, case completeness updates live via **Supabase Realtime**, and once all required documents pass, the case promotes to `ACTIVE_CLIENT`.
* **Exception detected:** Any compliance flag—such as an unsigned SOW, an unverified corporate signatory, a > 5% budget variance, ambiguous 12% VAT treatment, or outdated *"Official Receipt"* contract wording—opens a `hitl_reviews` ticket, alerts Ops via **Slack / Discord + Gmail** (`WF-08`), and surfaces side-by-side variance cards in `/ops/cases/[id]`.
* Reviewers click **Approve**, **Override**, or **Request Revision** (sending an automated Gmail to the client listing the exact items to fix along with their Portal link).

### Step 6 — Zero-SPI Reporting, Auditability & DLQ Recovery (`WF-07` & `WF-09`)
* Every state change syncs idempotently to a **3-tab Zero-SPI Google Sheet** (`01_Active_Pipeline`, `02_Document_Ledger`, `03_SLA_and_Compliance_Metrics`) and appends to the immutable `audit_events` ledger.
* Any unhandled error anywhere in `WF-01`–`WF-08` is captured by **`WF-09` (Global Error Handler)**, scrubbed of secrets and PH SPI, logged to `dead_letter_jobs`, alerted via `WF-08`, and recoverable via **1-Click Replay** in `/ops/dlq`.

---

## Philippine Regulatory Alignment

| Statute / Issuance | Real-World Requirement | How KlerkPH Enforces It |
| :--- | :--- | :--- |
| **RA 10173** *(Data Privacy Act of 2012)* & **NPC Circular No. 2023-04** | Explicit, affirmative, granular consent; easy withdrawal; SPI protection; 72-hr breach auditability; retention limits. | Unchecked-by-default granular consent modal, immutable `consent_records`, AI opt-out routing to manual HITL, `00_Confidential_BIR_and_SPI/` owner-only Drive isolation, deterministic PH SPI masking, `retention_until` deadlines, append-only `audit_events`, and immediate Gemini File API deletion. |
| **RA 11976** *(Ease of Paying Taxes / EOPT Act, RR 7-2024 & RR 6-2026)* | **Service Invoice** replaces Official Receipt for services; 14-digit TIN (`XXX-XXX-XXX-00000` with 5-digit branch code); 12% VAT & EWT (BIR Form 2307) clarity. | Dedicated **BIR Form 2303 (COR)** schema, 5-digit vs. legacy 3-digit branch validation (`LEGACY_TIN_BRANCH_FORMAT`), `EOPT_OR_TERMINOLOGY_WARNING` on contracts referencing "Official Receipt", and `VAT_TREATMENT_AMBIGUOUS` check on VAT-registered clients. |
| **RA 11232** *(Revised Corporation Code)* | Corporate contracts must be executed by authorized officers/signatories. | Dedicated **SEC/DTI + Secretary's Certificate** extraction paired with fuzzy signatory cross-matching (`UNVERIFIED_SIGNATORY_AUTHORITY`) and BIR/SEC/SOW legal name alignment (`ENTITY_NAME_MISMATCH`). |
| **RA 8792** *(Electronic Commerce Act)* & **A.M. No. 01-7-01-SC** | Electronic document integrity, signer attribution, and non-repudiation. | Streaming **SHA-256** hashing per uploaded artifact, immutable `Asia/Manila` audit logs, signature presence checks (`MISSING_SIGNATURE`), and PH governing-law verification (`NON_PH_GOVERNING_LAW`). |

---

## System Architecture

```mermaid
flowchart TB
    Client["Client Browser (Tokenized Portal)"] -- "1. NPC 2023-04 Consent + Intake" --> Portal["Next.js App Router Portal"]
    Client -- "2. Direct 8 MiB Chunks (Zero-Blob)" --> Drive["Google Drive 5 TB (Client Vaults + Owner-Only SPI)"]
    Ops["Account Manager / Compliance Officer"] --> Portal
    Portal <--> SB["Supabase Cloud (Postgres + RLS + Auth + Realtime)"]
    Portal -- "HMAC-SHA256 Signed Webhooks" --> CF["Cloudflare Tunnel (Quick / Named)"]
    CF --> N8N["n8n Main + Redis Queue + Worker (Docker Compose)"]
    N8N -- "Private Docker Network (HMAC)" --> Worker["ai-worker Streaming Sidecar (O(1) RAM)"]
    Worker -- "Stream + RA 8792 SHA-256" --> Drive
    Worker -- "Resumable File API + Strict JSON" --> Gemini["Gemini API (Google AI Pro)"]
    N8N <--> SB
    N8N <--> Gmail["Gmail API (Intake & Outbound)"]
    N8N --> Docs["Google Docs (Kickoff Briefs)"]
    N8N --> Sheets["Google Sheets (Zero-SPI Ops View)"]
    N8N --> Notify["Slack / Discord / Gmail Alerts"]
```

### 5 TB Google Drive Vault Architecture
```text
/KlerkPH_Clients/
  └── {CLIENT_CODE}_{CompanySlug}/
      ├── 00_Confidential_BIR_and_SPI/   # Owner-ONLY (RA 10173 SPI isolation: BIR 2303, SEC GIS)
      ├── 01_Legal_and_Contracts/        # MSA, SOW, NDA/DPA (YYYY-MM-DD_{TYPE}_v{N}_{Name}.pdf)
      ├── 02_Brand_and_Creative_Assets/  # Brand guides, logos, multi-GB asset kits (5 TB pool)
      ├── 03_Kickoff_and_Recordings/     # Raw 4K/1080p MP4/audio + AI Google Doc Kickoff Brief
      ├── 04_Client_Upload_Dropzone/     # Quarantine landing zone before validation & routing
      └── 05_Deliverables_and_Archive/   # Approved onboarding packet & engagement outputs
```

### Modular n8n Workflows (`n8n/workflows/`)

| ID | Workflow | Purpose |
| :--- | :--- | :--- |
| **`WF-01`** | Case Provisioner & Invite Dispatcher | Creates case in Supabase, builds 6-folder Drive vault, sends tokenized Welcome Email, syncs Sheets. |
| **`WF-02`** | Resumable Storage Broker | Verifies active consent + allowlist, mints origin-bound Google Drive resumable upload session URI. |
| **`WF-03`** | Unified Document Ingestion Gateway | Enforces idempotency & SHA-256 deduplication, isolates SPI docs, checks AI consent gate. |
| **`WF-04`** | Gmail Intake Watcher | Monitors `KlerkPH/Inbound`, matches `[PH-XXXX]`/domain, ingests attachments < 25 MB, bounces oversized files with Portal link. |
| **`WF-05`** | Multimodal Intelligence & PH Compliance | Calls `ai-worker`, saves SPI-masked extractions, generates Kickoff Brief Google Doc, evaluates PH rules. |
| **`WF-06`** | HITL Approval & Revision Coordinator | Opens `hitl_reviews`, alerts Ops, handles Approve/Override/Revision callbacks & Gmail notices. |
| **`WF-07`** | Zero-SPI Google Sheets Sync | Idempotently upserts 3 executive ops tabs with zero Sensitive Personal Information. |
| **`WF-08`** | Pluggable Ops Notifier | Reusable Slack Block Kit / Discord Embed + Critical Gmail fallback sub-workflow. |
| **`WF-09`** | Global Error Handler & DLQ Replay | Captures unhandled failures across `WF-01`..`WF-08`, redacts SPI/secrets, writes `dead_letter_jobs`, powers 1-Click Replay. |

---

## Repository Layout

```text
klerkPH/
├── infra/                       # Docker Compose (n8n Main/Worker, Postgres, Redis, ai-worker, Cloudflared)
├── packages/contracts/          # Shared Zod/Gemini schemas, HMAC security, PH SPI masker, 10 PH rules
├── supabase/migrations/         # Authoritative 9-table schema, FSM guards, append-only triggers & RLS
├── services/ai-worker/          # Stateless O(1)-RAM streaming Drive -> Gemini File API sidecar
├── n8n/                         # Sanitized WF-01..WF-09 JSONs + validation/import/export CLI tools
├── apps/portal/                 # Next.js App Router Dual Portal (Client Portal + Ops Console + Realtime)
├── scripts/synthetic-fixtures/  # Zero-SPI Philippine client PDF/WAV generator & E2E verification suite
└── docs/                        # BRD, Architecture Decision Records (ADR-001..006) & setup runbooks
```

---

## Quickstart

### Prerequisites
* **Docker Desktop** (running), **Node.js 20+**, **npm 10+**
* **Supabase Cloud** free-tier project → see [docs/runbooks/supabase-cloud-setup.md](./docs/runbooks/supabase-cloud-setup.md)
* **Google Cloud OAuth2 (Production Mode)** + **Gemini API Key** → see [docs/runbooks/google-cloud-oauth-setup.md](./docs/runbooks/google-cloud-oauth-setup.md)

### 1. Install Dependencies & Run Automated Verification
```powershell
npm install
npm run test
npm run workflows:validate
npm run infra:validate
```

### 2. Configure Environment Contracts
Copy the example files and populate your own local credentials (never committed to Git):
```powershell
Copy-Item infra/.env.example infra/.env
Copy-Item apps/portal/.env.example apps/portal/.env.local
```

### 3. Boot the Orchestration Backbone & Web Portal
```powershell
# Start n8n Main + Worker + Postgres + Redis + ai-worker + Cloudflare Tunnel
npm run infra:up

# Import sanitized WF-01..WF-09 into n8n
npm run workflows:import

# Start the Next.js Client Portal & Internal Ops Console (http://localhost:3000)
npm run dev:portal
```

### 4. Generate Synthetic PH Compliance Test Packets
Generates 4 realistic zero-SPI Philippine test suites (Happy Path BGC Corp + Kickoff WAV, Missing Signature + Unverified Signatory, EOPT *"Official Receipt"* + VAT/Budget Mismatch, Duplicate SHA-256 + AI Opt-Out + DLQ Replay):
```powershell
npm run fixtures:generate
npm run e2e:run
```

---

## Documentation & Engineering Decisions

* **Business Requirements & Discovery:** [docs/BRD.md](./docs/BRD.md)
* **Architecture Decision Records (ADRs):**
  * [ADR-001: Dual-Database Separation (n8n Runtime vs. Supabase System of Record)](./docs/adrs/ADR-001-dual-database-separation.md)
  * [ADR-002: Personal Google OAuth2 Production Mode & Single Credential Authority](./docs/adrs/ADR-002-personal-google-oauth-single-authority.md)
  * [ADR-003: Zero-Blob Direct-to-Drive Resumable Uploads & Streaming AI Worker](./docs/adrs/ADR-003-zero-blob-resumable-and-streaming-worker.md)
  * [ADR-004: Philippine SPI Redaction, HMAC Webhook Trust & RLS Governance](./docs/adrs/ADR-004-ph-spi-redaction-and-webhook-security.md)
  * [ADR-005: Idempotency, Database-Enforced FSM & Dead-Letter Queue Replay](./docs/adrs/ADR-005-idempotency-fsm-and-dlq-recovery.md)
  * [ADR-006: Native Philippine Regulatory Compliance Architecture (RA 10173, RA 11976, RA 11232, RA 8792)](./docs/adrs/ADR-006-philippine-regulatory-compliance.md)
* **Runbooks:** [Environment Setup Guide](./docs/runbooks/env-setup-guide.md) · [Google Cloud Setup](./docs/runbooks/google-cloud-oauth-setup.md) · [Supabase Cloud Setup](./docs/runbooks/supabase-cloud-setup.md) · [90-Second Demo Script](./docs/runbooks/portfolio-demo-script.md)
#   k l e r k P H 
 
 