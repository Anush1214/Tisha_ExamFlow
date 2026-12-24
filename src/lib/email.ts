import nodemailer, { type Transporter } from "nodemailer";
import type { EmailAccount } from "@prisma/client";
import { decryptSecret } from "@/lib/crypto";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType?: string;
  }>;
}

/**
 * Replaces `{{key}}` placeholders cleanly inside email subjects/bodies.
 */
export function renderMergeTags(
  template: string,
  values: Record<string, string | null | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const raw = values[key];
    return raw !== null && raw !== undefined ? String(raw) : "";
  });
}

/**
 * Escapes HTML special characters for user-provided values inside HTML templates.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Creates a Nodemailer transporter from a stored EmailAccount row,
 * decrypting the AES-256-GCM SMTP password strictly in memory.
 */
export function createTransporterFromAccount(
  account: Pick<
    EmailAccount,
    "smtpHost" | "smtpPort" | "smtpSecure" | "smtpUser" | "smtpPasswordEncrypted"
  >
): Transporter {
  // Strip accidental spaces inside Gmail 16-char App Passwords (e.g., "abcd efgh ijkl mnop")
  const rawPassword = decryptSecret(account.smtpPasswordEncrypted);
  const password =
    account.smtpHost.toLowerCase().includes("gmail")
      ? rawPassword.replace(/\s+/g, "")
      : rawPassword;
  return nodemailer.createTransport({
    host: account.smtpHost,
    port: account.smtpPort,
    secure: account.smtpSecure,
    auth: {
      user: account.smtpUser,
      pass: password,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 25000,
  });
}

/**
 * Wraps arbitrary message HTML inside an authoritative Trisha Group of Institutions frame.
 */
export function wrapTrishaEmailHtml(params: {
  title: string;
  bodyHtml: string;
  footerAddress?: string;
  helpline?: string;
  supportEmail?: string;
}): string {
  const address = params.footerAddress || DEFAULT_INSTITUTION.address;
  const helpline = params.helpline || DEFAULT_INSTITUTION.helplinePhones;
  const supportEmail = params.supportEmail || DEFAULT_INSTITUTION.defaultSupportEmail;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B1F3A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B1F3A;padding:22px 28px;border-bottom:4px solid #D98218;">
              <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#FEF3C7;font-weight:600;">
                Trisha Group of Institutions
              </div>
              <div style="font-family:Georgia,serif;font-size:22px;color:#FFFFFF;font-weight:700;margin-top:4px;">
                ${escapeHtml(params.title)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:14px;line-height:1.65;color:#1E293B;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FFF8EB;border-top:1px solid #F5D08A;padding:16px 28px;font-size:12px;line-height:1.5;color:#475569;">
              <div style="font-weight:600;color:#0B1F3A;">Trisha Group of Institutions</div>
              <div>${escapeHtml(address)}</div>
              <div style="margin-top:4px;">Helpline: ${escapeHtml(helpline)} &middot; ${escapeHtml(supportEmail)}</div>
              <div style="margin-top:6px;font-size:11px;color:#9A5B0D;font-style:italic;">
                ${escapeHtml(DEFAULT_INSTITUTION.tagline)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Sends an email using the specified EmailAccount profile.
 */
export async function sendEmailViaAccount(
  account: Pick<
    EmailAccount,
    | "fromName"
    | "fromEmail"
    | "replyTo"
    | "smtpHost"
    | "smtpPort"
    | "smtpSecure"
    | "smtpUser"
    | "smtpPasswordEncrypted"
  >,
  mail: SendMailInput
): Promise<{ messageId: string }> {
  const transporter = createTransporterFromAccount(account);
  const info = await transporter.sendMail({
    from: `"${account.fromName.replace(/"/g, "")}" <${account.fromEmail}>`,
    to: mail.to,
    replyTo: account.replyTo || account.fromEmail,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    attachments: mail.attachments,
  });

  return { messageId: info.messageId || "sent" };
}

/**
 * Verifies SMTP handshake and sends a Trisha-branded test message.
 */
export async function verifyAndSendTestEmail(
  account: Pick<
    EmailAccount,
    | "label"
    | "fromName"
    | "fromEmail"
    | "replyTo"
    | "smtpHost"
    | "smtpPort"
    | "smtpSecure"
    | "smtpUser"
    | "smtpPasswordEncrypted"
  >,
  recipientEmail: string
): Promise<{ messageId: string }> {
  const transporter = createTransporterFromAccount(account);
  await transporter.verify();

  const html = wrapTrishaEmailHtml({
    title: "SMTP Verification Successful",
    bodyHtml: `
      <p style="margin:0 0 12px;">Hello,</p>
      <p style="margin:0 0 12px;">
        This is a live test message from <strong>Trisha ExamFlow</strong> confirming that your sender profile
        <strong>${escapeHtml(account.label)}</strong> (<code style="background:#EEF2F7;padding:2px 6px;border-radius:4px;">${escapeHtml(account.fromEmail)}</code>)
        is verified and ready to send exam confirmations and PDF Hall Tickets.
      </p>
      <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #E5E7EB;border-radius:6px;margin:16px 0;font-size:13px;">
        <tr><td style="padding:8px 12px;border-bottom:1px solid #E5E7EB;color:#64748B;">SMTP Host</td><td style="padding:8px 12px;border-bottom:1px solid #E5E7EB;font-weight:600;color:#0B1F3A;">${escapeHtml(account.smtpHost)}:${account.smtpPort}</td></tr>
        <tr><td style="padding:8px 12px;color:#64748B;">Checked At (IST)</td><td style="padding:8px 12px;font-weight:600;color:#0B1F3A;">${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date())}</td></tr>
      </table>
      <p style="margin:0;color:#64748B;font-size:12px;">You can now safely link this sender account to any examination inside Trisha ExamFlow.</p>
    `,
  });

  const info = await transporter.sendMail({
    from: `"${account.fromName.replace(/"/g, "")}" <${account.fromEmail}>`,
    to: recipientEmail,
    replyTo: account.replyTo || account.fromEmail,
    subject: `[Trisha ExamFlow] SMTP Test Verified — ${account.label}`,
    html,
    text: `SMTP verification succeeded for ${account.label} (${account.fromEmail}).`,
  });

  return { messageId: info.messageId || "verified" };
}

export const DEFAULT_CONFIRM_EMAIL_SUBJECT =
  "Registration Confirmed: {{exam_title}} — {{hall_ticket_no}}";

export const DEFAULT_CONFIRM_EMAIL_BODY = `<p style="margin:0 0 12px;">Dear <strong>{{student_name}}</strong>,</p>
<p style="margin:0 0 14px;">
  Thank you for registering for <strong>{{exam_title}}</strong> conducted by Trisha Group of Institutions.
  Your registration has been received and confirmed.
</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #F5D08A;background:#FFF8EB;border-radius:8px;margin:16px 0;font-size:13px;">
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;width:40%;">Hall Ticket / Reg No</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:700;font-family:monospace;color:#0B1F3A;">{{hall_ticket_no}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Exam Date</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{exam_date}}</td></tr>
  <tr><td style="padding:10px 14px;color:#9A5B0D;">Venue</td><td style="padding:10px 14px;font-weight:600;color:#0B1F3A;">{{venue}}</td></tr>
</table>
<p style="margin:0 0 12px;">
  Your official PDF Hall Ticket with QR verification code will be sent to you before the examination date.
</p>
<p style="margin:0;">
  Preparation / PYQ Resource: <a href="{{resource_link}}" style="color:#D98218;font-weight:600;">{{resource_link}}</a>
</p>`;
