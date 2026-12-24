import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_HTML_TEMPLATE,
  DEFAULT_TEMPLATE_FIELDS,
  type TemplateFieldConfig,
} from "@/lib/template-defaults";
import { TemplateStudio } from "@/components/template/template-studio";

export const metadata = { title: "Hall Ticket Template Studio" };

export default async function ExamTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) notFound();

  const initialFields = Array.isArray(exam.templateFieldsJson)
    ? (exam.templateFieldsJson as unknown as TemplateFieldConfig[])
    : DEFAULT_TEMPLATE_FIELDS;

  return (
    <TemplateStudio
      examId={exam.id}
      examTitle={exam.title}
      initialMode={exam.templateMode}
      initialOutputFormat={exam.hallTicketFormat}
      initialIncludeQr={exam.includeQrCode}
      initialAssetUrl={exam.templateAssetUrl}
      initialFields={initialFields}
      initialHtmlTemplate={exam.htmlTemplate || DEFAULT_HTML_TEMPLATE}
    />
  );
}
