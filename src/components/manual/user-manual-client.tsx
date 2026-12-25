"use client";

import * as React from "react";
import Link from "next/link";
import {
  PlayCircle,
  BookOpen,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  ArrowRight,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const CHAPTERS = [
  { num: 1, label: "Sign In to Trisha ExamFlow", time: "0:00", seconds: 0 },
  { num: 2, label: "Dashboard Overview & Navigation", time: "0:28", seconds: 28 },
  { num: 3, label: "Exams Directory", time: "0:53", seconds: 53 },
  { num: 4, label: "Create Exam Wizard (4 Steps)", time: "1:16", seconds: 76 },
  { num: 5, label: "Exam Workspace & Student Checklist", time: "1:51", seconds: 111 },
  { num: 6, label: "Hall Ticket Template Studio", time: "2:28", seconds: 148 },
  { num: 7, label: "Messages & Previews", time: "2:55", seconds: 175 },
  { num: 8, label: "Send Hall Tickets Dispatch Center", time: "3:23", seconds: 203 },
  { num: 9, label: "Final Marks Reports & Mock 1/2 Matrix", time: "3:53", seconds: 233 },
  { num: 10, label: "Email Accounts Setup", time: "4:28", seconds: 268 },
  { num: 11, label: "MSG91 & WhatsApp Manager", time: "4:55", seconds: 295 },
  { num: 12, label: "Gate Scanner & Institution Settings", time: "5:24", seconds: 324 },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "Step 1",
    title: "Create the Google Form",
    body: "Create your registration form on Google Forms with Student Name, Email, Student Mobile, Parent Mobile, Exam Centre, Class, School, and optional custom questions.",
  },
  {
    step: "Step 2",
    title: "Link to Google Sheet & Share with the Bot",
    body: "Open Responses → Link to Sheets → Create a new spreadsheet. Click Share, add the Service Account bot email below as Editor (uncheck Notify people), and copy the Sheet URL.",
    showBotCopy: true,
  },
  {
    step: "Step 3",
    title: "Create the Exam (4-Step Wizard)",
    body: "Go to Exams → Create Exam. Enter details, Gate PIN & Google links, click Test Sheet Access, auto-map columns, set your Hall Ticket number format, optionally upload a blank template, and pick your sending email account.",
    href: "/exams/new",
    linkLabel: "Open Create Exam",
  },
  {
    step: "Step 4",
    title: "Customize Template & Messages",
    body: "Use Template Studio to toggle PDF vs PNG, QR Code ON/OFF, and adjust field positions on your blank template. Use Messages & Previews to write plain-English emails and preview MSG91 WhatsApp templates.",
  },
  {
    step: "Step 5",
    title: "Sync Registrations & Confirm",
    body: "Click Sync Sheet Now inside the Exam Workspace (or configure automated 1-minute sync via cron-job.org / instant onFormSubmit ping). Valid students get unique Hall Ticket numbers + Stage 1 Email & WhatsApp confirmations.",
  },
  {
    step: "Step 6",
    title: "Send Hall Tickets (All or Selected)",
    body: "Open Send Hall Tickets to dispatch to everyone by default — or use the optional checkboxes on the Exam Workspace table to pick specific students only. Always try Dry Run on 1 student first.",
  },
  {
    step: "Step 7",
    title: "Final Marks Reports (Optional Extra Module)",
    body: "Open Marks & Reports to upload CSV / Google Sheet marks (including Mock 1 & Mock 2 matrix tables). Every row is strictly cross-checked by Hall Ticket No, Name & Phone before sending, with its own read-only Digital Scorecard QR.",
  },
  {
    step: "Step 8",
    title: "Exam-Day Gate QR Verification",
    body: "Scan any Hall Ticket QR with a phone camera or open Gate Scanner inside the portal. Entering the exam's 4-digit Gate PIN marks PRESENT in both PostgreSQL and the Google Sheet.",
    href: "/scanner",
    linkLabel: "Open Gate Scanner",
  },
];

