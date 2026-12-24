import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIST } from "@/lib/utils";
import { ExamMessagesStudio } from "@/components/messages/exam-messages-studio";

export const metadata = { title: "Message Templates & Previews" };

export default async function ExamMessagesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) notFound();

  return (
    <ExamMessagesStudio
      examId={exam.id}
      examTitle={exam.title}
      examDateLabel={formatIST(exam.examDate)}
      reportingTime={exam.reportingTime ?? "09:00 AM"}
      venue={exam.venueDefault ?? exam.campus}
      helpline={exam.helpline ?? ""}
      resourceLink={exam.resourceLink ?? ""}
      hallTicketFormat={exam.hallTicketFormat}
      initial={{
        autoSendConfirmation: exam.autoSendConfirmation,
        autoSendEmail: exam.autoSendEmail,
        autoSendStudentWa: exam.autoSendStudentWa,
        autoSendParentWa: exam.autoSendParentWa,
        confirmEmailSubject: exam.confirmEmailSubject ?? "",
        confirmEmailBody: exam.confirmEmailBody ?? "",
        hallTicketEmailSubject: exam.hallTicketEmailSubject ?? "",
        hallTicketEmailBody: exam.hallTicketEmailBody ?? "",
        msg91ConfirmTemplateOverride: exam.msg91ConfirmTemplateOverride ?? "",
        msg91ConfirmNamespaceOverride: exam.msg91ConfirmNamespaceOverride ?? "",
        msg91ConfirmPreviewText: exam.msg91ConfirmPreviewText ?? "",
        msg91HallTicketTemplateOverride: exam.msg91HallTicketTemplateOverride ?? "",
        msg91HallTicketNamespaceOverride: exam.msg91HallTicketNamespaceOverride ?? "",
        msg91HallTicketPreviewText: exam.msg91HallTicketPreviewText ?? "",
      }}
    />
  );
}
