import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSupabaseStorageConfigured, uploadAssetFile } from "@/lib/supabase";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No logo file provided." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only PNG, JPEG, WEBP, or SVG images are allowed." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Logo must be smaller than 2 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let logoUrl: string;

    if (isSupabaseStorageConfigured()) {
      const uploaded = await uploadAssetFile({
        folder: "branding",
        fileName: file.name || "trisha-logo.png",
        contentType: file.type,
        buffer,
      });
      logoUrl = uploaded.publicUrl;
    } else {
      // Safe fallback so staff can preview/upload logo before configuring Supabase Storage
      logoUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    }

    await prisma.institutionSettings.upsert({
      where: { id: "default" },
      update: { logoUrl },
      create: { id: "default", logoUrl },
    });

    return NextResponse.json({ ok: true, logoUrl });
  } catch (error) {
    console.error("[api/settings/upload-logo]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Logo upload failed." },
      { status: 500 }
    );
  }
}
