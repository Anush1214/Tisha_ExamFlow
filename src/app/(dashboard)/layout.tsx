import { unstable_cache } from "next/cache";
import { requireServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

const getShellMetadata = unstable_cache(
  async () => {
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

    return {
      logoUrl: settings?.logoUrl ?? null,
      footerAddress: settings?.address ?? DEFAULT_INSTITUTION.address,
      footerHelpline: settings?.helplinePhones ?? DEFAULT_INSTITUTION.helplinePhones,
      footerEmail: settings?.defaultSupportEmail ?? DEFAULT_INSTITUTION.defaultSupportEmail,
      lastSyncedAt: latestExam?.lastSyncedAt?.toISOString() ?? null,
    };
  },
  ["dashboard-shell-metadata"],
  { revalidate: 60 }
);

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireServerSession();

  let meta = {
    logoUrl: null as string | null,
    footerAddress: DEFAULT_INSTITUTION.address as string,
    footerHelpline: DEFAULT_INSTITUTION.helplinePhones as string,
    footerEmail: DEFAULT_INSTITUTION.defaultSupportEmail as string,
    lastSyncedAt: null as string | null,
  };

  try {
    meta = await getShellMetadata();
  } catch (error) {
    console.warn("[dashboard/layout] Could not load cached settings:", error);
  }

  return (
    <DashboardShell
      user={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
      logoUrl={meta.logoUrl}
      lastSyncedAt={meta.lastSyncedAt}
      footerAddress={meta.footerAddress}
      footerHelpline={meta.footerHelpline}
      footerEmail={meta.footerEmail}
    >
      {children}
    </DashboardShell>
  );
}
