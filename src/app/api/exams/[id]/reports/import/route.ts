import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractSpreadsheetId, getSheetsClient } from "@/lib/google-sheets";
import { matchMarksRowsToRegistrations, parseCsvRows } from "@/lib/marks-report";

const importSchema = z.object({
  source: z.enum(["SHEET", "CSV"]),
  sheetUrl: z.string().optional(),
  sheetTabName: z.string().optional(),
  csvText: z.string().optional(),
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
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid import payload." },
        { status: 400 }
      );
    }

    const exam = await prisma.exam.findUnique({ where: { id } });
    if (!exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    let rows: string[][] = [];

    if (parsed.data.source === "CSV") {
      if (!parsed.data.csvText?.trim()) {
        return NextResponse.json({ error: "Please upload or paste CSV data." }, { status: 400 });
      }
      rows = parseCsvRows(parsed.data.csvText);
    } else {
      const sheetUrl = parsed.data.sheetUrl?.trim() || exam.marksSheetUrl || exam.googleSheetUrl || "";
      const spreadsheetId = extractSpreadsheetId(sheetUrl);
      if (!spreadsheetId) {
        return NextResponse.json(
          { error: "Provide a valid Google Sheet URL containing student marks." },
          { status: 400 }
        );
      }
      const tabName = parsed.data.sheetTabName?.trim() || exam.marksSheetTabName || "Marks";
      const sheets = getSheetsClient();
      const quotedTab = `'${tabName.replace(/'/g, "''")}'`;
      const res = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${quotedTab}!A1:AZ1000`,
      });
      rows = (res.data.values ?? []).map((r) => r.map((cell) => String(cell ?? "")));

      // Save the marks sheet settings for convenient re-sync
      await prisma.exam.update({
        where: { id },
        data: { marksSheetUrl: sheetUrl, marksSheetTabName: tabName },
      });
    }

    if (rows.length < 2) {
      return NextResponse.json(
        { error: "No data rows found. Ensure Row 1 has headers and Row 2+ has student marks." },
        { status: 400 }
      );
    }

    const registrations = await prisma.studentRegistration.findMany({
      where: { examId: id, isDuplicate: false, hallTicketNo: { not: null } },
      select: {
        id: true,
        hallTicketNo: true,
        fullName: true,
        studentPhoneE164: true,
        parentPhoneE164: true,
      },
    });

    const summary = matchMarksRowsToRegistrations({ rows, registrations });

    // Persist matched rows in DB with their exact identity verification status
    await prisma.$transaction(
      summary.matched.map((m) =>
        prisma.studentRegistration.update({
          where: { id: m.registrationId },
          data: {
            marksJson: m.marks as unknown as Prisma.InputJsonValue,
            marksMatchStatus: m.status,
            marksMatchNote: m.note,
          },
        })
      )
    );

    const verifiedCount = summary.matched.filter((m) => m.status === "VERIFIED").length;
    const mismatchCount = summary.matched.filter(
      (m) => m.status === "MISMATCH_NAME" || m.status === "MISMATCH_PHONE"
    ).length;
    const duplicateCount = summary.matched.filter((m) => m.status === "DUPLICATE_ROW").length;

    return NextResponse.json({
      ok: true,
      verifiedCount,
      mismatchCount,
      duplicateCount,
      unmatched: summary.unmatched,
      detectedSubjectColumns: summary.detectedSubjectColumns,
      totalRowsParsed: rows.length - 1,
    });
  } catch (error) {
    console.error("[reports/import POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to import marks." },
      { status: 500 }
    );
  }
}
