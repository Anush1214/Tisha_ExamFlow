import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyReportQr } from "@/lib/crypto";

/**
 * GET /api/report-verify?exam=...&reg=...&sig=...
 * Public read-only endpoint returning an authenticated digital scorecard.
 * NEVER mutates attendance or exposes Gate PIN controls.
 */
export async function GET(request: NextRequest) {
  const examId = request.nextUrl.searchParams.get("exam")?.trim() ?? "";
  const regNo = request.nextUrl.searchParams.get("reg")?.trim() ?? "";
  const sig = request.nextUrl.searchParams.get("sig")?.trim() ?? "";

  if (!examId || !regNo || !sig) {
    return NextResponse.json(
      { valid: false, message: "Missing scorecard QR parameters (exam, reg, sig)." },
      { status: 400 }
    );
  }

  let signatureValid = false;
  try {
    signatureValid = verifyReportQr(examId, regNo, sig);
  } catch (err) {
    return NextResponse.json(
      { valid: false, message: err instanceof Error ? err.message : "QR secret not configured." },
      { status: 500 }
    );
  }

  if (!signatureValid) {
    return NextResponse.json(
      {
        valid: false,
        message: "This Scorecard QR signature is invalid or has been tampered with.",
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
          helpline: true,
        },
      },
    },
  });

  if (!registration || !registration.marksJson) {
    return NextResponse.json(
      {
        valid: false,
        message: "No published digital scorecard was found for this Hall Ticket Number.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({
    valid: true,
    exam: {
      id: registration.exam.id,
      title: registration.exam.title,
      campus: registration.exam.campus,
      examDate: registration.exam.examDate?.toISOString() ?? null,
      helpline: registration.exam.helpline,
    },
    candidate: {
      hallTicketNo: registration.hallTicketNo,
      fullName: registration.fullName,
      centre: registration.centreRaw || registration.exam.campus,
      classOrCategory: registration.classOrCategoryRaw || "—",
      schoolOrCollege: registration.schoolOrCollege || "—",
    },
    marks: registration.marksJson,
    verified: registration.marksMatchStatus === "VERIFIED",
    reportPublicUrl: registration.reportPublicUrl,
  });
}
