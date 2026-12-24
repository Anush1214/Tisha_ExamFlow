import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck, FileSpreadsheet, QrCode, Mail } from "lucide-react";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import { LoginForm } from "@/components/auth/login-form";
import { getServerSession } from "@/lib/auth";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

export const metadata = {
  title: "Sign In",
};

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/");
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-canvas">
      {/* Left Institutional Brand Panel */}
      <aside className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between bg-navy p-10 xl:p-14 text-white overflow-hidden">
        {/* Subtle Decorative Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full border border-gold/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-[460px] w-[460px] rounded-full border border-white/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 trisha-gold-accent"
        />

        <div className="relative z-10 flex items-center gap-4">
          <TrishaLogo size="lg" variant="dark" />
          <div>
            <div className="font-serif text-2xl font-bold tracking-tight">
              {DEFAULT_INSTITUTION.portalTitle}
            </div>
            <div className="text-sm text-gold-tint/90">
              {DEFAULT_INSTITUTION.name}
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-navy-hover/80 px-3.5 py-1.5 text-xs font-medium text-gold-tint">
            <ShieldCheck className="h-3.5 w-3.5 text-gold" />
            {DEFAULT_INSTITUTION.tagline}
          </div>

          <h1 className="font-serif text-4xl xl:text-5xl font-bold leading-[1.15] text-white">
            Seamless multi-exam automation for every Trisha campus.
          </h1>

          <p className="text-base leading-relaxed text-slate-300">
            Connect any Google Form Sheet via a single Service Account, send instant
            Email &amp; MSG91 WhatsApp confirmations, generate tamper-proof QR Hall
            Tickets, and check candidates in at the exam gate.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-2">
            {[
              {
                icon: FileSpreadsheet,
                title: "Zero Scripting",
                text: "Google Sheets API v4",
              },
              {
                icon: Mail,
                title: "Multi-SMTP",
                text: "AES-256-GCM vault",
              },
              {
                icon: QrCode,
                title: "Gate Security",
                text: "HMAC QR + 4-digit PIN",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-white/10 bg-navy-hover/50 p-3.5"
              >
                <item.icon className="h-4 w-4 text-gold mb-2" />
                <div className="text-sm font-semibold text-white">
                  {item.title}
                </div>
                <div className="text-xs text-slate-300/80 mt-0.5">{item.text}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 pt-5 text-xs text-slate-300/80 space-y-1">
          <p>{DEFAULT_INSTITUTION.address}</p>
          <p>
            Helpline: {DEFAULT_INSTITUTION.helplinePhones} &middot;{" "}
            {DEFAULT_INSTITUTION.defaultSupportEmail}
          </p>
        </div>
      </aside>

      {/* Right Sign-In Form Panel */}
      <main className="flex flex-col justify-center items-center px-6 py-12 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-3 lg:hidden">
            <TrishaLogo size="md" variant="light" />
            <div>
              <div className="font-serif text-xl font-bold text-navy">
                {DEFAULT_INSTITUTION.portalTitle}
              </div>
              <div className="text-xs text-slate-600">
                {DEFAULT_INSTITUTION.name}
              </div>
            </div>
          </div>

          <div className="trisha-surface p-8 space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
                Examination Controller Access
              </div>
              <h2 className="font-serif text-2xl font-bold text-navy">
                Sign in to your portal
              </h2>
              <p className="text-sm text-slate-600">
                Use your authorized Trisha ExamFlow administrator credentials.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="h-44 animate-pulse rounded-md bg-slate-100" />
              }
            >
              <LoginForm />
            </Suspense>
          </div>

          <p className="text-center text-xs text-slate-500">
            Protected portal for authorized staff of{" "}
            <span className="font-medium text-navy">
              {DEFAULT_INSTITUTION.name}
            </span>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
