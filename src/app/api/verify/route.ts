import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { safeEqual, verifyHallTicketQr } from "@/lib/crypto";
import { updateSheetTrackingCells } from "@/lib/google-sheets";
import { formatIST, toISTDateKey } from "@/lib/utils";

const checkInSchema = z.object({
  exam: z.string().min(1),
  reg: z.string().min(1),
  sig: z.string().min(1),
  pin: z.string().regex(/^\d{4}$/, "Enter the 4-digit Gate PIN."),
});

/**
 * GET /api/verify?exam=...&reg=...&sig=...
 * STRICTLY READ-ONLY — Anti-self-check-in protection.
 */
export async function GET(request: NextRequest) {
  const examId = request.nextUrl.searchParams.get("exam")?.trim() ?? "";
  const regNo = request.nextUrl.searchParams.get("reg")?.trim() ?? "";
  const sig = request.nextUrl.searchParams.get("sig")?.trim() ?? "";

  if (!examId || !regNo || !sig) {
    return NextResponse.json(
      { valid: false, reason: "Missing QR parameters (exam, reg, sig)." },
      { status: 400 }
    );
  }

  let signatureValid = false;
  try {
    signatureValid = verifyHallTicketQr(examId, regNo, sig);
  } catch (err) {
    return NextResponse.json(
      {
        valid: false,
        reason: err instanceof Error ? err.message : "QR secret not configured.",
      },
      { status: 500 }
    );
  }

  if (!signatureValid) {
    return NextResponse.json(
      {
        valid: false,
        reason: "TAMPERED_OR_INVALID_SIGNATURE",
        message: "This Hall Ticket QR signature is invalid or has been altered.",
      },
      { status: 403 }
    );
  }

  const registration = await prisma.studentRegistration.findFirst({
    where: { examId, hallTicketNo: regNo, isDuplicate: false },
    include: {
      exam: {
        select: {
          id: true,
          title: true,
          campus: true,
          examDate: true,
          reportingTime: true,
          enforceExamDayOnly: true,
        },
      },
    },
  });

  if (!registration) {
    return NextResponse.json(
      {
        valid: false,
        reason: "NOT_FOUND",
        message: "No matching Hall Ticket registration was found.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({
    valid: true,
    candidate: {
      hallTicketNo: registration.hallTicketNo,
      fullName: registration.fullName,
      centre: registration.centreRaw || registration.exam.campus,
      venue: registration.venueResolved || registration.exam.campus,
      classOrCategory: registration.classOrCategoryRaw || "—",
      schoolOrCollege: registration.schoolOrCollege || "—",
      gateAttendance: registration.gateAttendance,
      checkedInAt: registration.checkedInAt?.toISOString() ?? null,
    },
    exam: {
      id: registration.exam.id,
      title: registration.exam.title,
      campus: registration.exam.campus,
      examDate: registration.exam.examDate?.toISOString() ?? null,
      reportingTime: registration.exam.reportingTime,
      enforceExamDayOnly: registration.exam.enforceExamDayOnly,
    },
  });
}

/**
 * POST /api/verify — Volunteer Gate Check-In (PIN + optional exam-day IST enforcement).
 */
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid check-in request." },
        { status: 400 }
      );
    }

    const { exam: examId, reg: regNo, sig, pin } = parsed.data;

    if (!verifyHallTicketQr(examId, regNo, sig)) {
      return NextResponse.json(
        { error: "Invalid or tampered QR signature. Check-in rejected." },
        { status: 403 }
      );
    }

    const registration = await prisma.studentRegistration.findFirst({
      where: { examId, hallTicketNo: regNo, isDuplicate: false },
      include: { exam: true },
    });

    if (!registration) {
      return NextResponse.json({ error: "Hall Ticket not found." }, { status: 404 });
    }

    if (registration.gateAttendance === "PRESENT") {
      return NextResponse.json({
        ok: true,
        alreadyCheckedIn: true,
        checkedInAt: registration.checkedInAt?.toISOString() ?? null,
      });
    }

    // 1. Enforce exam-day check-in in IST (Asia/Kolkata) when enabled
    if (registration.exam.enforceExamDayOnly && registration.exam.examDate) {
      const todayIST = toISTDateKey(new Date());
      const examDayIST = toISTDateKey(registration.exam.examDate);
      if (todayIST !== examDayIST) {
        return NextResponse.json(
          {
            error: `Check-in restricted to exam day (${formatIST(registration.exam.examDate)} IST).`,
          },
          { status: 403 }
        );
      }
    }

    // 2. Constant-time 4-digit Gate PIN validation
    if (!safeEqual(pin, registration.exam.gatePin)) {
      return NextResponse.json(
        { error: "Incorrect Gate Volunteer PIN." },
        { status: 403 }
      );
    }

    const now = new Date();
    await prisma.studentRegistration.update({
      where: { id: registration.id },
      data: {
        gateAttendance: "PRESENT",
        checkedInAt: now,
        checkedInByPin: pin,
      },
    });

    const formattedCheckIn = formatIST(now, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    // Write back to Google Sheet
    if (registration.exam.spreadsheetId) {
      try {
        await updateSheetTrackingCells(
          registration.exam.spreadsheetId,
          registration.exam.sheetTabName || "Form Responses 1",
          [
            {
              sheetRowIndex: registration.sheetRowIndex,
              values: {
                "Gate Attendance": "PRESENT",
                "Check-in Time": formattedCheckIn,
              },
            },
          ]
        );
      } catch (sheetErr) {
        console.warn("[api/verify] Sheet write-back warning:", sheetErr);
      }
    }

    return NextResponse.json({
      ok: true,
      alreadyCheckedIn: false,
      checkedInAt: now.toISOString(),
      checkedInAtIST: formattedCheckIn,
    });
  } catch (error) {
    console.error("[api/verify POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Check-in failed." },
      { status: 500 }
    );
  }
}
