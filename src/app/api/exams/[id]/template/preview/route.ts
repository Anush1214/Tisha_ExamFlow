import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  renderHallTicketMedia,
  type TemplateFieldConfig,
} from "@/lib/pdf-generator";

async function generatePreview(
  id: string,
  override?: {
    mode?: "PDF_OVERLAY" | "HTML";
    outputFormat?: "PDF" | "IMAGE";
    includeQrCode?: boolean;
    templateAssetUrl?: string | null;
    templateFields?: TemplateFieldConfig[] | null;
    htmlTemplate?: string | null;
  }
) {
  const [exam, sampleReg, settings] = await Promise.all([
    prisma.exam.findUnique({ where: { id } }),
    prisma.studentRegistration.findFirst({
      where: { examId: id, isDuplicate: false, hallTicketNo: { not: null } },
      orderBy: { sheetRowIndex: "asc" },
    }),
    prisma.institutionSettings.findUnique({
      where: { id: "default" },
      select: { name: true, address: true, logoUrl: true },
    }),
  ]);

  if (!exam) {
    return NextResponse.json({ error: "Exam not found." }, { status: 404 });
  }

  const extra = (sampleReg?.extraFieldsJson ?? {}) as Record<string, string>;
  const outputFormat = override?.outputFormat ?? exam.hallTicketFormat ?? "PDF";
  const includeQrCode =
    override?.includeQrCode !== undefined
      ? override.includeQrCode
      : exam.includeQrCode;

  const media = await renderHallTicketMedia({
    mode: override?.mode ?? exam.templateMode,
    outputFormat,
    includeQrCode,
    templateAssetUrl:
      override?.templateAssetUrl !== undefined
        ? override.templateAssetUrl
        : exam.templateAssetUrl,
    templateFields:
      override?.templateFields ??
      ((exam.templateFieldsJson ?? null) as TemplateFieldConfig[] | null),
    htmlTemplate:
      override?.htmlTemplate !== undefined ? override.htmlTemplate : exam.htmlTemplate,
    data: {
      examId: exam.id,
      examTitle: exam.title,
      campus: exam.campus,
      hallTicketNo: sampleReg?.hallTicketNo ?? "DISHA26-KAT-100001",
      studentName: sampleReg?.fullName ?? "Aarav Shetty (Sample Candidate)",
      email: sampleReg?.email ?? "sample.student@trishaedu.com",
      studentPhone: sampleReg?.studentPhoneE164 ?? "919738529738",
      parentPhone: sampleReg?.parentPhoneE164 ?? "919740551602",
      centre: sampleReg?.centreRaw ?? exam.campus,
      venue: sampleReg?.venueResolved ?? exam.venueDefault ?? exam.campus,
      classOrCategory: sampleReg?.classOrCategoryRaw ?? "10th Standard",
      schoolOrCollege:
        sampleReg?.schoolOrCollege ?? "SVS Vidya High School, Katapadi",
      examDate: exam.examDate ?? new Date(),
      reportingTime: exam.reportingTime ?? "09:00 AM",
      helpline: exam.helpline,
      district: extra.district ?? extra.custom_1 ?? "Udupi",
      custom_1: extra.custom_1 ?? "Session A",
      custom_2: extra.custom_2 ?? "Room 204",
      institutionName: settings?.name,
      institutionAddress: settings?.address,
      institutionLogoUrl: settings?.logoUrl,
    },
  });

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      "Content-Type": media.contentType,
      "Content-Disposition": `inline; filename="sample-${exam.slug}.${media.extension}"`,
      "Cache-Control": "no-store",
    },
  });
}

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
    const fmt = request.nextUrl.searchParams.get("format")?.toUpperCase();
    const qrParam = request.nextUrl.searchParams.get("qr");
    return await generatePreview(id, {
      outputFormat: fmt === "IMAGE" || fmt === "PNG" ? "IMAGE" : fmt === "PDF" ? "PDF" : undefined,
      includeQrCode: qrParam === "false" ? false : qrParam === "true" ? true : undefined,
    });
  } catch (error) {
    console.error("[template/preview GET]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Preview generation failed." },
      { status: 500 }
    );
  }
}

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
    const body = (await request.json().catch(() => ({}))) as {
      mode?: "PDF_OVERLAY" | "HTML";
      outputFormat?: "PDF" | "IMAGE";
      includeQrCode?: boolean;
      templateAssetUrl?: string | null;
      templateFields?: TemplateFieldConfig[] | null;
      htmlTemplate?: string | null;
    };
    return await generatePreview(id, body);
  } catch (error) {
    console.error("[template/preview POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Preview generation failed." },
      { status: 500 }
    );
  }
}
