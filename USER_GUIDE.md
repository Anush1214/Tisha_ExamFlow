# Trisha ExamFlow — Complete User & Operations Guide

> **Trisha Group of Institutions — Examination Automation Portal**  
> Live Portal: `https://trisha-examflow.vercel.app`  
> *"Thirst For Knowledge • 25+ Years of Excellence in Education"*

---

## 1. How Trisha ExamFlow Works (Overview)

**Trisha ExamFlow** automates the entire examination lifecycle for any exam conducted by Trisha Group of Institutions — Scholarship Tests (such as DISHA), Entrance Tests, CA/CS Mock Exams, PUC/Degree Internal Assessments, and B2B Partner Exams.

### The End-to-End Architecture

```mermaid
flowchart LR
    A["1. Student fills\nGoogle Form"] --> B["2. Google Sheet\n(Form Responses 1)"]
    B --> C["3. ExamFlow Sync Engine\n(Google Sheets API v4)"]
    C --> D["4. Deduplicate & Assign\nAtomic Hall Ticket No"]
    D --> E["5. Stage 1 Confirmation\nEmail + MSG91 WhatsApp"]
    E --> F["6. Hall Ticket Studio\nPDF/PNG + Clickable QR"]
    F --> G["7. Supabase Storage\n(Verified application/pdf)"]
    G --> H["8. Stage 2 Dispatch\nEmail + MSG91 WhatsApp"]
    H --> I["9. Exam-Day Gate\nQR Scan + 4-Digit PIN"]
```

### Key Architectural Highlights
- **Zero Per-Exam Apps Script:** You never need to write or paste Google Apps Script into new exam sheets. One single Google Cloud Service Account (`examflow-bot@trisha-examflow.iam.gserviceaccount.com`) connects securely to every exam's Google Sheet via **Google Sheets API v4**.
- **Per-Exam Sending Email Accounts:** Each exam can send emails from a different department Gmail or Google Workspace account (SMTP credentials are encrypted at rest with **AES-256-GCM**).
- **Dynamic Column Auto-Mapping:** Different Google Forms can have different question titles and column orders. ExamFlow reads Row 1 dynamically and maps columns automatically.
- **Composite Deduplication (Sibling-Safe):** Repeat submissions are detected using `lowercase(full_name)|last10DigitsOfPhone`. Duplicates are marked `REPEAT (Row X)` without issuing a second Hall Ticket or re-sending messages. Siblings sharing a parent's phone number have different names and are processed normally.
- **Android WhatsApp `.bin` Protection:** Hall Ticket PDFs/PNGs are uploaded to Supabase Storage with explicit `Content-Type: application/pdf` (or `image/png`) and verified with `HTTP 200` before calling MSG91 — preventing Android WhatsApp from renaming attachments to `.bin`.
- **Tamper-Proof & Anti-Self-Check-In Gate QR:** Every QR code carries a 12-character **HMAC-SHA256** signature pointing to `https://trisha-examflow.vercel.app/verify?...`. Opening the link only shows a read-only verification card — attendance is **never** marked until a gate volunteer enters the exam's **4-digit Gate PIN** on exam day.
- **Live Google Sheet Write-Back:** Every status is written back to the Google Sheet in real time inside auto-created tracking columns:
  - `Hall Ticket No`
  - `Ack Email Status`
  - `Ack WA Status`
  - `Hall Ticket URL`
  - `HT Email Status`
  - `HT Student WA Status`
  - `HT Parent WA Status`
  - `Gate Attendance`
  - `Check-in Time`

---

## 2. One-Time Setup (Done Once by Admin)

Before running exams, complete these three one-time configurations in the dashboard sidebar.

### A. Institution Settings (`/settings`)
1. Open **Institution Settings**.
2. Upload the official **Trisha Group of Institutions logo** (if updating).
3. Verify the default footer details:
   - Address: *Trisha Vidya College of Commerce & Management, SVS Campus, Mattu Road, Katapadi, Udupi - 574 105*
   - Helpline: *+91 97385 29738 | +91 97405 51602 | udupi98@siddhanthfoundation.com*
4. Review or customize the **Campus Presets** (`KAT`/`UDU`, `MNG`, `MNG-PU`, `UDU-TC`, `BLR`).
5. Click **Save Settings**.

### B. Add Sending Email Account(s) (`/email-accounts`)
Repeat this for each Gmail or Google Workspace account you want to send exam emails from (e.g., `disha26@siddhanthfoundation.com`, `admissions@trishaedu.com`).

