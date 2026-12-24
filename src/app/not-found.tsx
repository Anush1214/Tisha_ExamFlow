import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-full max-w-md trisha-surface p-8 space-y-5">
        <div className="flex justify-center">
          <TrishaLogo size="lg" variant="light" />
        </div>
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-tint text-gold-dark mx-auto">
          <FileQuestion className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-bold text-navy">
            Page Not Found
          </h1>
          <p className="text-sm text-slate-600">
            The exam workspace or resource you requested does not exist or may have been moved.
          </p>
        </div>
        <Button asChild variant="gold">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </Button>
        <p className="text-[11px] text-slate-400">
          {DEFAULT_INSTITUTION.portalTitle} &middot; {DEFAULT_INSTITUTION.name}
        </p>
      </div>
    </div>
  );
}
