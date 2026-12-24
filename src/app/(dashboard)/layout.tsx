import { requireServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireServerSession();

  let logoUrl: string | null = null;
  let footerAddress: string = DEFAULT_INSTITUTION.address;
  let footerHelpline: string = DEFAULT_INSTITUTION.helplinePhones;
  let footerEmail: string = DEFAULT_INSTITUTION.defaultSupportEmail;
  let lastSyncedAt: string | null = null;

  try {
    const [settings, latestExam] = await Promise.all([
      prisma.institutionSettings.findUnique({
        where: { id: "default" },
        select: {
          logoUrl: true,
          address: true,
          helplinePhones: true,
          defaultSupportEmail: true,
        },
      }),
      prisma.exam.findFirst({
        where: { lastSyncedAt: { not: null } },
        orderBy: { lastSyncedAt: "desc" },
        select: { lastSyncedAt: true },
      }),
    ]);

    if (settings) {
      logoUrl = settings.logoUrl;
      footerAddress = settings.address;
      footerHelpline = settings.helplinePhones;
      footerEmail = settings.defaultSupportEmail;
    }
    if (latestExam?.lastSyncedAt) {
      lastSyncedAt = latestExam.lastSyncedAt.toISOString();
    }
  } catch (error) {
    // Allow shell to render gracefully if DB isn't migrated yet
    console.warn("[dashboard/layout] Could not load settings:", error);
  }

  return (
    <DashboardShell
      user={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
      logoUrl={logoUrl}
      lastSyncedAt={lastSyncedAt}
      footerAddress={footerAddress}
      footerHelpline={footerHelpline}
      footerEmail={footerEmail}
    >
      {children}
    </DashboardShell>
  );
}
