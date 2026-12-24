"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Menu,
  RefreshCw,
  LogOut,
  ShieldCheck,
  UserCheck,
  ChevronDown,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatIST } from "@/lib/utils";
import type { SessionPayload } from "@/lib/session-token";

interface TopbarProps {
  user: Pick<SessionPayload, "name" | "email" | "role">;
  lastSyncedAt?: string | null;
  onOpenMobileNav: () => void;
}

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Examination Command Dashboard",
    subtitle: "Trisha Group of Institutions — Examination Automation Portal",
  },
  "/exams": {
    title: "Examinations",
    subtitle: "Manage Google Sheet sync, hall ticket templates & dispatches",
  },
  "/exams/new": {
    title: "Create New Exam",
    subtitle: "Connect a Google Sheet, map headers & configure hall ticket numbering",
  },
  "/email-accounts": {
    title: "Email Sender Accounts",
    subtitle: "AES-256-GCM encrypted SMTP profiles for per-exam dispatching",
  },
  "/whatsapp": {
    title: "MSG91 & WhatsApp",
    subtitle: "Global WhatsApp Business API v5 utility templates & verification",
  },
  "/scanner": {
    title: "Gate QR Scanner",
    subtitle: "PIN-protected camera check-in for examination volunteers",
  },
  "/settings": {
    title: "Institution Settings",
    subtitle: "Logo, campus presets, helpline footer & default branding",
  },
};

function getRouteMeta(pathname: string) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.includes("/template")) {
    return {
      title: "Hall Ticket Template Studio",
      subtitle: "Visual PDF/PNG overlay mapper, QR toggle & live output preview",
    };
  }
  if (pathname.includes("/messages")) {
    return {
      title: "Message Templates & Previews",
      subtitle: "Customize per-exam Email & MSG91 WhatsApp templates with live previews",
    };
  }
  if (pathname.includes("/dispatch")) {
    return {
      title: "Hall Ticket Dispatch Center",
      subtitle: "Batch PDF generation, verification & Email + MSG91 WhatsApp delivery",
    };
  }
  if (pathname.startsWith("/exams/")) {
    return {
      title: "Exam Workspace",
      subtitle: "Registrations, Sheet sync logs & quick actions",
    };
  }
  return ROUTE_TITLES["/"]!;
}

export function Topbar({ user, lastSyncedAt, onOpenMobileNav }: TopbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const meta = getRouteMeta(pathname);
  const [signingOut, setSigningOut] = React.useState(false);

  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/85 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onOpenMobileNav}
          className="lg:hidden shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="min-w-0">
          <h1 className="font-serif text-lg sm:text-xl font-bold text-navy truncate leading-tight">
            {meta.title}
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 truncate mt-0.5">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {/* Live Sync Indicator */}
        <div
          className="hidden md:flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-canvas px-3 py-1.5 text-xs text-slate-700"
          title="Google Sheets API v4 background sync status"
        >
          <span className="relative flex h-2 w-2">
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-75",
                lastSyncedAt ? "animate-ping bg-status-success" : "bg-gold"
              )}
            />
            <span
              className={cn(
                "relative inline-flex h-2 w-2 rounded-full",
                lastSyncedAt ? "bg-status-success" : "bg-gold"
              )}
            />
          </span>
          <RefreshCw className="h-3.5 w-3.5 text-navy/70" />
          <span className="font-medium text-navy">
            {lastSyncedAt
              ? `Synced ${formatIST(lastSyncedAt, {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Sheets Sync Ready"}
          </span>
        </div>

        {/* User Menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white py-1 pl-1 pr-3 text-left transition-colors hover:border-gold-border hover:bg-gold-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold-tint">
                {initials || "TE"}
              </span>
              <span className="hidden sm:flex flex-col leading-tight">
                <span className="text-xs font-semibold text-navy max-w-[130px] truncate">
                  {user.name}
                </span>
                <span className="text-[10px] font-medium text-slate-500">
                  {user.role === "SUPER_ADMIN" ? "Super Admin" : "Coordinator"}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 min-w-[230px] rounded-lg border border-[#E5E7EB] bg-white p-1.5 shadow-elevated"
            >
              <div className="px-3 py-2 border-b border-[#E5E7EB] mb-1">
                <div className="text-sm font-semibold text-navy truncate">
                  {user.name}
                </div>
                <div className="text-xs text-slate-500 truncate">{user.email}</div>
                <div className="mt-2">
                  <Badge variant={user.role === "SUPER_ADMIN" ? "gold" : "info"}>
                    {user.role === "SUPER_ADMIN" ? (
                      <ShieldCheck className="h-3 w-3" />
                    ) : (
                      <UserCheck className="h-3 w-3" />
                    )}
                    {user.role}
                  </Badge>
                </div>
              </div>

              <DropdownMenu.Item
                onSelect={() => router.push("/settings")}
                className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-navy outline-none hover:bg-gold-soft"
              >
                Institution Settings
              </DropdownMenu.Item>

              <DropdownMenu.Item
                disabled={signingOut}
                onSelect={(e) => {
                  e.preventDefault();
                  void handleLogout();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-status-danger outline-none hover:bg-status-danger-bg disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                {signingOut ? "Signing out..." : "Sign out"}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
