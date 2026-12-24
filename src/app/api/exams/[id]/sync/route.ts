import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { syncExamSheet } from "@/lib/sync-engine";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const result = await syncExamSheet(id);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("[api/exams/[id]/sync]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to sync Google Sheet.",
      },
      { status: 400 }
    );
  }
}