1. Sign in to that Google account in your browser.
2. Enable **2-Step Verification** in Google Account Security.
3. Open **Google App Passwords** (`https://myaccount.google.com/apppasswords`), name it `Trisha ExamFlow`, and generate a **16-character App Password**.
4. In ExamFlow, open **Email Accounts → Add Email Account**:
   - **Label:** Friendly name (e.g., `DISHA 26`)
   - **From Name:** e.g., `Trisha Examinations`
   - **From Email / SMTP User:** Full email address (e.g., `disha26@siddhanthfoundation.com`)
   - **SMTP Host:** `smtp.gmail.com`
   - **SMTP Port:** `465` (SSL/TLS)
   - **App Password:** Paste the 16-character password *(spaces are stripped automatically; stored encrypted with AES-256-GCM)*
5. Click **Save**, then click **Send Test Email** to verify the SMTP handshake before assigning the account to an exam.

### C. Configure MSG91 & WhatsApp (`/whatsapp`)
1. Open **MSG91 & WhatsApp**.
2. Under **MSG91 WhatsApp Business API v5 Vault**:
   - Paste your **MSG91 Auth Key** *(stored encrypted; never shown back to the browser)*.
   - Enter your **Integrated WhatsApp Number** with country code (e.g., `916364872303`).
3. Click **Sync Templates** — ExamFlow automatically fetches all your approved WhatsApp templates along with their exact **Namespace**, **Language Code**, **Header Format** (`NONE`, `DOCUMENT`, `IMAGE`), and **Variable Count**.
4. Select your defaults:
   - **Stage 1 (Registration Confirmation):** Choose a `TEXT` / `NONE`-header Utility template.
   - **Stage 2 (Hall Ticket Delivery):** Choose a `DOCUMENT` (for PDF) or `IMAGE` (for PNG) Utility template.
5. Click **Save MSG91 Configuration**.

> **Need a new WhatsApp template?**  
> Use the built-in **Create New Template** builder right on `/whatsapp` to submit new Utility templates directly to MSG91/Meta for approval. Click **Sync Templates** to monitor its badge flip from `PENDING` → `APPROVED`.

---

## 3. Step-by-Step Guide for Every New Exam

Follow these 9 steps from start to finish whenever launching a new exam.

---

