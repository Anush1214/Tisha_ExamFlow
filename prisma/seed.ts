import bcrypt from "bcryptjs";
import { PrismaClient, AdminRole, type Prisma } from "@prisma/client";
import { DEFAULT_CAMPUS_PRESETS, DEFAULT_INSTITUTION } from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Trisha ExamFlow database...");

  // 1. Seed default InstitutionSettings singleton with 5 Trisha campus presets
  await prisma.institutionSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: DEFAULT_INSTITUTION.name,
      tagline: DEFAULT_INSTITUTION.tagline,
      logoUrl: DEFAULT_INSTITUTION.defaultLogoUrl,
      address: DEFAULT_INSTITUTION.address,
      helplinePhones: DEFAULT_INSTITUTION.helplinePhones,
      defaultSupportEmail: DEFAULT_INSTITUTION.defaultSupportEmail,
      campusPresetsJson: DEFAULT_CAMPUS_PRESETS as unknown as Prisma.InputJsonValue,
    },
  });
  console.log("✓ InstitutionSettings seeded with 5 Trisha campus presets.");

  // 2. Seed default SUPER_ADMIN account from env
  const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL ?? "admin@trishaedu.com")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD ?? "ChangeMe@Trisha2026";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Trisha Exam Controller",
      passwordHash,
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
  });
  console.log(`✓ Default SUPER_ADMIN ensured: ${adminEmail}`);

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
