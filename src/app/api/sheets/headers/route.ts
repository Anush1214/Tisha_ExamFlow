import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { getSheetHeadersAndSample } from "@/lib/google-sheets";
import { autoMapHeaders } from "@/lib/pattern-engine";

const schema = z.object({
  spreadsheetId: z.string().min(10),
  tabName: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "spreadsheetId and tabName are required." },
        { status: 400 }
      );
    }

    const { headers, sampleData } = await getSheetHeadersAndSample(
      parsed.data.spreadsheetId,
      parsed.data.tabName,
      3
    );

    const suggestedMapping = autoMapHeaders(headers);

    return NextResponse.json({
      ok: true,
      headers,
      sampleData,
      suggestedMapping,
    });
  } catch (error) {
    console.error("[api/sheets/headers]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch headers." },
      { status: 400 }
    );
  }
}