### Step 1: Create the Google Form
1. Go to [Google Forms](https://forms.google.com) and create a new form for the exam.
2. Add the required student questions. Recommended fields:
   - **Student Name** *(Short answer, Required)*
   - **Email** *(Short answer, Required)*
   - **Student Mobile** *(Short answer, Required — 10-digit Indian mobile)*
   - **Parent Mobile** *(Short answer — optional; if identical to Student Mobile, ExamFlow skips sending a duplicate WhatsApp)*
   - **Exam Centre** *(Dropdown or Multiple choice, e.g., `Katapadi / Udupi`, `Mangalore`)*
   - **Class** *(Dropdown, e.g., `10th Standard`, `I PUC`, `II PUC`)*
   - **School / College Name** *(Short answer)*
   - **District / Custom Field** *(Short answer — optional)*
3. Click **Publish** and copy the public **Form URL** (for reference).

---

### Step 2: Link the Form to a Google Sheet & Share with the Bot
1. In your Google Form, open the **Responses** tab.
2. Click **Link to Sheets → Create a new spreadsheet** (this creates a tab named `Form Responses 1`).
3. Open the newly created Google Sheet and click **Share** (top-right).
4. Add the ExamFlow Service Account email as **Editor**:
   ```text
   examflow-bot@trisha-examflow.iam.gserviceaccount.com
   ```
5. **Uncheck** *"Notify people"* and click **Share**.
6. Copy the full **Google Sheet URL** from the browser address bar.

> **Important:** You only ever need to share the Sheet with this one email address. No Apps Script or triggers are required in the sheet.

---

### Step 3: Create the Exam in ExamFlow (`/exams/new`)
Sign in at `https://trisha-examflow.vercel.app`, click **Create Exam** (`/exams/new`), and follow the 4-step wizard:

1. **Wizard Step 1 — Exam Details & Google Links**
   - Enter **Exam Title**, **Campus**, **Exam Date**, **Reporting Time**, **Default Venue**, **Resource / PYQ Link**, **Helpline**, and a **4-digit Gate PIN** (used by exam-day volunteers).
   - Paste the **Google Form URL** and **Google Sheet URL**.
   - Click **Test Sheet Access** and confirm it connects to `Form Responses 1` cleanly.
   - Click **Next**.

2. **Wizard Step 2 — Dynamic Header Auto-Mapper**
   - Click **Fetch Sheet Headers**.
   - ExamFlow automatically matches Row 1 headers (`Student Name`, `Email`, `Student Mobile`, `Parent Mobile`, `Exam Centre`, `Class`, `School`, `District`, etc.).
   - Adjust any dropdown manually if a column has a custom name, and optionally map `custom_1` / `custom_2` fields to print on the Hall Ticket.
   - Click **Next**.

3. **Wizard Step 3 — Hall Ticket Number Format & Template Upload**
   - Configure the **Hall Ticket Number Pattern** using tokens:
     - `{PREFIX}` (e.g., `DISHA26`)
     - `{YEAR}` (e.g., `2026`)
     - `{CENTRE_CODE}` (e.g., `KAT`, `MNG`)
     - `{CLASS_CODE}` (e.g., `10`, `11`, `12`)
     - `{SEQ:3}`, `{SEQ:4}`, `{SEQ:5}` (atomic zero-padded sequence counter)
     - *Example output:* `DISHA26-KAT-100001`
   - Edit the **Value-to-Code Lookup Table** to map form choices to short codes and full venue addresses.
   - Choose **Output Format:** `PDF Document` *(recommended)* or `Image (PNG)`.
   - Toggle **Include QR Code** (`ON` or `OFF`).
   - *(Optional)* Upload your college's blank **A4 PDF or PNG Hall Ticket template** right here — ExamFlow will auto-detect blank label slots for fields like Candidate Name, Hall Ticket No, School, Class, and Exam Centre.
   - Click **Next**.

4. **Wizard Step 4 — Sender Email & Instant Confirmation**
   - Select which verified **Email Account** should send emails for this exam.
   - Turn **Auto-Send Confirmation** `ON` and toggle Email / Student WhatsApp / Parent WhatsApp as needed.
   - Inspect the live preview of your uploaded Hall Ticket template.
   - Click **Create Exam & Open Workspace**.

---

### Step 4: Fine-Tune the Hall Ticket Template (`/exams/[id]/template`)
If you uploaded a custom PDF/PNG template (or want to adjust placement):
1. Open the exam workspace and click **Template Studio**.
2. Drag and drop fields (`{{hall_ticket_no}}`, `{{student_name}}`, `{{centre}}`, `{{venue}}`, `{{class}}`, `{{school}}`, `{{parent_phone}}`, `{{district}}`, `{{qr_code}}`, etc.) directly onto the exact PDF preview canvas.
3. Long names and school titles **auto-fit** smoothly without overflowing.
4. Click **Preview Inline** or **Open Sample PDF/PNG** to inspect alignment and test scanning the QR code with your phone camera (tapping the QR inside a PDF viewer also opens the live verification URL).
5. Click **Save Template**.

---

### Step 5: Customize Confirmation & Hall Ticket Messages (`/exams/[id]/messages`)
1. From the exam workspace, click **Messages & Previews**.
2. Switch between **Stage 1: Confirmation** and **Stage 2: Hall Ticket**.
3. **Email Composer (No Coding Required):**
   - Edit the Subject and message body in plain English using clickable insert pills (e.g., `+ Student Name`, `+ Hall Ticket No`, `+ Venue`, `+ Exam Date`, `+ Resource Link`).
   - Toggle the optional **gold Exam Details Box** for a clean formatted summary card inside the email.
   - Use **Advanced HTML** only if you want custom HTML styling.
4. **WhatsApp (MSG91):**
   - Override the global MSG91 template per exam if needed, picking directly from your synced approved templates (namespaces auto-fill).
5. Click **Save Templates**.

---

### Step 6: Sync Registrations & Verify Stage 1 Confirmation
1. Share your Google Form link with students.
2. Open the Exam Workspace (`/exams/[id]`).
3. Click **Sync Sheet Now** (this also runs automatically via the `/api/cron/sync-sheets` endpoint when scheduled externally, e.g., every 60 seconds via cron-job.org).
4. A green banner appears directly beneath the toolbar showing exact counts, e.g.:
   `Synced: 12 new, 1 duplicate, 24 confirmations sent.`
5. Check the **Synced Registrations** table and your **Google Sheet**:
   - Every valid student receives a unique `Hall Ticket No`.
   - Stage 1 Confirmation Email & MSG91 WhatsApp are sent immediately (`Ack Email Status: SENT`, `Ack WA Status: SUBMITTED`).
   - Any repeat submission is safely flagged as `REPEAT (Row X)`.

---

### Step 7: Dry Run & Send Hall Tickets (`/exams/[id]/dispatch`)
When registrations close and you are ready to release Hall Tickets:
1. Click **Send Hall Tickets** in the exam workspace.
2. Filter or search the candidate list (`All`, `Pending`, `Duplicates`, `Sent`, `Failed`).
3. Toggle delivery channels:
   - `[x] Student Email (PDF/PNG attached)`
   - `[x] Student WhatsApp (MSG91 Document/Image)`
   - `[x] Parent WhatsApp (MSG91 Document/Image — automatically skipped when identical to Student Mobile)`
4. **Recommended:** Click **Dry Run (1 Test Student)** first to verify Email attachment delivery, Android WhatsApp rendering, and QR code scanning on one row.
5. Select your target (`All Pending Eligible Students`, `Selected Rows Only`, or `Retry Failed Only`) and click **Send Hall Tickets**.
6. Review exact recipient counts in the confirmation modal and confirm.
7. Monitor the live progress bar (batches run cleanly with Pause/Resume support, idempotency protection so already-sent emails are never duplicated, and a **Retry Failed Only** button if any individual delivery fails).

---

### Step 8: Exam-Day Gate QR Verification (`/scanner` & `/verify`)
On exam day, gate volunteers can check students in using any smartphone:
1. **Option A — Standard Phone Camera:** Scan the QR code on the student's printed or digital Hall Ticket. It opens `https://trisha-examflow.vercel.app/verify?exam=...&reg=...&sig=...`.
   - **Blue card (`VALID HALL TICKET`):** Verified authentic HMAC signature; student not yet checked in.
   - **Amber card (`ALREADY CHECKED IN`):** Shows the exact IST timestamp of the previous check-in.
   - **Red alert (`INVALID OR TAMPERED`):** Rejects altered or forged QR links.
2. **Option B — Built-in Gate Scanner:** Open `https://trisha-examflow.vercel.app/scanner` on a logged-in device to scan tickets back-to-back in the browser.
3. Below the verification card, the volunteer enters the exam's **4-digit Gate PIN** (saved in the volunteer's browser `localStorage` for fast consecutive scans).
4. Once validated (and matching the exam date in IST when *Enforce Exam Day Only* is enabled):
   - The card turns **green** (`CHECKED IN SUCCESSFULLY`).
   - `Gate Attendance = PRESENT` and `Check-in Time (IST)` are written to both **PostgreSQL** and the **Google Sheet** immediately.

