import crypto from "crypto";
import { google } from "googleapis";
import { prisma } from "@/lib/db";
import { decryptToken } from "@/lib/encryption";

export function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export const GOOGLE_OAUTH_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
];

function generateSimulatedMeetLink(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz";
  const part = (len: number) =>
    Array.from({ length: len }, () =>
      chars.charAt(crypto.randomInt(0, chars.length))
    ).join("");
  return `https://meet.google.com/${part(3)}-${part(4)}-${part(3)}`;
}

async function getAuthenticatedCalendar(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (
    !user ||
    !user.isGoogleConnected ||
    !user.googleRefreshTokenEnc ||
    !process.env.GOOGLE_CLIENT_ID ||
    !process.env.GOOGLE_CLIENT_SECRET
  ) {
    return null;
  }

  const oauth2Client = getOAuth2Client();
  const refreshToken = decryptToken(user.googleRefreshTokenEnc);

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
    access_token: user.googleAccessToken ?? undefined,
    expiry_date: user.tokenExpiresAt ? user.tokenExpiresAt.getTime() : undefined,
  });

  // Automatically refresh if token is expired or expiring within 60s
  const needsRefresh =
    !user.googleAccessToken ||
    !user.tokenExpiresAt ||
    user.tokenExpiresAt.getTime() - Date.now() < 60_000;

  if (needsRefresh) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    oauth2Client.setCredentials(credentials);
    await prisma.user.update({
      where: { id: userId },
      data: {
        googleAccessToken: credentials.access_token ?? null,
        tokenExpiresAt: credentials.expiry_date
          ? new Date(credentials.expiry_date)
          : null,
      },
    });
  }

  return google.calendar({ version: "v3", auth: oauth2Client });
}

export interface BusySlot {
  start: string;
  end: string;
}

export async function checkCalendarAvailability(
  userId: string,
  timeMin: Date,
  timeMax: Date,
  excludeMeetingId?: string
): Promise<{ busy: BusySlot[]; source: "google" | "local" }> {
  // Always include local DB scheduled meetings
  const localMeetings = await prisma.meeting.findMany({
    where: {
      userId,
      status: "SCHEDULED",
      id: excludeMeetingId ? { not: excludeMeetingId } : undefined,
      startTime: { lt: timeMax },
      endTime: { gt: timeMin },
    },
    select: { startTime: true, endTime: true },
  });

  const localBusy: BusySlot[] = localMeetings.map((m) => ({
    start: m.startTime.toISOString(),
    end: m.endTime.toISOString(),
  }));

  try {
    const calendar = await getAuthenticatedCalendar(userId);
    if (!calendar) {
      return { busy: localBusy, source: "local" };
    }

    const res = await calendar.freebusy.query({
      requestBody: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: [{ id: "primary" }],
      },
    });

    const gBusy =
      res.data.calendars?.primary?.busy?.map((b) => ({
        start: b.start || "",
        end: b.end || "",
      })) || [];

    return {
      busy: [...gBusy, ...localBusy],
      source: "google",
    };
  } catch (err) {
    console.error("Google Calendar freebusy error:", err);
    return { busy: localBusy, source: "local" };
  }
}

export async function createGoogleMeetEvent(params: {
  userId: string;
  title: string;
  description?: string | null;
  startTime: Date;
  endTime: Date;
  timezone: string;
  attendees: { email: string; name?: string }[];
}): Promise<{
  googleEventId: string | null;
  meetLink: string;
  isSimulated: boolean;
}> {
  const calendar = await getAuthenticatedCalendar(params.userId);
  if (!calendar) {
    return {
      googleEventId: null,
      meetLink: generateSimulatedMeetLink(),
      isSimulated: true,
    };
  }

  const res = await calendar.events.insert({
    calendarId: "primary",
    conferenceDataVersion: 1,
    sendUpdates: "all",
    requestBody: {
      summary: params.title,
      description: params.description || undefined,
      start: {
        dateTime: params.startTime.toISOString(),
        timeZone: params.timezone,
      },
      end: {
        dateTime: params.endTime.toISOString(),
        timeZone: params.timezone,
      },
      ...(params.attendees.length > 0
        ? {
            attendees: params.attendees.map((a) => ({
              email: a.email,
              displayName: a.name,
            })),
          }
        : {}),
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
      reminders: {
        useDefault: true,
      },
    },
  });

  const meetLink =
    res.data.hangoutLink ||
    res.data.conferenceData?.entryPoints?.find(
      (ep) => ep.entryPointType === "video"
    )?.uri ||
    generateSimulatedMeetLink();

  return {
    googleEventId: res.data.id ?? null,
    meetLink,
    isSimulated: !res.data.hangoutLink,
  };
}

export async function updateGoogleMeetEvent(params: {
  userId: string;
  googleEventId: string | null;
  title: string;
  description?: string | null;
  startTime: Date;
  endTime: Date;
  timezone: string;
  attendees: { email: string; name?: string }[];
}): Promise<void> {
  if (!params.googleEventId) return;
  const calendar = await getAuthenticatedCalendar(params.userId);
  if (!calendar) return;

  await calendar.events.patch({
    calendarId: "primary",
    eventId: params.googleEventId,
    sendUpdates: "all",
    requestBody: {
      summary: params.title,
      description: params.description || undefined,
      start: {
        dateTime: params.startTime.toISOString(),
        timeZone: params.timezone,
      },
      end: {
        dateTime: params.endTime.toISOString(),
        timeZone: params.timezone,
      },
      ...(params.attendees.length > 0
        ? {
            attendees: params.attendees.map((a) => ({
              email: a.email,
              displayName: a.name,
            })),
          }
        : {}),
    },
  });
}

export async function cancelGoogleMeetEvent(params: {
  userId: string;
  googleEventId: string | null;
}): Promise<void> {
  if (!params.googleEventId) return;
  const calendar = await getAuthenticatedCalendar(params.userId);
  if (!calendar) return;

  try {
    await calendar.events.delete({
      calendarId: "primary",
      eventId: params.googleEventId,
      sendUpdates: "all",
    });
  } catch (err) {
    console.error("Failed to delete Google Calendar event:", err);
  }
}
