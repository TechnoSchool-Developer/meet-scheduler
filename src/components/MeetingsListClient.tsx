"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  Clock,
  ExternalLink,
  Search,
  Video,
  X,
  XCircle,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import {
  DURATION_PRESETS,
  formatDateTimeRange,
  getDurationMinutes,
} from "@/lib/timezones";
import { CopyLinkButton } from "@/components/CopyLinkButton";

export interface MeetingItem {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  timezone: string;
  status: string;
  meetLink: string | null;
  notifyEmails?: string | null;
  isSimulated: boolean;
  attendees: {
    id: string;
    name: string;
    email: string;
  }[];
}

function toLocalDateInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLocalTimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MeetingsListClient({
  initialMeetings,
}: {
  initialMeetings: MeetingItem[];
}) {
  const [meetings, setMeetings] = useState<MeetingItem[]>(initialMeetings);
  const [tab, setTab] = useState<"upcoming" | "past" | "cancelled" | "all">(
    "upcoming"
  );
  const [search, setSearch] = useState("");
  const [rescheduleTarget, setRescheduleTarget] = useState<MeetingItem | null>(
    null
  );
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleDuration, setRescheduleDuration] = useState(30);
  const [saving, setSaving] = useState(false);

  const now = new Date();

  const filtered = meetings
    .filter((m) => {
      const end = new Date(m.endTime);
      if (tab === "upcoming") return m.status === "SCHEDULED" && end >= now;
      if (tab === "past")
        return m.status === "COMPLETED" || (m.status === "SCHEDULED" && end < now);
      if (tab === "cancelled") return m.status === "CANCELLED";
      return true;
    })
    .filter((m) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.attendees.some(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.email.toLowerCase().includes(q)
        )
      );
    })
    .sort((a, b) =>
      tab === "past"
        ? new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
        : new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );

  function openReschedule(meeting: MeetingItem) {
    setRescheduleTarget(meeting);
    setRescheduleDate(toLocalDateInput(meeting.startTime));
    setRescheduleTime(toLocalTimeInput(meeting.startTime));
    setRescheduleDuration(getDurationMinutes(meeting.startTime, meeting.endTime));
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSaving(true);
    try {
      const newStart = new Date(`${rescheduleDate}T${rescheduleTime}:00`);
      const res = await fetch(`/api/meetings/${rescheduleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: newStart.toISOString(),
          durationMinutes: rescheduleDuration,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMeetings((prev) =>
          prev.map((m) => (m.id === rescheduleTarget.id ? data.meeting : m))
        );
        setRescheduleTarget(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel(meeting: MeetingItem) {
    if (!confirm(`Cancel "${meeting.title}"? Attendees will be notified if Google Calendar is connected.`)) {
      return;
    }
    const res = await fetch(`/api/meetings/${meeting.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meeting.id ? { ...m, status: "CANCELLED" } : m
        )
      );
    }
  }

  async function handleMarkCompleted(meeting: MeetingItem) {
    const res = await fetch(`/api/meetings/${meeting.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    if (res.ok) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meeting.id ? { ...m, status: "COMPLETED" } : m
        )
      );
    }
  }

  const tabs: { key: typeof tab; label: string }[] = [
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past" },
    { key: "cancelled", label: "Cancelled" },
    { key: "all", label: "All" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Meetings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track, reschedule, or cancel your scheduled Google Meet sessions.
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

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 w-fit">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === t.key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search meetings..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* List */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mt-3">
              No {tab === "all" ? "" : tab} meetings found
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Schedule a new Google Meet call and share the link.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((meeting) => {
              const duration = getDurationMinutes(
                meeting.startTime,
                meeting.endTime
              );
              return (
                <div
                  key={meeting.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {meeting.title}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          meeting.status === "CANCELLED"
                            ? "bg-red-50 text-red-700"
                            : meeting.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {meeting.status}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {duration} min
                      </span>
                      {meeting.isSimulated && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Demo link
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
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
                      <p className="text-xs text-blue-700">
                        Recipient: {meeting.notifyEmails}
                      </p>
                    )}
                    {meeting.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 pt-0.5">
                        {meeting.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center flex-wrap gap-2 shrink-0">
                    {meeting.status === "SCHEDULED" && meeting.meetLink && (
                      <>
                        <CopyLinkButton url={meeting.meetLink} />
                        <a
                          href={meeting.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-1.5"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Join
                          <ExternalLink className="h-3 w-3 opacity-80" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openReschedule(meeting)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1.5 cursor-pointer"
                          title="Reschedule"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkCompleted(meeting)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium px-2.5 py-1.5 cursor-pointer"
                          title="Mark completed"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancel(meeting)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-medium px-2.5 py-1.5 cursor-pointer"
                          title="Cancel meeting"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Reschedule Meeting
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleReschedule} className="p-6 space-y-4">
              <p className="text-sm font-medium text-slate-800">
                {rescheduleTarget.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    New Date
                  </label>
                  <input
                    required
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    New Time
                  </label>
                  <input
                    required
                    type="time"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Duration
                </label>
                <div className="flex flex-wrap gap-2">
                  {DURATION_PRESETS.map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setRescheduleDuration(min)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        rescheduleDuration === min
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {min} min
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                >
                  {saving ? "Updating..." : "Save New Time"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
