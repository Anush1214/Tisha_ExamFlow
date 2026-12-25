import { UserManualClient } from "@/components/manual/user-manual-client";

export const metadata = {
  title: "User Manual",
};

const DEFAULT_MANUAL_VIDEO_URL =
  "https://hytiyofziouwekdbixcg.supabase.co/storage/v1/object/public/hall-tickets/manual/Trisha_ExamFlow_User_Manual.mp4";

export default function UserManualPage() {
  const botEmail =
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ||
    "examflow-bot@trisha-examflow.iam.gserviceaccount.com";

  return (
    <UserManualClient
      videoUrl={DEFAULT_MANUAL_VIDEO_URL}
      botEmail={botEmail}
    />
  );
}
