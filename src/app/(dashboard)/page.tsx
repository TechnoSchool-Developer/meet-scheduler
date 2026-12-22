import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Video,
  AlertTriangle,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTimeRange, getDurationMinutes } from "@/lib/timezones";
import { CopyLinkButton } from "@/components/CopyLinkButton";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const [todayCount, upcomingCount, upcomingMeetings] = await Promise.all([
    prisma.meeting.count({
      where: {
        userId: user.id,
        status: "SCHEDULED",
        startTime: { gte: startOfToday, lte: endOfToday },
      },
    }),
    prisma.meeting.count({
      where: {
        userId: user.id,
        status: "SCHEDULED",
        endTime: { gte: now },
      },
    }),
    prisma.meeting.findMany({
      where: {
        userId: user.id,
        status: "SCHEDULED",
        endTime: { gte: now },
      },
      orderBy: { startTime: "asc" },
      take: 6,
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Schedule and manage your Google Meet calls.
          </p>
        </div>
        <Link
          href="/meetings/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 shadow-sm transition-colors"
        >
          <CalendarPlus className="h-4 w-4" />
          Schedule Meeting
        </Link>
      </div>

      {/* Google Calendar Banner if in Demo Mode */}
      {!user.isGoogleConnected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Running in Local Demo Mode
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                You can schedule meetings right now with simulated Meet links.
                Connect your Google Calendar in Settings to generate real Google
                Meet links.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="shrink-0 inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium px-3.5 py-2 transition-colors"
          >
            Connect Google
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Today&apos;s Meetings
            </span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">{todayCount}</p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Upcoming Scheduled
            </span>
            <Calendar className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-2">
            {upcomingCount}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Google Calendar
            </span>
            <CheckCircle2
              className={`h-4 w-4 ${
                user.isGoogleConnected ? "text-emerald-600" : "text-slate-400"
              }`}
            />
          </div>
          <p className="text-lg font-semibold text-slate-900 mt-3">
            {user.isGoogleConnected ? "Connected" : "Not Connected"}
          </p>
        </div>
      </div>

      {/* Upcoming Meetings */}
      <section className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Upcoming Meetings
          </h2>
          <Link
            href="/meetings"
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            View all →
          </Link>
        </div>

        {upcomingMeetings.length === 0 ? (
          <div className="p-10 text-center">
            <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Video className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mt-3">
              No upcoming meetings scheduled
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Schedule your first Google Meet call and share the generated link.
            </p>
            <Link
              href="/meetings/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-4 py-2 transition-colors"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Schedule Your First Meeting
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {upcomingMeetings.map((meeting) => {
              const duration = getDurationMinutes(
                meeting.startTime,
                meeting.endTime
              );
              return (
                <div
                  key={meeting.id}
                  className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {meeting.title}
                      </h3>
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {duration} min
                      </span>
                      {meeting.isSimulated && (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Demo link
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {formatDateTimeRange(
                        meeting.startTime,
                        meeting.endTime,
                        meeting.timezone
                      )}{" "}
                      <span className="text-slate-400">
                        ({meeting.timezone})
                      </span>
                    </p>
                    {meeting.notifyEmails && (
                      <p className="text-xs text-blue-700 truncate">
                        Recipient: {meeting.notifyEmails}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {meeting.meetLink && (
                      <>
                        <CopyLinkButton url={meeting.meetLink} />
                        <a
                          href={meeting.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3.5 py-1.5 transition-colors"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Join Meet
                          <ExternalLink className="h-3 w-3 opacity-80" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
