import Link from "next/link";
import { Plus, FileSpreadsheet, ArrowRight, Calendar, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatIST } from "@/lib/utils";
import { ExamActions } from "@/components/exams/exam-actions";

export const metadata = { title: "Exams" };

export default async function ExamsPage() {
  let exams: Array<{
    id: string;
    title: string;
    campus: string;
    examDate: Date | null;
    status: string;
    regFormatPattern: string;
    lastSyncedAt: Date | null;
    lastSyncStatus: string | null;
    emailAccount: { label: string; fromEmail: string } | null;
    _count: { registrations: number };
  }> = [];

  try {
    exams = await prisma.exam.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        campus: true,
        examDate: true,
        status: true,
        regFormatPattern: true,
        lastSyncedAt: true,
        lastSyncStatus: true,
        emailAccount: { select: { label: true, fromEmail: true } },
        _count: { select: { registrations: true } },
      },
    });
  } catch {
    // Graceful empty fallback if DB isn't configured yet
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="text-sm text-slate-600">
          Each exam links directly to a Google Sheet via the single Service Account bot — no Apps Script required.
        </p>
        <Button asChild variant="gold">
          <Link href="/exams/new">
            <Plus className="h-4 w-4" />
            Create New Exam
          </Link>
        </Button>
      </div>

      {exams.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-tint text-gold-dark mb-3">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-navy">
              No examinations configured yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Create your first exam to connect a Google Form Sheet, auto-map headers, configure Hall Ticket numbering, and automate confirmations.
            </p>
            <Button asChild variant="gold" size="sm" className="mt-4">
              <Link href="/exams/new">
                <Plus className="h-4 w-4" />
                Launch Exam Wizard
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {exams.map((exam) => (
            <Card key={exam.id} className="hover:shadow-elevated transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{exam.title}</CardTitle>
                    <CardDescription className="mt-0.5 truncate">
                      {exam.campus}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      exam.status === "ACTIVE"
                        ? "success"
                        : exam.status === "ARCHIVED"
                        ? "warning"
                        : exam.status === "COMPLETED"
                        ? "info"
                        : "outline"
                    }
                  >
                    {exam.status === "ARCHIVED" ? "DEACTIVATED" : exam.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-xs rounded-md bg-canvas/80 border border-[#E5E7EB] p-3">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Calendar className="h-3.5 w-3.5 text-gold-dark" />
                    <span>{formatIST(exam.examDate)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Users className="h-3.5 w-3.5 text-navy" />
                    <span className="font-semibold text-navy">
                      {exam._count.registrations} registrations
                    </span>
                  </div>
                  <div className="col-span-2 truncate text-slate-600">
                    Pattern:{" "}
                    <code className="font-code text-navy font-semibold">
                      {exam.regFormatPattern}
                    </code>
                  </div>
                  <div className="col-span-2 truncate text-slate-600">
                    Sender:{" "}
                    <span className="text-navy font-medium">
                      {exam.emailAccount?.fromEmail || "Not assigned"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5E7EB]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="default" size="sm">
                      <Link href={`/exams/${exam.id}`}>
                        Open Workspace
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/exams/${exam.id}/template`}>Template Studio</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/exams/${exam.id}/messages`}>Messages</Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <Link href={`/exams/${exam.id}/dispatch`}>Dispatch Center</Link>
                    </Button>
                  </div>
                  <ExamActions
                    examId={exam.id}
                    examTitle={exam.title}
                    status={exam.status}
                    registrationCount={exam._count.registrations}
                    variant="compact"
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
