import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  checkCalendarAvailability,
  createGoogleMeetEvent,
} from "@/lib/google-calendar";
import {
  createInAppNotification,
  parseEmailList,
  sendMeetingEmailNotification,
} from "@/lib/notifications";
import { createMeetingSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const status = req.nextUrl.searchParams.get("status");
  const filter = req.nextUrl.searchParams.get("filter"); // upcoming | past | cancelled | all
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const now = new Date();

  const where: Record<string, unknown> = { userId: user.id };

  if (status) {
    where.status = status;
  } else if (filter === "upcoming") {
    where.status = "SCHEDULED";
    where.endTime = { gte: now };
  } else if (filter === "past") {
    where.OR = [
      { status: "COMPLETED" },
      { status: "SCHEDULED", endTime: { lt: now } },
    ];
  } else if (filter === "cancelled") {
    where.status = "CANCELLED";
  }

  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q } },
          { description: { contains: q } },
          {
            attendees: {
              some: {
                OR: [{ name: { contains: q } }, { email: { contains: q } }],
              },
            },
          },
        ],
      },
    ];
  }

  const meetings = await prisma.meeting.findMany({
    where,
    include: {
      attendees: {
        include: {
          client: {
            select: { id: true, name: true, email: true, company: true },
          },
        },
      },
    },
    orderBy:
      filter === "past" ? { startTime: "desc" } : { startTime: "asc" },
  });

  return NextResponse.json({ meetings });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();

  try {
    const body = await req.json();
    const parsed = createMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid meeting data" },
        { status: 400 }
      );
    }

    const startTime = new Date(parsed.data.startTime);
    const endTime = new Date(
      startTime.getTime() + parsed.data.durationMinutes * 60_000
    );

    // Check conflicts before booking
    if (!parsed.data.ignoreConflicts) {
      const { busy } = await checkCalendarAvailability(
        user.id,
        startTime,
        endTime
      );
      if (busy.length > 0) {
        return NextResponse.json(
          {
            error:
              "This time slot conflicts with an existing meeting on your calendar.",
            conflicts: busy,
          },
          { status: 409 }
        );
      }
    }

    const notifyList = parseEmailList(parsed.data.notifyEmails);

    // Create Google Calendar event with Google Meet link (or simulated link if not connected)
    const { googleEventId, meetLink, isSimulated } =
      await createGoogleMeetEvent({
        userId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        startTime,
        endTime,
        timezone: parsed.data.timezone,
        attendees: notifyList.map((email) => ({ email })),
      });

    const meeting = await prisma.meeting.create({
      data: {
        userId: user.id,
        title: parsed.data.title,
        description: parsed.data.description || null,
        startTime,
        endTime,
        timezone: parsed.data.timezone,
        status: "SCHEDULED",
        googleEventId,
        meetLink,
        notifyEmails: notifyList.length > 0 ? notifyList.join(", ") : null,
        isSimulated,
      },
      include: {
        attendees: true,
      },
    });

    // Send Gmail notification & log in-app notification
    const emailResult = await sendMeetingEmailNotification({
      recipients: notifyList,
      action: "SCHEDULED",
      title: meeting.title,
      description: meeting.description,
      startTime,
      endTime,
      timezone: meeting.timezone,
      meetLink,
    });

    await createInAppNotification({
      userId: user.id,
      type: "SCHEDULED",
      title: `Meeting scheduled: ${meeting.title}`,
      message:
        notifyList.length > 0
          ? emailResult.sent
            ? `Gmail notification sent to ${notifyList.join(", ")}.`
            : emailResult.simulated
            ? `Saved (Gmail demo mode — add GMAIL_USER & GMAIL_APP_PASSWORD in .env to email ${notifyList.join(", ")}).`
            : `Meeting saved, but email failed: ${emailResult.error || "Unknown error"}.`
          : `Google Meet link ready for ${meeting.title}.`,
      link: "/meetings",
    });

    return NextResponse.json({ meeting, emailResult }, { status: 201 });
  } catch (err) {
    console.error("Create meeting error:", err);
    return NextResponse.json(
      { error: "Failed to schedule meeting" },
      { status: 500 }
    );
  }
}
