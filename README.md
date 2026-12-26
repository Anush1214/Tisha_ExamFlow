<div align="center">

<img src="public/images/trisha-logo.png" alt="Trisha Group of Institutions" width="240" />

# Trisha ExamFlow

**End-to-End Multi-Exam Registration, Confirmation, Hall Ticket Generation, Final Marks Reports & Gate Attendance Automation Portal**  
Built for **Trisha Group of Institutions** (`https://trishaedu.com/`)

[![Live Portal](https://img.shields.io/badge/Live_Portal-trisha--examflow.vercel.app-D98218?style=for-the-badge&logo=vercel&logoColor=white)](https://trisha-examflow.vercel.app)
[![User Manual Video](https://img.shields.io/badge/Watch_User_Manual-05%3A55_HD_Video-0B1F3A?style=for-the-badge&logo=youtube&logoColor=white)](https://hytiyofziouwekdbixcg.supabase.co/storage/v1/object/public/hall-tickets/manual/Trisha_ExamFlow_User_Manual.mp4)

<br/>

![Next.js 15](https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase_PostgreSQL-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_ORM-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Google Sheets API](https://img.shields.io/badge/Google_Sheets_API_v4-34A853?style=flat-square&logo=googlesheets&logoColor=white)
![Nodemailer](https://img.shields.io/badge/Nodemailer_SMTP-0F9D58?style=flat-square&logo=gmail&logoColor=white)
![MSG91 WhatsApp](https://img.shields.io/badge/MSG91_WhatsApp_v5-25D366?style=flat-square&logo=whatsapp&logoColor=white)
![pdf-lib](https://img.shields.io/badge/pdf--lib_%2B_sharp-B91C1C?style=flat-square&logo=adobeacrobatreader&logoColor=white)
![HMAC QR](https://img.shields.io/badge/AES--256--GCM_%7C_HMAC_QR-0B1F3A?style=flat-square&logo=lock&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on_Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## Live Website

- **Production Portal:** [https://trisha-examflow.vercel.app](https://trisha-examflow.vercel.app)
- **In-App User Manual:** [https://trisha-examflow.vercel.app/manual](https://trisha-examflow.vercel.app/manual)
- **Written Operations Guide:** [USER_GUIDE.md](USER_GUIDE.md)
- **Complete Prompts History:** [PROMPTS_HISTORY.md](PROMPTS_HISTORY.md)

---

## Complete User Manual Video (05:55 HD with Audio)

Click the preview below to watch or download the full narrated walkthrough covering every page from start to end:

<div align="center">

[![Watch Trisha ExamFlow Complete User Manual Video](public/images/preview/manual-poster.png)](https://hytiyofziouwekdbixcg.supabase.co/storage/v1/object/public/hall-tickets/manual/Trisha_ExamFlow_User_Manual.mp4)

**[▶ Watch / Download `Trisha_ExamFlow_User_Manual.mp4` (12.64 MB • 1280×720 HD • Voiceover)](https://hytiyofziouwekdbixcg.supabase.co/storage/v1/object/public/hall-tickets/manual/Trisha_ExamFlow_User_Manual.mp4)**

</div>

| Timestamp | Chapter |
| :---: | :--- |
| `0:00` | Sign In (`/login`) |
| `0:28` | Dashboard Overview & Navigation (`/`) |
| `0:53` | Exams Directory (`/exams`) |
| `1:16` | Create Exam Wizard — 4 Steps (`/exams/new`) |
| `1:51` | Exam Workspace & Per-Student Checklist (`/exams/[id]`) |
| `2:28` | Hall Ticket Template Studio (`/exams/[id]/template`) |
| `2:55` | Messages & Previews (`/exams/[id]/messages`) |
| `3:23` | Send Hall Tickets Dispatch Center (`/exams/[id]/dispatch`) |
| `3:53` | Final Marks Reports & Mock 1/2 Matrix (`/exams/[id]/reports`) |
| `4:28` | Email Accounts Setup (`/email-accounts`) |
| `4:55` | MSG91 & WhatsApp Manager (`/whatsapp`) |
| `5:24` | Gate Scanner & Institution Settings (`/scanner` & `/settings`) |

---

## Website Preview

### Exam Workspace & Per-Student Selective Dispatch Checklist
![Exam Workspace Preview](public/images/preview/workspace-preview.png)

### Final Marks Reports & Mock 1 / Mock 2 Matrix Verification
![Final Marks Reports Preview](public/images/preview/reports-preview.png)

---

## Start-to-End Architecture

```mermaid
flowchart LR
    subgraph Input["1. Student Registration"]
        A["Google Form"] --> B["Google Sheet\n(Form Responses 1)"]
    end

    subgraph Core["2. Trisha ExamFlow (Next.js 15 + Vercel)"]
        C["Sheets Sync Engine\n(Google Sheets API v4)"]
        D["PostgreSQL + Prisma\n(Supabase)"]
        E["PDF / PNG Engine\n(pdf-lib + sharp + QR)"]
    end

    subgraph Security["3. Storage & Verification"]
        F["Supabase Storage\n(hall-tickets bucket)"]
        G["AES-256-GCM Vault\n+ HMAC-SHA256 QR"]
    end

    subgraph Delivery["4. Automated Delivery"]
        H["Nodemailer\n(Per-Exam SMTP)"]
        I["MSG91 WhatsApp v5\n(Text / PDF / PNG)"]
    end

    subgraph Verify["5. Exam Day & Results"]
        J["Gate QR Check-In\n(/verify + 4-Digit PIN)"]
        K["Digital Scorecard QR\n(/report-verify)"]
    end

    B --> C
    C <--> D
    C -->|Write statuses back| B
    D --> E
    E --> F
    G -.->|Encrypts keys & signs QR| D
    G -.->|Signs URLs| E
    D --> H
    F --> I
    H & I --> J
    H & I --> K
```

| Stage | What Happens (Simple View) | Tech Used |
| :--- | :--- | :--- |
| **1. Registration** | Student fills out a Google Form; row lands in the linked Google Sheet (shared once with the bot email). | Google Forms, Google Sheets |
| **2. Sync & Dedupe** | ExamFlow reads new rows, blocks duplicates (`name + phone`), and assigns an atomic unique `Hall Ticket No`. | **Next.js 15**, **Google Sheets API v4**, **PostgreSQL (Supabase)**, **Prisma** |
| **3. Instant Confirm** | Sends Stage 1 confirmation message and writes `Ack Email` / `Ack WA` statuses back to the Sheet. | **Nodemailer** (SMTP), **MSG91 WhatsApp v5** |
| **4. Document Studio** | Generates personalized A4 Hall Tickets & Mock 1/2 Scorecards (built-in or custom PDF/PNG template) with signed QR codes. | **`pdf-lib`**, **`sharp`**, **`pdfjs-dist`**, **`qrcode`** |
| **5. Safe Hosting** | Uploads generated PDFs/PNGs with verified `application/pdf` / `image/png` headers so Android WhatsApp never renames them to `.bin`. | **Supabase Storage** |
| **6. Dispatch** | Sends Hall Tickets or Marks Reports to everyone — or only checked students — with Dry Run, Pause/Resume & Retry. | **Vercel** (`bom1` Mumbai), **Prisma Queue** |
| **7. Verification** | Hall Ticket QR checks gate attendance (requires **4-digit Gate PIN**); Scorecard QR opens a read-only digital report card. | **HMAC-SHA256**, **`html5-qrcode`** (`/scanner`) |

---

## Architecture Highlights

- **Zero Per-Exam Scripting:** One Google Cloud Service Account connects to every exam's Google Sheet directly via Sheets API v4. Staff simply share the Sheet (Editor role) with the bot email and paste the URL in the Create Exam wizard.
- **Per-Exam Multi-SMTP Vault:** Store Gmail App Passwords, Google Workspace SMTP, or Brevo/SES relays per exam/department. Encrypted at rest using **AES-256-GCM** (`src/lib/crypto.ts`).
- **Android WhatsApp `.bin` Fix:** Hall Ticket PDFs/PNGs are uploaded to Supabase Storage with explicit `Content-Type: application/pdf` (or `image/png`). Before every MSG91 dispatch, `verifyPublicMediaUrl()` confirms `HTTP 200` and MIME type. Google Drive & `raw.githubusercontent.com` URLs are blocked.
- **Tamper-Proof QR Codes (Two Separate Flows):**
  - **Hall Ticket QR (`/verify`):** Read-only check-in card protected by a **4-digit Gate PIN** and optional exam-day IST lock (anti-self-check-in).
  - **Digital Scorecard QR (`/report-verify`):** Read-only verified digital scorecard (Mock 1 & Mock 2 matrix, `Absent` in bold red, independent grand totals) with a distinct HMAC domain separator — no attendance controls.
- **Strict Zero-Mixup Marks Matching:** Final Marks Reports match strictly by exact `Hall Ticket No` + **Name & Phone cross-check**. Mismatched, duplicate, or unmatched rows are automatically **blocked** from sending.
- **Persistent Resumable Dispatch Queue:** Backed by `dispatch_jobs` and `dispatch_items` tables, with idempotency guards, Pause/Resume, Dry Run, Retry Failed Only, and optional per-student checklist selection.
- **In-App MSG91 Template Builder:** Fetch all approved templates (auto-filling namespaces, language codes, and variable counts) and submit new Utility templates for Meta approval directly from `/whatsapp`.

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
   Uploads always happen server-side via `SUPABASE_SERVICE_ROLE_KEY` with explicit `contentType`.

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

1. Enable **2-Step Verification** on the sending Google account.
2. Open **Security → App passwords**, generate a 16-character password for "Trisha ExamFlow".
3. In Trisha ExamFlow, go to **Email Accounts → Add Email Account**:
   - Gmail SSL preset: `smtp.gmail.com`, Port `465`, SSL enabled
   - Workspace TLS preset: `smtp.gmail.com`, Port `587`, STARTTLS (`smtpSecure: false`)
4. Click **Send Test** to verify the SMTP handshake before linking to an exam.

---

## 5. MSG91 WhatsApp Business API v5 Utility Templates

Configure in **MSG91 & WhatsApp** (`/whatsapp`):

1. Click **Sync Templates** to auto-fetch approved templates, namespaces, language codes, and variable counts.
2. **Stage 1 — Text Utility Template (Confirmation):** Select your approved `NONE`-header Utility template.
3. **Stage 2 — Media Utility Template (Hall Ticket / Report):** Select your approved `DOCUMENT` (PDF) or `IMAGE` (PNG) Utility template.
4. Optionally create and submit new Utility templates directly from the built-in template builder.

---

## 6. Automated Sheet Sync

Call `/api/cron/sync-sheets` every minute using cron-job.org, Vercel Pro Cron, GitHub Actions, or a Google Sheet `onFormSubmit` ping:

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
