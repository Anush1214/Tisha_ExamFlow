import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIST } from "@/lib/utils";
import {
  DEFAULT_HALL_TICKET_EMAIL_BODY,
  DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
  DEFAULT_WA_HALL_TICKET_PREVIEW,
} from "@/lib/email-defaults";
import {
  DispatchCenter,
  type DispatchRow,
} from "@/components/dispatch/dispatch-center";

export const metadata = { title: "Hall Ticket Dispatch Center" };

export default async function ExamDispatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      registrations: {
        orderBy: { sheetRowIndex: "asc" },
      },
      dispatchJobs: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!exam) notFound();

  const rows: DispatchRow[] = exam.registrations.map((r) => ({
    id: r.id,
    sheetRowIndex: r.sheetRowIndex,
    hallTicketNo: r.hallTicketNo,
    fullName: r.fullName,
    email: r.email,
    studentPhoneE164: r.studentPhoneE164,
    parentPhoneE164: r.parentPhoneE164,
    isDuplicate: r.isDuplicate,
    duplicateOfRow: r.duplicateOfRow,
    ackEmailStatus: r.ackEmailStatus,
    ackWaStatus: r.ackWaStatus,
    pdfPublicUrl: r.pdfPublicUrl,
    htEmailStatus: r.htEmailStatus,
    htStudentWaStatus: r.htStudentWaStatus,
    htParentWaStatus: r.htParentWaStatus,
  }));

  const latestJob = exam.dispatchJobs[0] ?? null;

  return (
    <DispatchCenter
      examId={exam.id}
      examTitle={exam.title}
      examDateLabel={formatIST(exam.examDate)}
      reportingTime={exam.reportingTime ?? "09:00 AM"}
      venue={exam.venueDefault ?? exam.campus}
      helpline={exam.helpline ?? ""}
      initialFormat={exam.hallTicketFormat}
      initialIncludeQr={exam.includeQrCode}
      hallTicketEmailSubject={
        exam.hallTicketEmailSubject || DEFAULT_HALL_TICKET_EMAIL_SUBJECT
      }
      hallTicketEmailBody={
        exam.hallTicketEmailBody || DEFAULT_HALL_TICKET_EMAIL_BODY
      }
      waHallTicketPreview={
        exam.msg91HallTicketPreviewText || DEFAULT_WA_HALL_TICKET_PREVIEW
      }
      initialRows={rows}
      initialJob={
        latestJob
          ? {
              id: latestJob.id,
              status: latestJob.status,
              totalCount: latestJob.totalCount,
              processedCount: latestJob.processedCount,
              successCount: latestJob.successCount,
              failedCount: latestJob.failedCount,
            }
          : null
      }
    />
  );
}
