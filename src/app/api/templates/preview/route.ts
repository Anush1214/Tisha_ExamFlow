import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import {
  renderHallTicketMedia,
  type TemplateFieldConfig,
} from "@/lib/pdf-generator";

interface StatelessPreviewBody {
  mode?: "PDF_OVERLAY" | "HTML";
  outputFormat?: "PDF" | "IMAGE";
  includeQrCode?: boolean;
  templateAssetUrl?: string | null;
  templateFields?: TemplateFieldConfig[] | null;
  htmlTemplate?: string | null;
  sampleData?: {
    examTitle?: string;
    campus?: string;
    hallTicketNo?: string;
    studentName?: string;
    classOrCategory?: string;
    schoolOrCollege?: string;
    parentPhone?: string;
    studentPhone?: string;
    email?: string;
    district?: string;
    centre?: string;
    venue?: string;
    examDate?: string | null;
    reportingTime?: string;
    helpline?: string;
  };
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as StatelessPreviewBody;
    const isPdfAsset =
      Boolean(body.templateAssetUrl) &&
      (body.templateAssetUrl!.startsWith("data:application/pdf") ||
        body.templateAssetUrl!.toLowerCase().includes(".pdf"));

    // Always render the user's actual uploaded template type when previewing a PDF template
    const outputFormat: "PDF" | "IMAGE" =
      isPdfAsset && body.outputFormat === "IMAGE"
        ? "PDF"
        : body.outputFormat === "IMAGE"
        ? "IMAGE"
        : "PDF";

    const s = body.sampleData ?? {};

    const media = await renderHallTicketMedia({
      mode: body.mode ?? "PDF_OVERLAY",
      outputFormat,
      includeQrCode: body.includeQrCode !== false,
      templateAssetUrl: body.templateAssetUrl ?? null,
      templateFields: body.templateFields ?? null,
      htmlTemplate: body.htmlTemplate ?? null,
      data: {
        examId: "wizard-preview",
        examTitle: s.examTitle || "DISHA 2026 Scholarship Test",
        campus: s.campus || "Katapadi / Udupi",
        hallTicketNo: s.hallTicketNo || "DISHA26-KAT-100001",
        studentName: s.studentName || "Aarav Shetty",
        classOrCategory: s.classOrCategory || "10th Standard",
        schoolOrCollege: s.schoolOrCollege || "SVS Vidya High School, Katapadi",
        parentPhone: s.parentPhone || "+91 97405 51602",
        studentPhone: s.studentPhone || "+91 97385 29738",
        email: s.email || "aarav.shetty@example.com",
        district: s.district || "Udupi",
        centre: s.centre || "Katapadi / Udupi",
        venue: s.venue || "Trisha Vidya College, SVS Campus, Katapadi",
        examDate: s.examDate ? new Date(s.examDate) : new Date(),
        reportingTime: s.reportingTime || "09:00 AM",
        helpline: s.helpline || "+91 97385 29738 | +91 97405 51602",
      },
    });

    return new NextResponse(new Uint8Array(media.buffer), {
      status: 200,
      headers: {
        "Content-Type": media.contentType,
        "Content-Disposition": `inline; filename="template-preview.${media.extension}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[api/templates/preview POST]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not render template preview.",
      },
      { status: 500 }
    );
  }
}
