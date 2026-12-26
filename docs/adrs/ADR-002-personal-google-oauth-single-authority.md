# ADR-002: Personal Google OAuth2 Production Mode & Single Credential Authority

* **Status:** Accepted
* **Date:** 2026-12-26
* **Context:** KlerkPH leverages a personal `@gmail.com` **Google AI Pro (5 TB)** plan for Drive storage, Gmail intake/dispatch, Google Docs generation, and Google Sheets sync. Two Google platform constraints apply:
  1. Google Service Accounts carry **0 bytes of personal Drive storage quota** and cannot upload files into personal Gmail Drive folders.
  2. Google Cloud OAuth2 apps left in **Testing** publishing status automatically expire refresh tokens every **7 days**, breaking unattended automation.

## Decision
1. Use **Google OAuth2 User Credentials** rather than Service Accounts for Drive, Gmail, Docs, and Sheets.
2. Publish the Google Cloud OAuth Consent Screen to **In Production** (unverified personal/internal usage permits up to 100 authorized users without public review and eliminates the 7-day refresh token expiration).
3. Establish **n8n as the Single Credential Authority:** Only n8n stores and refreshes Google OAuth2 tokens. Neither Next.js nor client browsers ever hold Google refresh tokens. When the browser needs to upload multi-GB files directly to Drive, n8n (`WF-02`) mints a single-file, origin-bound resumable upload session URI (`Location`) and returns only that temporary capability URL.

## Consequences
* **Pros:** Uninterrupted long-lived automation without weekly re-login; eliminates credential sprawl across services; prevents Google OAuth secret exposure to the browser.
* **Cons:** Initial OAuth grant displays Google's standard one-time "unverified app" click-through warning for the owner account (documented in `docs/runbooks/google-cloud-oauth-setup.md`).
