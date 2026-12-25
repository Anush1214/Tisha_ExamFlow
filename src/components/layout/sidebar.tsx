"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileSpreadsheet,
  Mail,
  MessageSquareText,
  QrCode,
  Settings,
  BookOpen,
  X,
  ExternalLink,
} from "lucide-react";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import { DEFAULT_INSTITUTION, NAV_ITEMS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICON_MAP = {
  LayoutDashboard,
  FileSpreadsheet,
  Mail,
  MessageSquareText,
  QrCode,
  Settings,
  BookOpen,
} as const;

interface SidebarProps {
  logoUrl?: string | null;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ logoUrl, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const content = (
    <div className="flex h-full flex-col bg-navy text-white">
      {/* Brand Header */}
      <div className="flex items-start justify-between border-b border-white/10 px-5 py-5">
        <Link
          href="/"
          onClick={onCloseMobile}
          className="flex flex-col items-start gap-2.5 min-w-0"
        >
          <TrishaLogo logoUrl={logoUrl} size="md" variant="dark" />
          <div className="min-w-0">
            <div className="font-serif text-lg font-bold leading-tight tracking-tight text-white truncate">
              {DEFAULT_INSTITUTION.portalTitle}
            </div>
            <div className="text-[11px] font-medium text-gold-tint/90 truncate">
              Trisha Group of Institutions
            </div>
          </div>
        </Link>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Accent Rule */}
      <div className="h-[2px] w-full trisha-gold-accent opacity-90" />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Examination Portal
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const active = isNavActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-navy-hover text-white shadow-sm"
                  : "text-slate-300 hover:bg-navy-hover/60 hover:text-white"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gold"
                />
              )}
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  active ? "text-gold" : "text-slate-400 group-hover:text-gold-tint"
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate leading-snug">{item.label}</div>
                <div
                  className={cn(
                    "text-[11px] truncate leading-tight mt-0.5",
                    active ? "text-slate-300" : "text-slate-400/80"
                  )}
                >
                  {item.description}
                </div>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Academic Watermark */}
      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="rounded-lg border border-gold/25 bg-navy-hover/60 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-gold">
            Legacy & Excellence
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-200/90">
            {DEFAULT_INSTITUTION.tagline}
          </p>
        </div>

        <a
          href={DEFAULT_INSTITUTION.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <span>trishaedu.com</span>
          <ExternalLink className="h-3.5 w-3.5 text-gold" />
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-72 lg:flex-col border-r border-navy-950/30">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-elevated">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
