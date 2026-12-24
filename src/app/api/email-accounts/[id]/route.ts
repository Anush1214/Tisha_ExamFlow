import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { getServerSession } from "@/lib/auth";

const updateSchema = z.object({
  label: z.string().trim().min(2).max(100).optional(),
  fromName: z.string().trim().min(2).max(120).optional(),
  fromEmail: z.string().trim().toLowerCase().email().optional(),
  smtpHost: z.string().trim().min(3).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().trim().min(1).optional(),
  smtpPassword: z.string().optional(), // blank = keep existing
  replyTo: z.string().trim().email().or(z.literal("")).nullable().optional(),
  dailyLimit: z.coerce.number().int().min(1).max(100000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const data: Record<string, unknown> = {};

    if (input.label !== undefined) data.label = input.label;
    if (input.fromName !== undefined) data.fromName = input.fromName;
    if (input.fromEmail !== undefined) data.fromEmail = input.fromEmail;
    if (input.smtpHost !== undefined) data.smtpHost = input.smtpHost;
    if (input.smtpPort !== undefined) data.smtpPort = input.smtpPort;
    if (input.smtpSecure !== undefined) data.smtpSecure = input.smtpSecure;
    if (input.smtpUser !== undefined) data.smtpUser = input.smtpUser;
    if (input.replyTo !== undefined) data.replyTo = input.replyTo || null;
    if (input.dailyLimit !== undefined) data.dailyLimit = input.dailyLimit;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    if (input.smtpPassword && input.smtpPassword.trim().length > 0) {
      data.smtpPasswordEncrypted = encryptSecret(input.smtpPassword.trim());
    }

    const updated = await prisma.emailAccount.update({
      where: { id },
      data,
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
      },
    });

    return NextResponse.json({ account: updated });
  } catch (error) {
    console.error("[api/email-accounts/[id] PATCH]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update account." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await prisma.emailAccount.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/email-accounts/[id] DELETE]", error);
    return NextResponse.json(
      { error: "Unable to delete email account." },
      { status: 500 }
    );
  }
}
