# ADR-006: Native Philippine Regulatory Compliance Architecture

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** Generic North American/EU onboarding templates fail in Philippine B2B operations because Philippine entities operate under distinct statutory requirements: the **Data Privacy Act of 2012 (RA 10173)** and **NPC Circular No. 2023-04**, the **Ease of Paying Taxes Act (RA 11976 / EOPT Act)**, the **Revised Corporation Code (RA 11232)**, and the **Electronic Commerce Act (RA 8792)**.

## Decision
Embed Philippine compliance natively into KlerkPH's data model, UX, AI schemas, and deterministic rules engine:
1. **RA 10173 & NPC Circular No. 2023-04 (Consent & SPI):**
   * Enforce non-pre-ticked, granular consent checkboxes in the Client Portal with separate opt-in for *Contractual Onboarding* vs. *Automated Gemini AI Processing*.
   * Persist immutable evidentiary proofs in `consent_records` (`policy_version`, `ip_hash`, `user_agent`, `recorded_at`, `withdrawn_at`) and expose a 1-click **Withdraw Consent** flow.
   * When AI consent is withheld or withdrawn, `WF-03` bypasses `ai-worker`/Gemini cleanly and routes the document to manual human review (`HITL_REVIEW` with reason `AI_CONSENT_OPT_OUT`).
   * Enforce configurable `retention_until` deadlines and append-only `audit_events` for 72-hour NPC Circular 16-03 breach readiness.
2. **RA 11976 (EOPT Act, RR No. 7-2024 & RR No. 6-2026):**
   * Model **BIR Form 2303 (COR)** with 14-digit TIN (`XXX-XXX-XXX-00000`, 9-digit base + 5-digit branch code), flagging legacy 3-digit branch codes (`LEGACY_TIN_BRANCH_FORMAT`).
   * Detect outdated *"Official Receipt (OR)"* wording in SOWs/MSAs (`EOPT_OR_TERMINOLOGY_WARNING`), requiring **Service Invoice** wording for Input VAT substantiation.
   * Verify **12% VAT-Inclusive vs. VAT-Exclusive vs. Zero-Rated** clarity (`VAT_TREATMENT_AMBIGUOUS`) and track **EWT (BIR Form 2307)** applicability.
3. **RA 11232 (Corporate KYB) & RA 8792 (Electronic Evidence):**
   * Ingest **SEC + GIS / Secretary's Certificate** or **DTI Business Name Certificate** and fuzzy-match contract signers against authorized corporate officers (`UNVERIFIED_SIGNATORY_AUTHORITY`).
   * Compute streaming **SHA-256** digests on every uploaded artifact with `Asia/Manila` immutable audit logs and Philippine governing-law verification (`NON_PH_GOVERNING_LAW`).

## Consequences
* **Pros:** Directly addresses real-world Philippine agency tax, legal, and privacy audit failures rather than merely localizing labels.
* **Cons:** Requires updating versioned prompts and compliance rules in `@klerkph/contracts` whenever the BIR or NPC issues superseding revenue regulations or circulars.
