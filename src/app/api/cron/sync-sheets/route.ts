import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeEqual } from "@/lib/crypto";
import { syncExamSheet } from "@/lib/sync-engine";

function isAuthorizedCron(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.startsWith("Bearer ")) {
    return safeEqual(authHeader.slice(7).trim(), expected);
  }

  const secretHeader = request.headers.get("x-cron-secret") ?? "";
  if (secretHeader) {
    return safeEqual(secretHeader.trim(), expected);
  }

  const querySecret = request.nextUrl.searchParams.get("secret") ?? "";
  if (querySecret) {
    return safeEqual(querySecret.trim(), expected);
  }

  return false;
}

async function runCronSync(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Forbidden: invalid CRON_SECRET." }, { status: 403 });
  }

  try {
    const activeExams = await prisma.exam.findMany({
      where: {
        status: "ACTIVE",
        spreadsheetId: { not: null },
      },
      select: { id: true, title: true },
    });

    const results = [];
    const failures = [];

    for (const exam of activeExams) {
      try {
        const res = await syncExamSheet(exam.id);
        results.push(res);
      } catch (err) {
        failures.push({
          examId: exam.id,
          examTitle: exam.title,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return NextResponse.json({
      ok: true,
      syncedExams: results.length,
      failedExams: failures.length,
      results,
      failures,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[cron/sync-sheets]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Cron sync failed." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return runCronSync(request);
}

export async function POST(request: NextRequest) {
  return runCronSync(request);
}
