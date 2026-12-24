import { Card, CardContent } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      {/* Banner / Header Skeleton */}
      <div className="h-28 rounded-xl bg-navy/10 border border-[#E5E7EB]" />

      {/* Metric Cards Skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-5 flex items-center justify-between">
              <div className="space-y-2.5 flex-1">
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="h-7 w-14 rounded bg-slate-200/90" />
              </div>
              <div className="h-10 w-10 rounded-lg bg-gold-soft border border-gold-border/50" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Card Skeleton */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="h-5 w-48 rounded bg-slate-200" />
          <div className="space-y-2.5">
            <div className="h-11 rounded-md bg-canvas border border-[#E5E7EB]" />
            <div className="h-11 rounded-md bg-canvas border border-[#E5E7EB]" />
            <div className="h-11 rounded-md bg-canvas border border-[#E5E7EB]" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
