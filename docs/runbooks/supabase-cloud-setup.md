# Runbook: Supabase Cloud Setup (Authoritative System of Record)

## 1. Create Your Free Supabase Cloud Project
1. Sign in at [supabase.com](https://supabase.com) and create a new project (choose **Singapore `ap-southeast-1`** for lowest latency to the Philippines).
2. From **Project Settings → API**, copy:
   * `Project URL` → `SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_URL`
   * `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   * `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` *(server-only! NEVER expose to browser)*

## 2. Apply Versioned Migrations (In Order)
Open **Supabase Dashboard → SQL Editor** and execute each migration file verbatim in order:
1. `supabase/migrations/0001_core_schema.sql`
2. `supabase/migrations/0002_fsm_and_triggers.sql`
3. `supabase/migrations/0003_rls_policies.sql`
4. *(Optional for portfolio demo)* `supabase/seed.sql`

## 3. Create Your First Admin Ops User
1. Go to **Authentication → Users → Add User** and create your internal Ops email/password.
2. Copy the new user's UUID and run in **SQL Editor**:
   ```sql
   INSERT INTO ops_users (id, email, full_name, role)
   VALUES ('<USER_UUID>', 'admin@your-email.com', 'Platform Admin', 'admin');
   ```
3. You can now sign into `http://localhost:3000/ops` with full `admin` privileges (including HITL review & DLQ 1-Click Replay).

## 4. Verify Realtime & RLS
* Confirm **Database → Replication → `supabase_realtime`** lists `onboarding_cases`, `case_documents`, `hitl_reviews`, `consent_records`, and `dead_letter_jobs`.
* Confirm every table under **Authentication → Policies** shows **RLS Enabled**.
