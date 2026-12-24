import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { processDispatchJobBatch } from "@/lib/dispatch-engine";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { jobId } = await context.params;
    const result = await processDispatchJobBatch(jobId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[api/dispatch-jobs/[jobId]/process]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Batch execution failed." },
      { status: 500 }
    );
  }
}
