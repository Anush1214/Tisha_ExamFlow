import * as React from "react";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface TrishaLogoProps {
  logoUrl?: string | null;
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
}

/**
 * Renders the official Trisha Group of Institutions logo (defaults to
 * `/images/trisha-logo.png` — wide 949×232 transparent horizontal wordmark)
 * inside a crisp container that preserves natural aspect ratio across both
 * Academic Navy (dark) and ivory/white (light) surfaces.
 */
export function TrishaLogo({
  logoUrl,
  className,
  size = "md",
  variant = "dark",
}: TrishaLogoProps) {
  const src = logoUrl || DEFAULT_INSTITUTION.defaultLogoUrl;

  const heightClass =
    size === "sm"
      ? "h-6"
      : size === "lg"
      ? "h-10 sm:h-11"
      : "h-8";

  const padClass =
    size === "sm"
      ? "px-2 py-1 rounded-md"
      : size === "lg"
      ? "px-3.5 py-2 rounded-lg"
      : "px-2.5 py-1.5 rounded-lg";

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm",
        variant === "dark"
          ? "border border-gold/40"
          : "border border-[#E5E7EB]",
        padClass,
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Trisha Group of Institutions"
        className={cn("w-auto max-w-[200px] object-contain", heightClass)}
      />
    </div>
  );
}
