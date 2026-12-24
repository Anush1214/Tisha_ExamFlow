import { Suspense } from "react";
import { VerifyCardClient } from "@/components/verify/verify-card-client";

export const metadata = {
  title: "Verify Hall Ticket",
};

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas text-sm text-navy">
          Loading verification portal...
        </div>
      }
    >
      <VerifyCardClient />
    </Suspense>
  );
}
