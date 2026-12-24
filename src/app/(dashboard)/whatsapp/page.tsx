import { prisma } from "@/lib/prisma";
import { WhatsAppClient } from "@/components/settings/whatsapp-client";

export const metadata = { title: "MSG91 & WhatsApp" };

export default async function WhatsAppPage() {
  let row = null;
  try {
    row = await prisma.institutionSettings.findUnique({
      where: { id: "default" },
      select: {
        msg91AuthKeyEncrypted: true,
        msg91IntegratedNumber: true,
        defaultConfirmTemplateName: true,
        defaultConfirmNamespace: true,
        defaultHallTicketTemplateName: true,
        defaultHallTicketNamespace: true,
      },
    });
  } catch {
    // Graceful fallback when DB is not connected yet
  }

  return (
    <WhatsAppClient
      initial={{
        hasMsg91AuthKey: Boolean(row?.msg91AuthKeyEncrypted),
        msg91IntegratedNumber: row?.msg91IntegratedNumber ?? "",
        defaultConfirmTemplateName: row?.defaultConfirmTemplateName ?? "",
        defaultConfirmNamespace: row?.defaultConfirmNamespace ?? "",
        defaultHallTicketTemplateName: row?.defaultHallTicketTemplateName ?? "",
        defaultHallTicketNamespace: row?.defaultHallTicketNamespace ?? "",
      }}
    />
  );
}
