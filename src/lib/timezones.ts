import { formatInTimeZone } from "date-fns-tz";

export const COMMON_TIMEZONES = [
  { value: "Asia/Kolkata", label: "India Standard Time (IST, UTC+5:30)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "America/New_York", label: "Eastern Time (US & Canada)" },
  { value: "America/Chicago", label: "Central Time (US & Canada)" },
  { value: "America/Denver", label: "Mountain Time (US & Canada)" },
  { value: "America/Los_Angeles", label: "Pacific Time (US & Canada)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Central European Time (Berlin)" },
  { value: "Asia/Dubai", label: "Dubai (GST, UTC+4)" },
  { value: "Asia/Singapore", label: "Singapore (SGT, UTC+8)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST, UTC+9)" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT)" },
];

export const DURATION_PRESETS = [15, 30, 45, 60, 90];

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function formatMeetingDate(iso: string | Date, timezone: string): string {
  try {
    return formatInTimeZone(new Date(iso), timezone, "EEE, MMM d, yyyy");
  } catch {
    return new Date(iso).toLocaleDateString();
  }
}

export function formatMeetingTime(iso: string | Date, timezone: string): string {
  try {
    return formatInTimeZone(new Date(iso), timezone, "h:mm a");
  } catch {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
}

export function formatDateTimeRange(
  startIso: string | Date,
  endIso: string | Date,
  timezone: string
): string {
  return `${formatMeetingDate(startIso, timezone)} · ${formatMeetingTime(startIso, timezone)} – ${formatMeetingTime(endIso, timezone)}`;
}

export function getDurationMinutes(startIso: string | Date, endIso: string | Date): number {
  return Math.max(
    1,
    Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000)
  );
}
