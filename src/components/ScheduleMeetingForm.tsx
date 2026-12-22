"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  ExternalLink,
  Plus,
  Trash2,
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

interface PersonSlot {
  id: string;
  email: string;
  time: string; // "HH:mm"
}

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const [h, m] = timeStr.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return "10:00";
  const total = (h * 60 + m + minutesToAdd) % (24 * 60);
  const nextH = Math.floor(total / 60);
  const nextM = total % 60;
  return `${String(nextH).padStart(2, "0")}:${String(nextM).padStart(2, "0")}`;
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
  const [useSameLink, setUseSameLink] = useState(true);
  const [personSlots, setPersonSlots] = useState<PersonSlot[]>([
    { id: "slot-1", email: "", time: "10:00" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState(false);
  const [createdList, setCreatedList] = useState<CreatedMeeting[]>([]);

  function addPersonSlot() {
    const lastTime =
      personSlots.length > 0
        ? personSlots[personSlots.length - 1].time
        : time;
    const nextTime = addMinutesToTime(lastTime, duration);
    setPersonSlots((prev) => [
      ...prev,
      { id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, email: "", time: nextTime },
    ]);
  }

  function updatePersonSlot(id: string, patch: Partial<PersonSlot>) {
    setPersonSlots((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot))
    );
  }

  function removePersonSlot(id: string) {
    setPersonSlots((prev) => prev.filter((slot) => slot.id !== id));
  }

  async function submitMeeting(ignoreConflicts = false) {
    setSubmitting(true);
    setError(null);
    setConflictPrompt(false);

    try {
      let payload: Record<string, unknown>;

      if (separateMeetings) {
        const filledSlots = personSlots.filter((s) => s.email.trim().length > 0);
        if (filledSlots.length === 0) {
          setError("Please enter at least one person's email address.");
          return;
        }

        const formattedSlots = [];
        for (const s of filledSlots) {
          const email = s.email.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError(`Please enter a valid email address: "${s.email}"`);
            return;
          }
          const st = new Date(`${date}T${s.time}:00`);
          if (Number.isNaN(st.getTime())) {
            setError(`Please pick a valid time for ${email}.`);
            return;
          }
          formattedSlots.push({
            email,
            startTime: st.toISOString(),
          });
        }

        payload = {
          title,
          description: description || null,
          startTime: formattedSlots[0].startTime,
          durationMinutes: duration,
          timezone,
          separateMeetings: true,
          useSameLink,
          personSlots: formattedSlots,
          ignoreConflicts: true,
        };
      } else {
        const startTime = new Date(`${date}T${time}:00`);
        if (Number.isNaN(startTime.getTime())) {
          setError("Please select a valid date and time.");
          return;
        }

        payload = {
          title,
          description: description || null,
          startTime: startTime.toISOString(),
          durationMinutes: duration,
          timezone,
          notifyEmails: notifyEmails || null,
          separateMeetings: false,
          ignoreConflicts,
        };
      }

      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
    const allSameLink =
      isMulti &&
      createdList.every((m) => m.meetLink && m.meetLink === createdList[0].meetLink);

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
              : allSameLink
              ? "Each person received their own time slot with the same Google Meet link."
              : isMulti
              ? "Each person received their own Google Meet link and Gmail notification."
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
              setPersonSlots([{ id: "slot-1", email: "", time: "10:00" }]);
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

        {/* Date, (optional single Start Time), Duration, Timezone */}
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

          {!separateMeetings ? (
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
          ) : (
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
          )}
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

          {!separateMeetings && (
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
          )}
        </div>

        {/* Mode Toggle */}
        <div className="pt-2 border-t border-slate-100 space-y-4">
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
                Add each person with their own time slot using +.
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
                Everyone joins together at one time on one Meet link.
              </p>
            </button>
          </div>

          {separateMeetings ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  People &amp; Time Slots *
                </label>
                <button
                  type="button"
                  onClick={addPersonSlot}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold px-3 py-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Person
                </button>
              </div>

              <div className="space-y-2.5">
                {personSlots.map((slot, index) => (
                  <div
                    key={slot.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <span className="text-[11px] font-semibold text-slate-500 sm:w-20 shrink-0">
                      Person {index + 1}
                    </span>
                    <input
                      type="email"
                      required
                      value={slot.email}
                      onChange={(e) =>
                        updatePersonSlot(slot.id, { email: e.target.value })
                      }
                      placeholder={`person${index + 1}@gmail.com`}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        required
                        value={slot.time}
                        onChange={(e) =>
                          updatePersonSlot(slot.id, { time: e.target.value })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      {personSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePersonSlot(slot.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove person"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useSameLink}
                  onChange={(e) => setUseSameLink(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Use the <strong>same Google Meet link</strong> for all people
                (each gets their own scheduled time &amp; Gmail invite)
              </label>
            </div>
          ) : (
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
                Separate multiple Gmail/email addresses with commas. They will
                all join the same Meet link at the same time.
              </p>
            </div>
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
            {submitting
              ? "Scheduling..."
              : separateMeetings && personSlots.length > 1
              ? `Schedule ${personSlots.length} Meetings`
              : "Schedule & Generate Meet Link"}
          </button>
        </div>
      </form>
    </div>
  );
}
