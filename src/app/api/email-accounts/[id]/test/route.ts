import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyAndSendTestEmail } from "@/lib/email";
import { getServerSession } from "@/lib/auth";

const testSchema = z.object({
  to: z.string().trim().email("Enter a valid recipient email for the test."),
});

export async function POST(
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
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Valid recipient email required." },
        { status: 400 }
      );
    }

    const account = await prisma.emailAccount.findUnique({ where: { id } });
    if (!account) {
      return NextResponse.json({ error: "Email account not found." }, { status: 404 });
    }

    const result = await verifyAndSendTestEmail(account, parsed.data.to);

    await prisma.emailAccount.update({
      where: { id },
      data: { lastVerifiedAt: new Date() },
    });

    return NextResponse.json({
      ok: true,
      messageId: result.messageId,
      verifiedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[api/email-accounts/[id]/test]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `SMTP verification failed: ${error.message}`
            : "SMTP handshake failed.",
      },
      { status: 400 }
    );
  }
}
