import { prisma } from "@/lib/prisma";
import { DEFAULT_CAMPUS_PRESETS, type CampusPreset } from "@/lib/constants";
import { ExamWizard } from "@/components/exams/exam-wizard";

export const metadata = { title: "Create New Exam" };

export default async function NewExamPage() {
  let campusPresets: CampusPreset[] = DEFAULT_CAMPUS_PRESETS;
  let emailAccounts: Array<{ id: string; label: string; fromEmail: string }> = [];

  try {
    const [settings, accounts] = await Promise.all([
      prisma.institutionSettings.findUnique({
        where: { id: "default" },
        select: { campusPresetsJson: true },
      }),
      prisma.emailAccount.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, label: true, fromEmail: true },
      }),
    ]);
    if (Array.isArray(settings?.campusPresetsJson) && settings.campusPresetsJson.length > 0) {
      campusPresets = settings.campusPresetsJson as unknown as CampusPreset[];
    }
    emailAccounts = accounts;
  } catch {
    // Graceful fallback if DB is not connected yet
  }

  return (
    <ExamWizard
      campusPresets={campusPresets}
      emailAccounts={emailAccounts}
      serviceAccountEmail={process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || ""}
    />
  );
}
