import Link from "next/link";
import {
  FileSpreadsheet,
  Users,
  Send,
  QrCode,
  Plus,
  Mail,
  MessageSquareText,
  ArrowRight,
  Building2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_CAMPUS_PRESETS } from "@/lib/constants";
import { formatIST } from "@/lib/utils";

export const metadata = {
  title: "Dashboard",
};

interface DashboardStats {
  activeExams: number;
  totalRegistrations: number;
  hallTicketsSent: number;
  checkedInCount: number;
  emailAccountsCount: number;
  recentExams: Array<{
    id: string;
    title: string;
    campus: string;
    examDate: Date | null;
    status: string;
    _count: { registrations: number };
  }>;
  dbReady: boolean;
}

async function loadDashboardStats(): Promise<DashboardStats> {
  try {
    const [
      activeExams,
      totalRegistrations,
      hallTicketsSent,
      checkedInCount,
      emailAccountsCount,
      recentExams,
    ] = await Promise.all([
      prisma.exam.count({ where: { status: "ACTIVE" } }),
      prisma.studentRegistration.count({ where: { isDuplicate: false } }),
      prisma.studentRegistration.count({
        where: { htEmailStatus: "SENT" },
      }),
      prisma.studentRegistration.count({
        where: { gateAttendance: "PRESENT" },
      }),
      prisma.emailAccount.count({ where: { isActive: true } }),
      prisma.exam.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          campus: true,
          examDate: true,
          status: true,
          _count: { select: { registrations: true } },
        },
      }),
    ]);

    return {
      activeExams,
      totalRegistrations,
      hallTicketsSent,
      checkedInCount,
      emailAccountsCount,
      recentExams,
      dbReady: true,
    };
  } catch {
    return {
      activeExams: 0,
      totalRegistrations: 0,
      hallTicketsSent: 0,
      checkedInCount: 0,
      emailAccountsCount: 0,
      recentExams: [],
      dbReady: false,
    };
  }
}

