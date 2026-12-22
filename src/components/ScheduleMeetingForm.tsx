"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  ExternalLink,
  Video,
} from "lucide-react";
import {
  COMMON_TIMEZONES,
  DURATION_PRESETS,
  formatDateTimeRange,
} from "@/lib/timezones";
import { CopyLinkButton } from "@/components/CopyLinkButton";

interface CreatedMeeting {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  timezone: string;
  meetLink: string | null;
  notifyEmails?: string | null;
  isSimulated: boolean;
}

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ScheduleMeetingForm({
  defaultTimezone,
  defaultDuration,
  isGoogleConnected,
}: {
  defaultTimezone: string;
  defaultDuration: number;
  isGoogleConnected: boolean;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getDefaultDate());
  const [time, setTime] = useState("10:00");
  const [duration, setDuration] = useState(defaultDuration || 30);
  const [timezone, setTimezone] = useState(defaultTimezone || "Asia/Kolkata");
  const [notifyEmails, setNotifyEmails] = useState("");
  const [separateMeetings, setSeparateMeetings] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState(false);
  const [createdList, setCreatedList] = useState<CreatedMeeting[]>([]);

  const parsedEmailCount = notifyEmails
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)).length;

  async function submitMeeting(ignoreConflicts = false) {
    setSubmitting(true);
    setError(null);
    setConflictPrompt(false);

    try {
      const startTime = new Date(`${date}T${time}:00`);
      if (Number.isNaN(startTime.getTime())) {
        setError("Please select a valid date and time.");
        return;
      }

      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          startTime: startTime.toISOString(),
          durationMinutes: duration,
          timezone,
          notifyEmails: notifyEmails || null,
          separateMeetings,
          ignoreConflicts,
        }),
      });

      const data = await res.json();
      if (res.status === 409 && data.conflicts) {
        setConflictPrompt(true);
        setError(data.error);
        return;
      }

      if (!res.ok) {
        setError(data.error || "Failed to schedule meeting.");
        return;
      }

      setCreatedList(
        Array.isArray(data.meetings) && data.meetings.length > 0
          ? data.meetings
          : [data.meeting]
      );
    } catch {
      setError("Network error while scheduling meeting.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitMeeting(false);
  }

  if (createdList.length > 0) {
    const isMulti = createdList.length > 1;
    const anySimulated = createdList.some((m) => m.isSimulated);
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-white border border-slate-200 p-8 shadow-sm text-center space-y-5">
        <div className="h-14 w-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CalendarCheck className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isMulti
              ? `${createdList.length} Separate Meetings Scheduled!`
              : "Meeting Scheduled!"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {anySimulated
              ? "Saved with demo Google Meet links."
              : isMulti
              ? "Each person received their own separate Google Meet link and Gmail notification."
              : "Google Calendar event created with a Google Meet link."}
          </p>
        </div>

        <div className="space-y-3 max-h-96 overflow-y-auto">
          {createdList.map((created) => (
            <div
              key={created.id}
              className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-left space-y-2"
            >
              <p className="text-sm font-semibold text-slate-900">
                {created.title}
              </p>
              {created.notifyEmails && (
                <p className="text-xs text-blue-700 font-medium">
                  Recipient: {created.notifyEmails}
                </p>
              )}
              <p className="text-xs text-slate-600">
                {formatDateTimeRange(
                  created.startTime,
                  created.endTime,
                  created.timezone
                )}{" "}
                ({created.timezone})
              </p>
              {created.meetLink && (
                <div className="pt-2 flex items-center gap-2 flex-wrap">
                  <CopyLinkButton url={created.meetLink} />
                  <a
                    href={created.meetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3.5 py-1.5"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Open Google Meet
                    <ExternalLink className="h-3 w-3 opacity-80" />
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/meetings"
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View All Meetings
          </Link>
          <button
            type="button"
            onClick={() => {
              setCreatedList([]);
              setTitle("");
              setDescription("");
            }}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white cursor-pointer"
          >
            Schedule Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          href="/meetings"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Meetings
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
          Schedule Google Meet
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isGoogleConnected
            ? "Automatically creates a Google Calendar event with a Google Meet link."
            : "Demo mode is active — meetings save locally with simulated Meet links until Google Calendar is connected."}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6"
      >
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            {conflictPrompt && (
              <button
                type="button"
                onClick={() => submitMeeting(true)}
                className="shrink-0 rounded-md bg-red-600 hover:bg-red-700 text-white px-3 py-1 font-medium cursor-pointer"
              >
                Schedule Anyway
              </button>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Meeting Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Project Kickoff Call"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Agenda / Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share topics, links, or preparation notes..."
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Date, Time, Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Date *
            </label>
            <input
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Start Time *
            </label>
            <input
              required
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Duration
            </label>
            <div className="flex flex-wrap gap-2">
              {DURATION_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDuration(min)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    duration === min
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Timezone
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Notify by Gmail (optional)
            </label>
            <input
              type="text"
              value={notifyEmails}
              onChange={(e) => setNotifyEmails(e.target.value)}
              placeholder="person1@gmail.com, person2@gmail.com"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Separate multiple Gmail/email addresses with commas. They will be
              notified when the meeting is scheduled, rescheduled, or cancelled.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSeparateMeetings(true)}
              className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                separateMeetings
                  ? "border-blue-600 bg-blue-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="text-xs font-semibold text-slate-900">
                Separate meeting per person
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Same time slot, own private Meet link &amp; Gmail per person.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSeparateMeetings(false)}
              className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                !separateMeetings
                  ? "border-blue-600 bg-blue-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="text-xs font-semibold text-slate-900">
                One shared group meeting
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Everyone joins the same single Google Meet link.
              </p>
            </button>
          </div>

          {separateMeetings && parsedEmailCount > 1 && (
            <p className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              Will create <strong>{parsedEmailCount} separate meetings</strong>{" "}
              with <strong>{parsedEmailCount} unique Google Meet links</strong>{" "}
              at the exact same time slot.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Link
            href="/meetings"
            className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-2.5 text-sm font-medium text-white shadow-sm cursor-pointer"
          >
            <Video className="h-4 w-4" />
            {submitting ? "Scheduling..." : "Schedule & Generate Meet Link"}
          </button>
        </div>
      </form>
    </div>
  );
}
