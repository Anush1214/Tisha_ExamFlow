# Trisha ExamFlow

End-to-end multi-exam **Registration, Confirmation, Hall Ticket Generation, and Gate Attendance Automation Dashboard** for **Trisha Group of Institutions** (`https://trishaedu.com/`).

Built with **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL (Supabase) + Prisma ORM**, **Google Sheets API v4 (single Service Account — zero per-exam Apps Script)**, **Nodemailer (AES-256-GCM encrypted per-exam SMTP)**, **MSG91 WhatsApp Business API v5**, **`pdf-lib`**, and **HMAC-SHA256 QR verification**.

---

## Architecture Highlights

- **Zero Per-Exam Scripting:** One Google Cloud Service Account connects to every exam's Google Sheet directly via Sheets API v4. Staff simply share the Sheet (Editor role) with the bot email and paste the URL in the Create Exam wizard.
- **Per-Exam Multi-SMTP Vault:** Store Gmail App Passwords, Google Workspace SMTP, or Brevo/SES relays per exam/department. Encrypted at rest using AES-256-GCM (`src/lib/crypto.ts`).
- **Android WhatsApp `.bin` Fix:** Hall Ticket PDFs are uploaded to Supabase Storage with explicit `Content-Type: application/pdf`. Before every MSG91 document dispatch, `verifyPublicPdfUrl()` confirms `HTTP 200` and `content-type: application/pdf`. Google Drive & `raw.githubusercontent.com` URLs are blocked.
- **Anti-Self-Check-In Gate QR Security:** Every QR encodes `https://<APP_URL>/verify?exam=<id>&reg=<no>&sig=<12-char-HMAC>`. Opening `/verify` is strictly read-only. Marking `PRESENT` requires a matching exam date in IST (if enabled) and the exam's 4-digit Gate PIN.
- **Persistent Resumable Dispatch Queue:** Backed by `dispatch_jobs` and `dispatch_items` tables, processing 5 students/batch with 1s throttling, idempotency guards, Pause/Resume, and Retry Failed Only.

---

## 1. Environment Setup (`.env`)

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Generate cryptographic secrets:

```bash
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('QR_HMAC_SECRET=' + require('crypto').randomBytes(32).toString('base64url'))"
node -e "console.log('CRON_SECRET=' + require('crypto').randomBytes(24).toString('base64url'))"
```

Then push the schema and seed the database:

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Sign in at `http://localhost:3000/login` with `ADMIN_DEFAULT_EMAIL` and `ADMIN_DEFAULT_PASSWORD`.

---

## 2. Supabase PostgreSQL & Storage Bucket (`hall-tickets`)

1. Create a Supabase project and copy:
   - **Transaction Pooler URL** (port `6543`, `?pgbouncer=true`) → `DATABASE_URL`
   - **Direct Connection URL** (port `5432`) → `DIRECT_URL`
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Service Role Key** (Settings → API) → `SUPABASE_SERVICE_ROLE_KEY`
2. In **Storage**, create a **public** bucket named `hall-tickets`.
3. Add a public read policy so WhatsApp/MSG91 can fetch PDFs:
   ```sql
   create policy "Public read hall-tickets"
   on storage.objects for select
   using (bucket_id = 'hall-tickets');
   ```
   Uploads always happen server-side via `SUPABASE_SERVICE_ROLE_KEY` with `contentType: 'application/pdf'`.

---

## 3. Google Cloud Service Account Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create/select a project.
2. Enable **Google Sheets API**.
3. Go to **IAM & Admin → Service Accounts** → create e.g. `examflow-bot`.
4. Under **Keys → Add Key → Create new key (JSON)**, download the JSON key.
5. Copy into `.env`:
   - `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (keep `\n` escaped inside quotes)
6. **For every new exam**, open the exam's Google Sheet → **Share** → add `GOOGLE_SERVICE_ACCOUNT_EMAIL` as **Editor**.

---

## 4. Gmail / Google Workspace App Passwords

1. Enable **2-Step Verification** on the sending Google account (`udupi98@siddhanthfoundation.com`, `admissions@trishaedu.com`, etc.).
2. Open **Security → App passwords**, generate a 16-character password for "Mail / ExamFlow".
3. In Trisha ExamFlow, go to **Email Accounts → Add Email Account**:
   - Gmail SSL preset: `smtp.gmail.com`, Port `465`, SSL enabled
   - Workspace TLS preset: `smtp.gmail.com`, Port `587`, STARTTLS (`smtpSecure: false`)
4. Click **Send Test** to verify the SMTP handshake before linking to an exam.

---

## 5. MSG91 WhatsApp Business API v5 Utility Templates

Configure in **MSG91 & WhatsApp** (`/whatsapp`):

1. **Stage 1 — Text Utility Template (Confirmation):**
   - Body variables:
     - `body_1`: Student Name
     - `body_2`: Hall Ticket / Reg No
     - `body_3`: Exam Name & Venue
     - `body_4`: PYQ / Resource Link or Instructions
2. **Stage 2 — Media Document Utility Template (Hall Ticket PDF):**
   - Header: **Document** (`header_1` receives `{ type: "document", filename: "<HT>.pdf", value: "<supabase_pdf_url>" }`)
   - Body variables:
     - `body_1`: Student Name
     - `body_2`: Hall Ticket No
     - `body_3`: Exam Name & Venue
     - `body_4`: Exam Date, Reporting Time & Instructions

---

## 6. Automated 60-Second Sheet Sync Cron

Call `/api/cron/sync-sheets` every minute using Vercel Cron, GitHub Actions, cron-job.org, or VPS crontab:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  "https://<YOUR_APP_URL>/api/cron/sync-sheets"
```

---

## Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run typecheck` | Run strict TypeScript checking |
| `npm run build` | Production build |
| `npm run db:push` | Push Prisma schema to PostgreSQL |
| `npm run db:seed` | Seed default InstitutionSettings + SUPER_ADMIN |
