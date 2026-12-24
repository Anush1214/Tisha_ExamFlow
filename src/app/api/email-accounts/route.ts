import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { getServerSession } from "@/lib/auth";

const createEmailAccountSchema = z.object({
  label: z.string().trim().min(2, "Account label is required.").max(100),
  fromName: z.string().trim().min(2, "From Name is required.").max(120),
  fromEmail: z.string().trim().toLowerCase().email("Valid From Email is required."),
  smtpHost: z.string().trim().min(3, "SMTP host is required."),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(465),
  smtpSecure: z.boolean().default(true),
  smtpUser: z.string().trim().min(1, "SMTP username is required."),
  smtpPassword: z.string().min(1, "SMTP password / App Password is required."),
  replyTo: z.string().trim().email().or(z.literal("")).optional(),
  dailyLimit: z.coerce.number().int().min(1).max(100000).default(500),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const accounts = await prisma.emailAccount.findMany({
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
        createdAt: true,
        _count: { select: { exams: true } },
      },
    });

    return NextResponse.json({ accounts });
  } catch (error) {
    console.error("[api/email-accounts GET]", error);
    return NextResponse.json(
      { error: "Unable to fetch email accounts. Verify DATABASE_URL." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = createEmailAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email account payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const encrypted = encryptSecret(input.smtpPassword);

    const created = await prisma.emailAccount.create({
      data: {
        label: input.label,
        fromName: input.fromName,
        fromEmail: input.fromEmail,
        smtpHost: input.smtpHost,
        smtpPort: input.smtpPort,
        smtpSecure: input.smtpSecure,
        smtpUser: input.smtpUser,
        smtpPasswordEncrypted: encrypted,
        replyTo: input.replyTo || null,
        dailyLimit: input.dailyLimit,
        isActive: input.isActive,
      },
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
        createdAt: true,
      },
    });

    return NextResponse.json({ account: created }, { status: 201 });
  } catch (error) {
    console.error("[api/email-accounts POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create email account." },
      { status: 500 }
    );
  }
}
