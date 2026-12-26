# ADR-001: Dual-Database Separation (n8n Runtime vs. Supabase Business System of Record)

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** Workflow orchestrators like n8n generate high-volume internal execution logs, queue job states, binary metadata, and credential records. Simultaneously, KlerkPH requires an authoritative, strictly typed, RLS-protected business database for client cases, RA 10173 consent proofs, AI extractions, HITL reviews, audit logs, and DLQ records, plus live WebSocket updates to the Next.js portal.

## Decision
Strictly separate the **Orchestrator Control Plane DB** from the **Business Data Plane DB**:
1. **Local Docker `n8n-postgres` (PostgreSQL 16) + `n8n-redis` (Redis 7):** Exclusively serves n8n internal state, BullMQ queue jobs, encrypted credentials, and 14-day pruned execution histories.
2. **Supabase Cloud (PostgreSQL + Auth + Realtime):** Exclusively serves KlerkPH business entities (`organizations`, `onboarding_cases`, `consent_records`, `case_documents`, `ai_extractions`, `hitl_reviews`, `audit_events`, `dead_letter_jobs`, `ops_users`).
3. **Google Sheets (`WF-07`):** Strictly a read-only, idempotently synced executive projection containing zero Sensitive Personal Information (SPI).

## Consequences
* **Pros:** Zero coupling between n8n schema upgrades and domain migrations; business state survives n8n container rebuilds; Supabase Auth and Realtime work natively with Next.js without exposing internal n8n tables; Google Sheets concurrency limits cannot corrupt transactional state.
* **Cons:** Two Postgres instances to monitor (mitigated via Docker healthchecks for `n8n-postgres` and managed reliability on Supabase Cloud).
