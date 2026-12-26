# Runbook: Google Cloud OAuth2 (Production Mode) & Google AI Pro (5 TB) Setup

Because KlerkPH connects to a personal `@gmail.com` **Google AI Pro (5 TB)** account, **n8n acts as the Single Credential Authority** using **OAuth2 User Credentials** (see `docs/adrs/ADR-002-personal-google-oauth-single-authority.md`).

---

## 1. Enable Required Google Workspace APIs
1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project named **`KlerkPH-Prod`**.
2. Go to **APIs & Services → Library** and enable all 4 APIs:
   * **Google Drive API**
   * **Gmail API**
   * **Google Docs API**
   * **Google Sheets API**

## 2. Configure OAuth Consent Screen (**CRITICAL: Avoid 7-Day Expiry**)
1. Navigate to **APIs & Services → OAuth consent screen**.
2. Choose **External** (required for `@gmail.com` personal accounts) → fill App Name (`KlerkPH`), Support Email, and Developer Contact Email.
3. Add the minimal required scopes:
   * `https://www.googleapis.com/auth/drive`
   * `https://www.googleapis.com/auth/gmail.modify`
   * `https://www.googleapis.com/auth/documents`
   * `https://www.googleapis.com/auth/spreadsheets`
4. **Publish App to Production:** Click **Publish App** under *Publishing Status*.
   * *Why?* Google Cloud apps left in **Testing** expire OAuth refresh tokens every **7 days**. Publishing to **In Production** (without submitting for public verification) allows up to 100 personal/owner grants and keeps refresh tokens long-lived. During initial sign-in inside n8n, click *Advanced → Go to KlerkPH (unsafe)* once to authorize your own app.

## 3. Create OAuth2 Web Client for n8n
1. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application**.
2. Add Authorized Redirect URIs:
   * Local dev: `http://localhost:5678/rest/oauth2-credential/callback`
   * Cloudflare Tunnel (when live): `https://<your-tunnel-domain>/rest/oauth2-credential/callback`
3. Copy **Client ID** and **Client Secret** directly into n8n Credentials (`Google Drive OAuth2`, `Gmail OAuth2`, `Google Docs OAuth2`, `Google Sheets OAuth2`).

## 4. Provision Your 5 TB Drive Root Vault, Ops Sheet & Gmail Label
1. In Google Drive, create a top-level folder named **`KlerkPH_Clients`**. Copy the folder ID from its URL → `GOOGLE_DRIVE_ROOT_FOLDER_ID` in `infra/.env`.
2. In Google Sheets, create a spreadsheet named **`KlerkPH Executive Ops Dashboard`** with 3 tabs:
   * `01_Active_Pipeline`
   * `02_Document_Ledger`
   * `03_SLA_and_Compliance_Metrics`
   Copy its Spreadsheet ID → `GOOGLE_SHEETS_OPS_ID` in `infra/.env`.
3. In Gmail, create a label named **`KlerkPH/Inbound`** (for `WF-04`).

## 5. Claim Your Gemini API Key (Google AI Studio)
1. Sign in at [aistudio.google.com](https://aistudio.google.com/) with your Google AI Pro account (and link any Google Developer Program credits).
2. Generate an API key → paste into `GEMINI_API_KEY` inside `infra/.env` (never committed to Git).
