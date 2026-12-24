import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderMarksReportMedia, type StudentMarksData } from "@/lib/marks-report";
import type { TemplateFieldConfig } from "@/lib/template-defaults";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const regId = request.nextUrl.searchParams.get("regId")?.trim();
    const fmtParam = request.nextUrl.searchParams.get("format")?.toUpperCase();

    const [exam, settings] = await Promise.all([
      prisma.exam.findUnique({ where: { id } }),
      prisma.institutionSettings.findUnique({
        where: { id: "default" },
        select: { name: true, address: true },
      }),
    ]);

    if (!exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    const reg = regId
      ? await prisma.studentRegistration.findFirst({ where: { id: regId, examId: id } })
      : await prisma.studentRegistration.findFirst({
          where: { examId: id, isDuplicate: false, hallTicketNo: { not: null } },
          orderBy: { sheetRowIndex: "asc" },
        });

    const marks: StudentMarksData = (reg?.marksJson as unknown as StudentMarksData | null) ?? {
      subjects: [
        { name: "Mathematics", scored: "92", max: "100" },
        { name: "Physics", scored: "88", max: "100" },
        { name: "Chemistry", scored: "90", max: "100" },
        { name: "English", scored: "86", max: "100" },
      ],
      total: "356",
      maxTotal: "400",
      percentage: "89.0%",
      grade: "A+",
      rank: "4",
      resultStatus: "PASS",
      remarks: "Sample preview scorecard",
      sourceRow: 0,
    };

    const outputFormat: "PDF" | "IMAGE" =
      fmtParam === "IMAGE" ? "IMAGE" : fmtParam === "PDF" ? "PDF" : exam.reportFormat;

    const media = await renderMarksReportMedia({
      outputFormat,
      includeQrCode: exam.reportIncludeQrCode,
      templateAssetUrl: exam.reportTemplateAssetUrl,
      fields: (exam.reportTemplateFieldsJson ?? null) as TemplateFieldConfig[] | null,
      data: {
        examId: exam.id,
        examTitle: exam.title,
        campus: exam.campus,
        examDate: exam.examDate,
        hallTicketNo: reg?.hallTicketNo ?? "DISHA26-KAT-100001",
        studentName: reg?.fullName ?? "Aarav Shetty (Sample)",
        classOrCategory: reg?.classOrCategoryRaw ?? "10th Standard",
        schoolOrCollege: reg?.schoolOrCollege ?? "SVS Vidya High School",
        centre: reg?.centreRaw ?? exam.campus,
        helpline: exam.helpline,
        institutionName: settings?.name,
        institutionAddress: settings?.address,
        marks,
      },
    });

    const safeName = (reg?.hallTicketNo ?? "sample-report").replace(/[^a-zA-Z0-9-_]/g, "_");
    return new NextResponse(new Uint8Array(media.buffer), {
      status: 200,
      headers: {
        "Content-Type": media.contentType,
        "Content-Disposition": `inline; filename="${safeName}-marks-report.${media.extension}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[reports/preview GET]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not render report preview." },
      { status: 500 }
    );
  }
}
