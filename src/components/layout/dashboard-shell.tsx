"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import type { SessionPayload } from "@/lib/session-token";

interface DashboardShellProps {
  user: Pick<SessionPayload, "name" | "email" | "role">;
  logoUrl?: string | null;
  lastSyncedAt?: string | null;
  footerAddress?: string;
  footerHelpline?: string;
  footerEmail?: string;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  logoUrl,
  lastSyncedAt,
  footerAddress = DEFAULT_INSTITUTION.address,
  footerHelpline = DEFAULT_INSTITUTION.helplinePhones,
  footerEmail = DEFAULT_INSTITUTION.defaultSupportEmail,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar
        logoUrl={logoUrl}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-72">
        <Topbar
          user={user}
          lastSyncedAt={lastSyncedAt}
          onOpenMobileNav={() => setMobileOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div key={pathname} className="mx-auto max-w-7xl space-y-6 animate-page-enter">
            {children}
          </div>
        </main>

        {/* Institutional Footer */}
        <footer className="border-t border-[#E5E7EB] bg-white/70 px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-1.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p className="truncate">{footerAddress}</p>
            <p className="shrink-0 font-medium text-navy/80">
              Helpline: {footerHelpline} | {footerEmail}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
