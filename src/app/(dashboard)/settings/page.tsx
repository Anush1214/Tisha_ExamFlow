import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";
import { DEFAULT_CAMPUS_PRESETS, DEFAULT_INSTITUTION, type CampusPreset } from "@/lib/constants";
import { SettingsClient } from "@/components/settings/settings-client";
import { AccountSecurityCard } from "@/components/settings/account-security-card";

export const metadata = { title: "Institution Settings" };

export default async function SettingsPage() {
  let row = null;
  const session = await getServerSession();
  try {
    row = await prisma.institutionSettings.findUnique({ where: { id: "default" } });
  } catch {
    // Graceful fallback when DB is not connected yet
  }

  return (
    <div className="space-y-6">
      <SettingsClient
        initialSettings={{
          name: row?.name ?? DEFAULT_INSTITUTION.name,
          tagline: row?.tagline ?? DEFAULT_INSTITUTION.tagline,
          logoUrl: row?.logoUrl ?? null,
          address: row?.address ?? DEFAULT_INSTITUTION.address,
          helplinePhones: row?.helplinePhones ?? DEFAULT_INSTITUTION.helplinePhones,
          defaultSupportEmail:
            row?.defaultSupportEmail ?? DEFAULT_INSTITUTION.defaultSupportEmail,
          campusPresets:
            (row?.campusPresetsJson as CampusPreset[] | null) ?? DEFAULT_CAMPUS_PRESETS,
        }}
        serviceAccountEmail={process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || ""}
      />
      {session && (
        <AccountSecurityCard
          currentName={session.name}
          currentEmail={session.email}
        />
      )}
    </div>
  );
}
