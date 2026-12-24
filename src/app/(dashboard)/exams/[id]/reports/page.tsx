import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { MarksReportsStudio, type ReportStudentRow } from "@/components/reports/marks-reports-studio";
import type { StudentMarksData } from "@/lib/marks-report-defaults";
import type { TemplateFieldConfig } from "@/lib/template-defaults";

export const metadata = { title: "Final Marks Reports" };

export default async function ExamReportsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      registrations: {
        where: { isDuplicate: false },
        orderBy: { sheetRowIndex: "asc" },
      },
    },
  });

  if (!exam) notFound();

  const students: ReportStudentRow[] = exam.registrations.map((r) => ({
    id: r.id,
    sheetRowIndex: r.sheetRowIndex,
    hallTicketNo: r.hallTicketNo,
    fullName: r.fullName,
    email: r.email,
    studentPhoneE164: r.studentPhoneE164,
    parentPhoneE164: r.parentPhoneE164,
    marksJson: (r.marksJson ?? null) as unknown as StudentMarksData | null,
    marksMatchStatus: r.marksMatchStatus,
    marksMatchNote: r.marksMatchNote,
    reportPublicUrl: r.reportPublicUrl,
    reportEmailStatus: r.reportEmailStatus,
    reportStudentWaStatus: r.reportStudentWaStatus,
    reportParentWaStatus: r.reportParentWaStatus,
  }));

  return (
    <MarksReportsStudio
      exam={{
        id: exam.id,
        title: exam.title,
        googleSheetUrl: exam.googleSheetUrl,
        marksSheetUrl: exam.marksSheetUrl,
        marksSheetTabName: exam.marksSheetTabName,
        reportFormat: exam.reportFormat,
        reportIncludeQrCode: exam.reportIncludeQrCode,
        reportTemplateAssetUrl: exam.reportTemplateAssetUrl,
        reportTemplateFieldsJson: (exam.reportTemplateFieldsJson ?? null) as TemplateFieldConfig[] | null,
        reportEmailSubject: exam.reportEmailSubject,
        reportEmailBody: exam.reportEmailBody,
        msg91ReportTemplateOverride: exam.msg91ReportTemplateOverride,
        msg91ReportNamespaceOverride: exam.msg91ReportNamespaceOverride,
        hasEmailAccount: Boolean(exam.emailAccountId),
      }}
      students={students}
    />
  );
}