export function UserManualClient({
  videoUrl,
  botEmail,
}: {
  videoUrl: string;
  botEmail: string;
}) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [activeChapter, setActiveChapter] = React.useState<number>(1);
  const [copied, setCopied] = React.useState(false);

  const jumpTo = (seconds: number, num: number) => {
    setActiveChapter(num);
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = seconds;
    void v.play().catch(() => {});
  };

  const copyBot = async () => {
    try {
      await navigator.clipboard.writeText(botEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <Card>
        <CardContent className="p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="gold">Complete Staff Onboarding</Badge>
              <Badge variant="outline">5m 55s HD Video</Badge>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-gold-dark shrink-0" />
              Trisha ExamFlow User Manual
            </h2>
            <p className="text-sm text-slate-600">
              Watch the narrated start-to-end video walkthrough or follow the quick checklist below to launch any exam effortlessly.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <a href={videoUrl} target="_blank" rel="noopener noreferrer" download>
              <FileDown className="h-4 w-4 text-gold-dark" />
              Download Video (MP4)
            </a>
          </Button>
        </CardContent>
      </Card>

      {/* Video Player + Chapter Index */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <PlayCircle className="h-5 w-5 text-gold-dark" />
              Narrated Video Walkthrough
            </CardTitle>
            <CardDescription>
              Click any chapter on the right to jump straight to that feature.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="rounded-xl overflow-hidden border border-[#E5E7EB] bg-navy shadow-sm">
              <video
                ref={videoRef}
                controls
                preload="metadata"
                className="w-full aspect-video bg-black"
                src={videoUrl}
              >
                Your browser does not support HTML5 video playback.
              </video>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Video Chapters</CardTitle>
            <CardDescription>12 quick sections covering every page</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-0 max-h-[420px] overflow-y-auto space-y-1">
            {CHAPTERS.map((ch) => (
              <button
                key={ch.num}
                type="button"
                onClick={() => jumpTo(ch.seconds, ch.num)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  activeChapter === ch.num
                    ? "bg-gold-soft border border-gold-border text-navy font-semibold"
                    : "hover:bg-canvas text-slate-700 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-white">
                    {ch.num}
                  </span>
                  <span className="truncate">{ch.label}</span>
                </span>
                <span className="font-code text-[11px] text-gold-dark shrink-0">
                  {ch.time}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Written Step-by-Step Guide */}
      <Card>
        <CardHeader>
          <CardTitle>Step-by-Step Guide (From Google Form to Exam Day)</CardTitle>
          <CardDescription>
            Follow these 8 steps whenever launching a new scholarship, entrance, mock, or internal exam.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E5E7EB] bg-canvas/50 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="gold">{item.step}</Badge>
                {item.href && (
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-info hover:underline"
                  >
                    {item.linkLabel} <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
              <h3 className="font-serif text-base font-bold text-navy">{item.title}</h3>
              <p className="text-xs leading-relaxed text-slate-600">{item.body}</p>
              {item.showBotCopy && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-gold-border bg-gold-soft px-3 py-2 text-[11px]">
                  <code className="font-code text-navy truncate">{botEmail}</code>
                  <button
                    type="button"
                    onClick={copyBot}
                    className="inline-flex items-center gap-1 shrink-0 font-semibold text-gold-dark hover:text-navy"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Troubleshooting */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertCircle className="h-5 w-5 text-gold-dark" />
            Quick Troubleshooting
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-navy text-white">
              <tr>
                <th className="px-3 py-2 text-left">Issue</th>
                <th className="px-3 py-2 text-left">Likely Cause</th>
                <th className="px-3 py-2 text-left">How to Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] bg-white">
              <tr>
                <td className="px-3 py-2.5 font-medium text-navy">Test Sheet Access fails</td>
                <td className="px-3 py-2.5 text-slate-600">Sheet not shared with bot</td>
                <td className="px-3 py-2.5 text-slate-700">Share the Sheet as <strong>Editor</strong> with the bot email above.</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-medium text-navy">Gmail SMTP 535 error</td>
                <td className="px-3 py-2.5 text-slate-600">Normal password used</td>
                <td className="px-3 py-2.5 text-slate-700">Generate a 16-char Google App Password with 2-Step Verification ON.</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-medium text-navy">WhatsApp message not sent</td>
                <td className="px-3 py-2.5 text-slate-600">Template pending review</td>
                <td className="px-3 py-2.5 text-slate-700">
                  Open <Link href="/whatsapp" className="text-status-info hover:underline">MSG91 &amp; WhatsApp</Link> → <strong>Sync Templates</strong> and confirm status is <strong>APPROVED</strong>.
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-medium text-navy">Instant confirmation delay</td>
                <td className="px-3 py-2.5 text-slate-600">Vercel free cron runs daily</td>
                <td className="px-3 py-2.5 text-slate-700">
                  Click <strong>Sync Sheet Now</strong>, or point <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" className="text-status-info hover:underline inline-flex items-center gap-0.5">cron-job.org <ExternalLink className="h-3 w-3" /></a> at <code>/api/cron/sync-sheets</code> every minute.
                </td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
