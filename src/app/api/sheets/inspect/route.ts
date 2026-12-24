import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import {
  extractSpreadsheetId,
  getServiceAccountEmail,
  inspectSpreadsheet,
  isGoogleSheetsConfigured,
} from "@/lib/google-sheets";

const schema = z.object({
  sheetUrl: z.string().min(5, "Paste a valid Google Sheet URL or Spreadsheet ID."),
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
        { error: parsed.error.issues[0]?.message ?? "Invalid Google Sheet URL." },
        { status: 400 }
      );
    }

    const spreadsheetId = extractSpreadsheetId(parsed.data.sheetUrl);
    if (!spreadsheetId) {
      return NextResponse.json(
        { error: "Could not extract a Spreadsheet ID from that URL." },
        { status: 400 }
      );
    }

    if (!isGoogleSheetsConfigured()) {
      return NextResponse.json(
        {
          error:
            "Google Service Account credentials are not configured in .env yet (GOOGLE_SERVICE_ACCOUNT_EMAIL & GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY).",
          spreadsheetId,
        },
        { status: 503 }
      );
    }

    const meta = await inspectSpreadsheet(spreadsheetId);
    return NextResponse.json({
      ok: true,
      spreadsheetId,
      title: meta.title,
      tabs: meta.tabs,
    });
  } catch (error) {
    console.error("[api/sheets/inspect]", error);
    const bot = getServiceAccountEmail();
    const rawMsg = error instanceof Error ? error.message : "Access check failed.";
    return NextResponse.json(
      {
        error: rawMsg.toLowerCase().includes("permission")
          ? `Permission denied. Share the Google Sheet (Editor access) with ${bot || "your Service Account email"} and try again.`
          : rawMsg,
      },
      { status: 400 }
    );
  }
}
