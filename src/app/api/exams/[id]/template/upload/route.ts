import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSupabaseStorageConfigured, uploadAssetFile } from "@/lib/supabase";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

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
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No template file uploaded." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only PDF, PNG, or JPEG hall ticket templates are supported." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Template file must be smaller than 8 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let templateAssetUrl: string;

    if (isSupabaseStorageConfigured()) {
      const uploaded = await uploadAssetFile({
        folder: "templates",
        fileName: `${id}-${file.name || "template.pdf"}`,
        contentType: file.type,
        buffer,
      });
      templateAssetUrl = uploaded.publicUrl;
    } else {
      templateAssetUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    }

    await prisma.exam.update({
      where: { id },
      data: { templateAssetUrl, templateMode: "PDF_OVERLAY" },
    });

    return NextResponse.json({ ok: true, templateAssetUrl, fileType: file.type });
  } catch (error) {
    console.error("[api/exams/[id]/template/upload]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Template upload failed." },
      { status: 500 }
    );
  }
}
