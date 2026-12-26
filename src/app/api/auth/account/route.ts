import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getServerSession,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { safeEqual } from "@/lib/crypto";
import { sendEmailViaAccount, wrapTrishaEmailHtml } from "@/lib/email";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

function getOtpSecret(): string {
  return (
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.QR_HMAC_SECRET?.trim() ||
    "trisha-otp-fallback-secret"
  );
}

function signOtpToken(userId: string, otp: string, expiresAt: number): string {
  const hmac = crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${userId}:${otp}:${expiresAt}`, "utf8")
    .digest("base64url");
  return `${expiresAt}.${hmac}`;
}

function verifyOtpToken(userId: string, otp: string, token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expiresAt = Number(parts[0]);
  const providedSig = parts[1] ?? "";
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;
  const expectedSig = crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${userId}:${otp.trim()}:${expiresAt}`, "utf8")
    .digest("base64url");
  return safeEqual(expectedSig, providedSig);
}

const sendOtpSchema = z.object({
  action: z.literal("SEND_OTP"),
});

const updateSchema = z.object({
  action: z.literal("UPDATE"),
  verifyMethod: z.enum(["PASSWORD", "OTP"]),
  currentPassword: z.string().optional(),
  otp: z.string().optional(),
  otpToken: z.string().optional(),
  newName: z.string().trim().min(2).max(80).optional(),
  newEmail: z.string().trim().email("Enter a valid email address.").optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128)
    .optional(),
});

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const action = (body as { action?: string }).action;

    if (action === "SEND_OTP") {
      const parsed = sendOtpSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid OTP request." }, { status: 400 });
      }

      const sender = await prisma.emailAccount.findFirst({
        where: { isActive: true },
        orderBy: [{ lastVerifiedAt: "desc" }, { createdAt: "desc" }],
      });

      if (!sender) {
        return NextResponse.json(
          {
            error:
              "No active Email Account configured yet. Add one under Email Accounts or use 'Current Password' verification instead.",
          },
          { status: 400 }
        );
      }

      const user = await prisma.adminUser.findUnique({
        where: { id: session.sub },
        select: { id: true, email: true, name: true },
      });
      if (!user) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      const otp = String(crypto.randomInt(100000, 999999));
      const expiresAt = Date.now() + OTP_TTL_MS;
      const otpToken = signOtpToken(user.id, otp, expiresAt);

      await sendEmailViaAccount(sender, {
        to: user.email,
        subject: `Your Trisha ExamFlow Security OTP: ${otp}`,
        html: wrapTrishaEmailHtml({
          title: "Account Security Verification Code",
          bodyHtml: `
            <p style="margin:0 0 12px;">Hello <strong>${user.name}</strong>,</p>
            <p style="margin:0 0 16px;">Use the 6-digit one-time verification code below to update your Trisha ExamFlow sign-in email or password:</p>
            <div style="margin:0 0 16px;padding:16px;background:#FFF8EB;border:1px solid #F5D08A;border-radius:8px;text-align:center;">
              <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#0B1F3A;">${otp}</span>
            </div>
            <p style="margin:0;font-size:12px;color:#64748B;">This code expires in <strong>10 minutes</strong>. If you did not request this change, ignore this email.</p>
          `,
        }),
      });

      return NextResponse.json({
        ok: true,
        otpToken,
        sentTo: user.email,
      });
    }

    if (action === "UPDATE") {
      const parsed = updateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid input." },
          { status: 400 }
        );
      }

      const d = parsed.data;
      const user = await prisma.adminUser.findUnique({ where: { id: session.sub } });
      if (!user) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      if (d.verifyMethod === "PASSWORD") {
        if (!d.currentPassword) {
          return NextResponse.json(
            { error: "Enter your current password to verify this change." },
            { status: 400 }
          );
        }
        const ok = await verifyPassword(d.currentPassword, user.passwordHash);
        if (!ok) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 403 }
          );
        }
      } else {
        if (!d.otp || !d.otpToken) {
          return NextResponse.json(
            { error: "Request and enter the 6-digit email OTP first." },
            { status: 400 }
          );
        }
        const ok = verifyOtpToken(user.id, d.otp, d.otpToken);
        if (!ok) {
          return NextResponse.json(
            { error: "Invalid or expired 6-digit OTP. Please request a new code." },
            { status: 403 }
          );
        }
      }

      const updates: { name?: string; email?: string; passwordHash?: string } = {};
      if (d.newName && d.newName !== user.name) updates.name = d.newName;
      if (d.newEmail && d.newEmail.toLowerCase() !== user.email.toLowerCase()) {
        const existing = await prisma.adminUser.findUnique({
          where: { email: d.newEmail.toLowerCase() },
          select: { id: true },
        });
        if (existing && existing.id !== user.id) {
          return NextResponse.json(
            { error: "Another account already uses that email address." },
            { status: 409 }
          );
        }
        updates.email = d.newEmail.toLowerCase();
      }
      if (d.newPassword) {
        updates.passwordHash = await hashPassword(d.newPassword);
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "Enter a new display name, email, or password to update." },
          { status: 400 }
        );
      }

      const updated = await prisma.adminUser.update({
        where: { id: user.id },
        data: updates,
        select: { id: true, email: true, name: true, role: true },
      });

      // Refresh HTTP-only session cookie so the user stays signed in with updated details
      await setSessionCookie(updated);

      return NextResponse.json({
        ok: true,
        user: updated,
        message: "Account credentials updated successfully.",
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("[api/auth/account POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update account." },
      { status: 500 }
    );
  }
}