export default async function DashboardPage() {
  const stats = await loadDashboardStats();
  const serviceAccountEmail =
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    "Configure GOOGLE_SERVICE_ACCOUNT_EMAIL in .env";

  const kpis = [
    {
      label: "Active Exams",
      value: stats.activeExams,
      hint: "Currently syncing sheets",
      icon: FileSpreadsheet,
      accent: "text-navy bg-navy-50",
    },
    {
      label: "Valid Registrations",
      value: stats.totalRegistrations,
      hint: "After composite deduplication",
      icon: Users,
      accent: "text-status-info bg-status-info-bg",
    },
    {
      label: "Hall Tickets Sent",
      value: stats.hallTicketsSent,
      hint: "Delivered with QR verification",
      icon: Send,
      accent: "text-gold-dark bg-gold-tint",
    },
    {
      label: "Gate Check-Ins",
      value: stats.checkedInCount,
      hint: "Verified via PIN & HMAC QR",
      icon: QrCode,
      accent: "text-status-success bg-status-success-bg",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-xl bg-navy px-6 py-7 text-white shadow-card sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-gold/20"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <Badge
              variant="gold"
              className="border-gold/40 bg-gold/20 text-gold-tint"
            >
              <Sparkles className="h-3 w-3" />
              Zero Per-Exam Scripting Architecture
            </Badge>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white leading-tight">
              Welcome to Trisha ExamFlow
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Share any Google Form response Sheet with the single Service Account
              bot, confirm auto-mapped headers, pick the sending email account, and
              dispatch verified PDF Hall Tickets over Email &amp; MSG91 WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button asChild variant="gold" size="lg">
              <Link href="/exams/new">
                <Plus className="h-4 w-4" />
                Create New Exam
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <Link href="/scanner">
                <QrCode className="h-4 w-4" />
                Open Gate Scanner
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {!stats.dbReady && (
        <div className="rounded-lg border border-amber-200 bg-status-warning-bg px-4 py-3 text-sm text-status-warning flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <strong>Database not connected yet.</strong> Copy{" "}
            <code className="font-code text-xs bg-white/80 px-1.5 py-0.5 rounded">
              .env.example
            </code>{" "}
            to{" "}
            <code className="font-code text-xs bg-white/80 px-1.5 py-0.5 rounded">
              .env
            </code>
            , configure your Supabase PostgreSQL URLs, then run{" "}
            <code className="font-code text-xs bg-white/80 px-1.5 py-0.5 rounded">
              npm run db:push &amp;&amp; npm run db:seed
            </code>
            .
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="transition-shadow hover:shadow-elevated">
            <CardContent className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </p>
                <p className="font-serif text-3xl font-bold text-navy tabular-nums">
                  {kpi.value.toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-slate-500">{kpi.hint}</p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${kpi.accent}`}
              >
                <kpi.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Main Split Grid */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Recent Exams */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <div>
              <CardTitle>Recent Examinations</CardTitle>
              <CardDescription>
                Latest exams configured across Trisha campuses.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/exams">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>

          <CardContent>
            {stats.recentExams.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D1D5DB] bg-canvas/70 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-tint text-gold-dark mb-3">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <h4 className="font-serif text-base font-semibold text-navy">
                  No exams created yet
                </h4>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Launch the 4-step exam wizard to connect your first DISHA,
                  entrance, or CA/CS mock exam Google Sheet.
                </p>
                <Button asChild variant="gold" size="sm" className="mt-4">
                  <Link href="/exams/new">
                    <Plus className="h-4 w-4" />
                    Create Your First Exam
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB]">
                {stats.recentExams.map((exam) => (
                  <Link
                    key={exam.id}
                    href={`/exams/${exam.id}`}
                    className="flex items-center justify-between gap-4 py-3.5 hover:bg-gold-soft/40 px-2 -mx-2 rounded-md transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-navy truncate">
                        {exam.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{exam.campus}</span>
                        <span>&middot;</span>
                        <span>{formatIST(exam.examDate)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-code text-xs text-slate-600">
                        {exam._count.registrations} rows
                      </span>
                      <Badge
                        variant={
                          exam.status === "ACTIVE"
                            ? "success"
                            : exam.status === "COMPLETED"
                            ? "info"
                            : "outline"
                        }
                      >
                        {exam.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Setup Checklist & Service Account */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle>Automation Readiness</CardTitle>
            <CardDescription>
              One-time setup shared across all future Trisha exams.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-lg border border-gold-border bg-gold-soft p-3.5 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-dark">
                Google Sheet Service Account Bot
              </div>
              <div className="font-code text-xs text-navy break-all select-all">
                {serviceAccountEmail}
              </div>
              <p className="text-[11px] text-slate-600">
                Share every new exam&apos;s Google Sheet with this address (Editor
                role) — no Apps Script needed.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <Link
                href="/email-accounts"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3.5 py-2.5 hover:border-gold-border hover:bg-gold-soft/40 transition-colors"
              >
                <span className="flex items-center gap-2.5 font-medium text-navy">
                  <Mail className="h-4 w-4 text-gold-dark" />
                  Email Sender Profiles
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-600">
                  {stats.emailAccountsCount} active
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>

              <Link
                href="/whatsapp"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3.5 py-2.5 hover:border-gold-border hover:bg-gold-soft/40 transition-colors"
              >
                <span className="flex items-center gap-2.5 font-medium text-navy">
                  <MessageSquareText className="h-4 w-4 text-gold-dark" />
                  MSG91 WhatsApp Templates
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-600">
                  Configure
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>

              <Link
                href="/settings"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3.5 py-2.5 hover:border-gold-border hover:bg-gold-soft/40 transition-colors"
              >
                <span className="flex items-center gap-2.5 font-medium text-navy">
                  <CheckCircle2 className="h-4 w-4 text-status-success" />
                  Official Logo &amp; Campuses
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-600">
                  {DEFAULT_CAMPUS_PRESETS.length} presets
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Pre-seeded Campus Presets */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-gold-dark" />
            Trisha Campus Presets
          </CardTitle>
          <CardDescription>
            Pre-seeded campus codes available inside the Hall Ticket Numbering
            Builder (editable in Institution Settings).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DEFAULT_CAMPUS_PRESETS.map((campus) => (
              <div
                key={campus.id}
                className="rounded-lg border border-[#E5E7EB] bg-canvas/70 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-code text-xs font-semibold rounded bg-navy px-2 py-0.5 text-gold-tint">
                    {campus.code}
                  </span>
                  {campus.alternateCodes && (
                    <span className="font-code text-[11px] text-slate-500">
                      / {campus.alternateCodes.join(", ")}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-navy leading-snug">
                  {campus.shortName}
                </div>
                <div className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                  {campus.name}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
