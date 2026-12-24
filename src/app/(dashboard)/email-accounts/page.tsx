import { prisma } from "@/lib/prisma";
import {
  EmailAccountsClient,
  type EmailAccountDTO,
} from "@/components/email/email-accounts-client";

export const metadata = { title: "Email Accounts" };

export default async function EmailAccountsPage() {
  let accounts: EmailAccountDTO[] = [];
  try {
    const rows = await prisma.emailAccount.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        label: true,
        fromName: true,
        fromEmail: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        replyTo: true,
        dailyLimit: true,
        isActive: true,
        lastVerifiedAt: true,
        _count: { select: { exams: true } },
      },
    });
    accounts = rows.map((r) => ({
      ...r,
      lastVerifiedAt: r.lastVerifiedAt ? r.lastVerifiedAt.toISOString() : null,
    }));
  } catch {
    // Graceful empty fallback if DB isn't connected yet
  }

  return <EmailAccountsClient initialAccounts={accounts} />;
}
