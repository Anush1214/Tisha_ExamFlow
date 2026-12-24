import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-navy text-white",
        gold: "border-gold-border bg-gold-tint text-gold-dark",
        success: "border-emerald-200 bg-status-success-bg text-status-success",
        warning: "border-amber-200 bg-status-warning-bg text-status-warning",
        danger: "border-red-200 bg-status-danger-bg text-status-danger",
        info: "border-blue-200 bg-status-info-bg text-status-info",
        outline: "border-[#E5E7EB] bg-white text-slate-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
