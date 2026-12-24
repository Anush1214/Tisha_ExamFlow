import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createHallTicketDispatchJob,
  dispatchSingleHallTicket,
  estimateDispatchCounts,
} from "@/lib/dispatch-engine";

const requestSchema = z.object({
  action: z.enum(["ESTIMATE", "START", "DRY_RUN"]),
  target: z.enum(["PENDING", "FAILED", "SELECTED"]).default("PENDING"),
  selectedIds: z.array(z.string()).optional(),
  dryRunRegistrationId: z.string().optional(),
  channels: z.object({
    email: z.boolean().default(true),
    studentWa: z.boolean().default(true),
    parentWa: z.boolean().default(true),
    forceResend: z.boolean().optional(),
  }),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const jobs = await prisma.dispatchJob.findMany({
    where: { examId: id },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return NextResponse.json({ jobs });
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
    const body: unknown = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid dispatch request." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    if (input.action === "ESTIMATE") {
      const estimate = await estimateDispatchCounts({
        examId: id,
        target: input.target,
        selectedIds: input.selectedIds,
        channels: input.channels,
      });
      return NextResponse.json({ ok: true, estimate });
    }

    if (input.action === "DRY_RUN") {
      let regId = input.dryRunRegistrationId;
      if (!regId) {
        const first = await prisma.studentRegistration.findFirst({
          where: { examId: id, isDuplicate: false, hallTicketNo: { not: null } },
          orderBy: { sheetRowIndex: "asc" },
          select: { id: true },
        });
        if (!first) {
          return NextResponse.json(
            { error: "No valid registered students available for Dry Run." },
            { status: 400 }
          );
        }
        regId = first.id;
      }

      const outcome = await dispatchSingleHallTicket({
        examId: id,
        registrationId: regId,
        channels: { ...input.channels, forceResend: true },
      });

      return NextResponse.json({ ok: true, outcome });
    }

    // START — create persistent queue job
    const { job, estimate } = await createHallTicketDispatchJob({
      examId: id,
      target: input.target,
      selectedIds: input.selectedIds,
      channels: input.channels,
    });

    return NextResponse.json({ ok: true, job, estimate }, { status: 201 });
  } catch (error) {
    console.error("[api/exams/[id]/dispatch POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Dispatch failed." },
      { status: 400 }
    );
  }
}
