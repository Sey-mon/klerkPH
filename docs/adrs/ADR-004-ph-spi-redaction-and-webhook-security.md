# ADR-004: Philippine SPI Redaction, HMAC Webhook Trust & RLS Governance

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** Client onboarding handles **Sensitive Personal Information (SPI)** under the Philippine Data Privacy Act of 2012 (**RA 10173**)—specifically BIR TINs, corporate registration IDs, signatory details, and financial/banking identifiers—alongside cross-service webhooks between Next.js, n8n, and `ai-worker`.

## Decision
Enforce defense-in-depth across four layers:
1. **HMAC-SHA256 Signed Webhooks with Replay Protection:** Every Next.js → n8n and n8n → `ai-worker` request must carry `X-KlerkPH-Timestamp`, `X-KlerkPH-Correlation-Id`, `X-KlerkPH-Idempotency-Key`, and `X-KlerkPH-Signature` (`v1=HMAC_SHA256(secret, "${timestamp}.${rawBody}")`). Verification uses constant-time comparison (`crypto.timingSafeEqual`) and rejects timestamps older than **300 seconds**.
2. **Deterministic Philippine SPI Masking (`@klerkph/contracts/pii`):** Applied inside `ai-worker` before persisting extraction JSON and inside `WF-09` before persisting DLQ payloads. Deterministically masks 14-digit/12-digit BIR TINs (`***-***-789-00000`), PhilSys PSN (`****-****-****-1234`), SSS, PhilHealth, Pag-IBIG MID, PH bank/e-wallet accounts, PH mobile numbers, and secret keys.
3. **Storage Isolation & Ephemeral AI Hygiene:** `BIR_2303_COR` and `SEC_DTI_KYB` documents live strictly inside owner-only `00_Confidential_BIR_and_SPI/` Drive folders. Temporary Gemini File API files are deleted immediately after inference in a `finally` block.
4. **Default-Deny Row-Level Security (RLS) & Token Hashing:** RLS is enabled on all 9 Supabase tables; client portal invite tokens and client IPs are stored strictly as `SHA-256` digests.

## Consequences
* **Pros:** Zero raw SPI in Google Sheets, Slack/Discord alerts, Supabase extraction JSON, or DLQ logs; cryptographically authenticated service boundaries.
* **Cons:** Requires rotating `KLERKPH_HMAC_SECRET` in sync across Next.js, n8n, and `ai-worker`.
