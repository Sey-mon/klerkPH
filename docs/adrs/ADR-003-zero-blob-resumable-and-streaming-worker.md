# ADR-003: Zero-Blob Direct-to-Drive Resumable Uploads & Streaming AI Worker

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** KlerkPH utilizes a 5 TB Google Drive pool to store high-resolution brand kits (`.zip`) and 4K/1080p kickoff call recordings (`.mp4`, up to 2 GB). Routing large binaries through Cloudflare Tunnel (100 MB free-tier request body cap), Next.js Server Routes, or n8n binary execution memory causes HTTP 413 rejections and Node.js out-of-memory (OOM) crashes.

## Decision
Adopt a **Zero-Blob Orchestration** pattern across both ingress and AI processing:
1. **Ingress (Client → 5 TB Drive):** Next.js sends a tiny JSON metadata request (< 1 KB) via HMAC webhook to `WF-02`. n8n initiates `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable` while forwarding the browser's exact `Origin` header so Google binds CORS permissions to the returned `Location` session URI. The browser then streams **8 MiB chunks** (multiples of Google's required 256 KiB alignment) directly to Drive with `Content-Range` headers and zero `Authorization` headers.
2. **AI Multimodal Processing (Drive → Gemini File API):** Rather than loading GB-scale videos into n8n RAM, `WF-05` calls a dedicated private-network **`ai-worker`** container (`services/ai-worker`, memory-capped at `512 MB`). `ai-worker` pipes Google Drive `alt=media` bytes through a single-pass stream computing **RA 8792 SHA-256**, verifying **magic bytes**, uploading via the **Gemini Resumable File API**, polling `ACTIVE`, validating strict JSON with Zod, masking PH SPI, and deleting the temporary Gemini File API object in `finally`.

## Consequences
* **Pros:** `O(1)` memory usage regardless of file size; bypasses Cloudflare 100 MB cap completely; resilient mid-upload recovery on HTTP `308 Resume Incomplete`; n8n stays pure orchestration.
* **Cons:** Requires maintaining one lightweight TypeScript microservice (`services/ai-worker`) alongside n8n in Docker Compose.
