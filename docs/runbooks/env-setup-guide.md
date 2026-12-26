# Runbook: Environment Setup Guide (`infra/.env` & `apps/portal/.env.local`)

This guide walks line-by-line through both environment files required to move **KlerkPH** from local Preview Mode to live production execution. **Never commit `.env` or `.env.local` to Git** (already blocked by `.gitignore`).

---

## Step 1: Generate Your 3 Local Cryptographic Secrets (PowerShell)

Run this single PowerShell command to generate fresh, high-entropy random keys locally on your machine (do not share or commit the output):

```powershell
Write-Output ("N8N_DB_PASSWORD=" + [Convert]::ToBase64String((1..24 | ForEach-Object { Get-Random -Maximum 256 })) -replace '[+/=]','A')
Write-Output ("N8N_ENCRYPTION_KEY=" + (node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"))
Write-Output ("KLERKPH_HMAC_SECRET=" + (node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"))
```

> **CRITICAL SYNC RULE:** Copy the exact same `KLERKPH_HMAC_SECRET` value into **BOTH** `infra/.env` AND `apps/portal/.env.local`. All signed webhooks between Next.js, n8n, and `ai-worker` verify against this shared secret.

---

## Step 2: Fill `infra/.env` (Copied from `infra/.env.example`)

| Variable | Required Now? | Exact Value / Where to Get It |
| :--- | :---: | :--- |
| `TZ` | Yes | Keep `Asia/Manila` |
| `DEFAULT_CURRENCY` | Yes | Keep `PHP` |
| `PRIVACY_POLICY_VERSION` | Yes | Keep `2026.1-PH` |
| `DPO_CONTACT_EMAIL` | Yes | Your contact / DPO email shown in RA 10173 notices |
| `N8N_DB_USER` | Yes | Keep `n8n_admin` |
| `N8N_DB_PASSWORD` | Yes | Paste generated value from Step 1 |
| `N8N_DB_NAME` | Yes | Keep `n8n_runtime` |
| `N8N_ENCRYPTION_KEY` | Yes | Paste 64-hex value from Step 1 (**back this up** — n8n encrypts credentials with it) |
| `N8N_HOST` / `N8N_PROTOCOL` | Yes | Local default: `localhost` / `http` (or your tunnel domain / `https` once live) |
| `WEBHOOK_URL` | Yes | Start with `http://localhost:5678/`, then update with your `https://*.trycloudflare.com/` URL once Docker starts |
| `N8N_API_URL` | Optional (for CLI) | Keep `http://127.0.0.1:5678` |
| `N8N_API_KEY` | After 1st boot | After booting n8n, open `http://localhost:5678` → *Settings → n8n API → Create API Key* (used by `npm run workflows:import`) |
| `KLERKPH_HMAC_SECRET` | **Yes (Shared)** | Paste 64-hex value from Step 1 (**must match `apps/portal/.env.local`**) |
| `KLERKPH_PORTAL_BASE_URL` | Yes | `http://localhost:3000` (or your Vercel URL once deployed) |
| `SUPABASE_URL` | **Yes** | Supabase Dashboard → *Project Settings → API → Project URL* (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Supabase Dashboard → *Project Settings → API → `service_role` / Secret key* (server-only!) |
| `GEMINI_API_KEY` | **Yes** | [Google AI Studio](https://aistudio.google.com/) → *Get API Key* (backed by Google AI Pro credits) |
| `GEMINI_PRIMARY_MODEL` | Yes | Default `gemini-2.5-pro` (or any stable frontier Gemini model alias in AI Studio) |
| `GEMINI_FALLBACK_MODEL` | Yes | Default `gemini-2.5-flash` |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | **Yes** | Create folder `KlerkPH_Clients` in your 5 TB Drive; copy ID after `/folders/` in URL |
| `GOOGLE_SHEETS_OPS_ID` | **Yes** | Create 3-tab Ops Sheet (`01_Active_Pipeline`, `02_Document_Ledger`, `03_SLA_and_Compliance_Metrics`); copy ID between `/d/` and `/edit` |
| `GMAIL_INTAKE_LABEL` | Yes | Create label `KlerkPH/Inbound` in Gmail |
| `ALERT_CHANNEL` | Yes | `discord`, `slack`, or `none` (set `none` if you only want Gmail critical alerts for now) |
| `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` | Optional | Paste Incoming Webhook URL matching `ALERT_CHANNEL` |
| `OPS_FALLBACK_EMAIL` | Yes | Email receiving `CRITICAL` DLQ & error alerts |
| `CLOUDFLARE_TUNNEL_TOKEN` | Optional | Leave blank for zero-config Quick Tunnel (`*.trycloudflare.com`); paste token for a custom domain |

---

## Step 3: Fill `apps/portal/.env.local` (Copied from `apps/portal/.env.example`)

```powershell
Copy-Item apps/portal/.env.example apps/portal/.env.local
```

| Variable | Required? | Exact Value / Where to Match |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Yes | `http://localhost:3000` (or your Vercel production URL) |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | Same `SUPABASE_URL` as `infra/.env` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Supabase Dashboard → *Project Settings → API → `anon` / Publishable key* |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Same `SUPABASE_SERVICE_ROLE_KEY` as `infra/.env` (never prefixed with `NEXT_PUBLIC_`) |
| `KLERKPH_HMAC_SECRET` | **Yes (Shared)** | **Exact same** 64-hex string as `infra/.env` |
| `N8N_WEBHOOK_BASE_URL` | **Yes** | Local: `http://127.0.0.1:5678/webhook` (or `https://<tunnel-domain>/webhook` when portal runs on Vercel!) |
| `NEXT_PUBLIC_OPS_SHEETS_URL` | Optional | Full URL to your `KlerkPH Executive Ops Dashboard` Google Sheet |
| `NEXT_PUBLIC_DPO_EMAIL` | Yes | Same as `DPO_CONTACT_EMAIL` |
| `NEXT_PUBLIC_PRIVACY_POLICY_VERSION` | Yes | `2026.1-PH` |

---

## Step 4: Order of First-Time Bring-Up

1. Apply Supabase migrations (`0001` → `0002` → `0003`, plus optional `seed.sql`) via Supabase MCP or SQL Editor.
2. Fill `infra/.env` and `apps/portal/.env.local`.
3. Start Docker stack: `npm run infra:up`
4. Open `http://localhost:5678`, finish n8n owner setup, generate `N8N_API_KEY`, add it to `infra/.env`, and run `npm run workflows:import`.
5. Bind Google Drive, Gmail, Google Docs, and Google Sheets OAuth2 credentials inside n8n UI (see `docs/runbooks/google-cloud-oauth-setup.md`) and activate `WF-01`..`WF-09`.
6. Start Next.js portal: `npm run dev:portal` → open `http://localhost:3000`.
