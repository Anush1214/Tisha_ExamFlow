import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  reportFormat: z.enum(["PDF", "IMAGE"]).optional(),
  reportIncludeQrCode: z.boolean().optional(),
  reportTemplateAssetUrl: z.string().nullable().optional(),
  reportTemplateFieldsJson: z.unknown().optional(),
  reportEmailSubject: z.string().nullable().optional(),
  reportEmailBody: z.string().nullable().optional(),
  msg91ReportTemplateOverride: z.string().nullable().optional(),
  msg91ReportNamespaceOverride: z.string().nullable().optional(),
  marksSheetUrl: z.string().nullable().optional(),
  marksSheetTabName: z.string().nullable().optional(),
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
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report settings." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.exam.update({
      where: { id },
      data: {
        ...(d.reportFormat !== undefined ? { reportFormat: d.reportFormat } : {}),
        ...(d.reportIncludeQrCode !== undefined ? { reportIncludeQrCode: d.reportIncludeQrCode } : {}),
        ...(d.reportTemplateAssetUrl !== undefined ? { reportTemplateAssetUrl: d.reportTemplateAssetUrl } : {}),
        ...(d.reportTemplateFieldsJson !== undefined
          ? {
              reportTemplateFieldsJson:
                d.reportTemplateFieldsJson === null
                  ? Prisma.JsonNull
                  : (d.reportTemplateFieldsJson as Prisma.InputJsonValue),
            }
          : {}),
        ...(d.reportEmailSubject !== undefined ? { reportEmailSubject: d.reportEmailSubject } : {}),
        ...(d.reportEmailBody !== undefined ? { reportEmailBody: d.reportEmailBody } : {}),
        ...(d.msg91ReportTemplateOverride !== undefined
          ? { msg91ReportTemplateOverride: d.msg91ReportTemplateOverride }
          : {}),
        ...(d.msg91ReportNamespaceOverride !== undefined
          ? { msg91ReportNamespaceOverride: d.msg91ReportNamespaceOverride }
          : {}),
        ...(d.marksSheetUrl !== undefined ? { marksSheetUrl: d.marksSheetUrl } : {}),
        ...(d.marksSheetTabName !== undefined ? { marksSheetTabName: d.marksSheetTabName } : {}),
      },
      select: {
        id: true,
        reportFormat: true,
        reportIncludeQrCode: true,
        reportTemplateAssetUrl: true,
      },
    });

    return NextResponse.json({ ok: true, exam: updated });
  } catch (error) {
    console.error("[reports/template POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save report template." },
      { status: 500 }
    );
  }
}