---

### Step 9: Post-Exam Management (Deactivate / Delete)
- From the exam workspace top-right corner:
  - **Deactivate / Activate:** Temporarily archive a completed exam without deleting any candidate records.
  - **Delete:** Permanently remove a test or obsolete exam (requires typing/confirming in the modal and redirects cleanly back to `/exams`).
- You can also export or keep the Google Sheet as your permanent institutional record.

---

## 4. Quick Troubleshooting Reference

| Issue | Likely Cause | Fix |
| --- | --- | --- |
| **Test Sheet Access fails** | Sheet not shared with bot | Share the Google Sheet as **Editor** with `examflow-bot@trisha-examflow.iam.gserviceaccount.com` |
| **Gmail SMTP `535 BadCredentials`** | Regular password used or typo in username | Generate a **16-character App Password** (with 2-Step Verification ON) and verify `SMTP User` matches the full email |
| **WhatsApp message not delivered** | Template pending or wrong language/vars | Check `/whatsapp` → **Sync Templates** and verify the template badge is **`APPROVED`** |
| **QR code won't check in** | Wrong Gate PIN or not exam day (IST) | Confirm the 4-digit Gate PIN shown on the Exam Workspace card and verify the exam date |
| **Public `/verify` asks for Vercel login** | Vercel Deployment Protection enabled | Turn off **Vercel Authentication** in Vercel Project Settings → Deployment Protection |
| **Automated 60-second sync not running** | Vercel Hobby plan cron runs once daily | Add a free external cron (e.g., cron-job.org) calling `POST https://trisha-examflow.vercel.app/api/cron/sync-sheets` every minute with header `Authorization: Bearer <CRON_SECRET>` |

---

## 5. Production Security Checklist (Before Go-Live)
- [ ] Replace the default admin login password (`admin@trishaedu.com`) with a strong unique password.
- [ ] Rotate any credentials shared during setup/testing (Supabase DB password, Google Service Account JSON key).
- [ ] Ensure **Vercel Authentication** is disabled under Deployment Protection so public `/verify` QR scans work for students and gate volunteers without a Vercel account.
- [ ] Keep `.env` private — never commit it to Git.

---

*Trisha Vidya College of Commerce & Management, SVS Campus, Mattu Road, Katapadi, Udupi - 574 105*  
*Helpline: +91 97385 29738 | +91 97405 51602 | udupi98@siddhanthfoundation.com*
