# ADR-005: Idempotency, Database-Enforced FSM & Dead-Letter Queue Replay

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** Distributed webhook workflows inevitably face retried HTTP calls, double-clicked upload buttons, duplicate emails, Gemini API 429 rate limits, and transient Google API timeouts. Without formal state and recovery boundaries, onboarding pipelines create duplicate Drive folders, double-charge Gemini tokens, or silently lose client submissions.

## Decision
1. **Database-Enforced Idempotency:** Every document ingestion carries a unique `idempotency_key` (`portal:<caseId>:<driveFileId>` or `gmail:<messageId>:<attachmentIdx>`), backed by a partial unique index on `(case_id, sha256_hash)` so identical file re-uploads short-circuit with zero duplicate Gemini calls.
2. **PostgreSQL Trigger-Enforced Finite State Machine (FSM):** `enforce_case_state_transition()` validates every `onboarding_cases.status` update directly inside Supabase Postgres, rejecting illegal state jumps regardless of caller.
3. **Resilient AI Retries + Centralized DLQ (`WF-09`):** `ai-worker` executes 3× jittered exponential backoff and falls back from `GEMINI_PRIMARY_MODEL` to `GEMINI_FALLBACK_MODEL`. Any unrecovered failure across `WF-01`..`WF-08` invokes `WF-09`, which redacts SPI/secrets, writes a ticket to `dead_letter_jobs`, fires a `CRITICAL` alert via `WF-08`, and supports **1-Click Replay** from `/ops/dlq` using the original `correlation_id` and `replay_webhook_path`.

## Consequences
* **Pros:** Safe retries across every boundary; zero silent data loss; rapid operational recovery without inspecting raw Docker logs.
* **Cons:** Developers adding new case statuses must register valid transitions in the SQL migration trigger alongside `@klerkph/contracts/enums`.
