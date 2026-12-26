# Portfolio Demo Script (90-Second Executive Walkthrough)

Use this tight 90-second sequence when recording a Loom video or walking a hiring manager / enterprise client live through **KlerkPH**:

1. **0:00 – 0:15 | The Architecture Hook (`/`)**
   * Open `http://localhost:3000`. Show the clean **KlerkPH** brand header and highlight the 4 core guarantees: **Zero-Blob 5 TB Drive Uploads**, **NPC Circular 2023-04 Consent Gate**, **10 PH Regulatory Rules (RA 10173, RA 11976 EOPT, RA 11232, RA 8792)**, and **Supabase FSM + DLQ Replay**.
2. **0:15 – 0:35 | Client Portal & RA 10173 Consent (`/portal/klerkph_demo_maharlika_2026`)**
   * Show the **unchecked-by-default granular consent center** (pointing out that withdrawing AI consent cleanly routes files to human review instead of calling Gemini).
   * Drop a PDF or large `.mp4` kickoff file into the **Chunked Direct-to-Drive Uploader** — explain how 8 MiB (256 KiB-aligned) chunks go straight from browser → 5 TB Google Drive without hitting Cloudflare’s 100 MB cap or n8n memory.
3. **0:35 – 1:05 | PH Compliance HITL Workbench (`/ops/cases/22222222-2222-4222-8222-222222222202`)**
   * Open the flagged **Makati FinTech Ventures OPC** case.
   * Point out the 5 automated Philippine statutory catches side-by-side: `MISSING_SIGNATURE` (RA 8792), `BUDGET_MISMATCH` (`₱300k` vs `₱420k`), `VAT_TREATMENT_AMBIGUOUS` (12% VAT unspecified), `EOPT_OR_TERMINOLOGY_WARNING` (outdated *"Official Receipt"* vs. **Service Invoice** under RA 11976), and `MISSING_RA10173_DPA_CLAUSE`.
   * Point out the masked BIR TIN (`***-***-321-000`) and click **Request Client Revision**.
4. **1:05 – 1:30 | Enterprise Resilience & Zero-SPI Outputs (`/ops/dlq` + Drive + Sheets)**
   * Open `/ops/dlq` and demonstrate **1-Click Replay** (`WF-09`), noting how Bearer tokens and PH SPI are scrubbed before DLQ persistence.
   * Flash the 6-folder **5 TB Google Drive Vault** (highlighting owner-only `00_Confidential_BIR_and_SPI/` and the Gemini-generated **Kickoff Intelligence Brief Google Doc**) and the **Zero-SPI 3-Tab Google Sheet**.
