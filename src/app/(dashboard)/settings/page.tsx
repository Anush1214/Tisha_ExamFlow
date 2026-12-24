import { prisma } from "@/lib/prisma";
import { DEFAULT_CAMPUS_PRESETS, DEFAULT_INSTITUTION, type CampusPreset } from "@/lib/constants";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata = { title: "Institution Settings" };

export default async function SettingsPage() {
  let row = null;
  try {
    row = await prisma.institutionSettings.findUnique({ where: { id: "default" } });
  } catch {
    // Graceful fallback when DB is not connected yet
  }

  return (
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
  );
}
