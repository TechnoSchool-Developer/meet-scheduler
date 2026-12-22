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

    const notifyList = parseEmailList(parsed.data.notifyEmails);
    const hasPersonSlots =
      Array.isArray(parsed.data.personSlots) &&
      parsed.data.personSlots.length > 0;
    const isSeparateMode =
      Boolean(parsed.data.separateMeetings) &&
      (hasPersonSlots || notifyList.length > 1);

    // Check conflicts before booking (skipped in separate-per-person mode so custom/same time slots are allowed)
    if (!parsed.data.ignoreConflicts && !isSeparateMode) {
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

    if (isSeparateMode) {
      const slots: { email: string; start: Date; end: Date }[] = hasPersonSlots
        ? parsed.data.personSlots!.map((s) => {
            const st = new Date(s.startTime);
            return {
              email: s.email.trim().toLowerCase(),
              start: st,
              end: new Date(st.getTime() + parsed.data.durationMinutes * 60_000),
            };
          })
        : notifyList.map((email) => ({
            email,
            start: startTime,
            end: endTime,
          }));

      const useSameLink = Boolean(parsed.data.useSameLink);
      let sharedMeetLink: string | null = null;
      let sharedIsSimulated = false;

      const createdMeetings = [];
      let sentCount = 0;
      let simulatedCount = 0;

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const label = slot.email.split("@")[0];
        const meetingTitle = `${parsed.data.title} (${label})`;

        let googleEventId: string | null = null;
        let meetLink: string;
        let isSimulated: boolean;

        if (useSameLink && sharedMeetLink) {
          // Reuse the exact same Meet link for subsequent people at their own time
          const descriptionWithLink = parsed.data.description
            ? `${parsed.data.description}\n\nGoogle Meet Link: ${sharedMeetLink}`
            : `Google Meet Link: ${sharedMeetLink}`;

          const calResult = await createGoogleMeetEvent({
            userId: user.id,
            title: meetingTitle,
            description: descriptionWithLink,
            startTime: slot.start,
            endTime: slot.end,
            timezone: parsed.data.timezone,
            attendees: [{ email: slot.email }],
          });
          googleEventId = calResult.googleEventId;
          meetLink = sharedMeetLink;
          isSimulated = sharedIsSimulated;
        } else {
          const calResult = await createGoogleMeetEvent({
            userId: user.id,
            title: meetingTitle,
            description: parsed.data.description,
            startTime: slot.start,
            endTime: slot.end,
            timezone: parsed.data.timezone,
            attendees: [{ email: slot.email }],
          });
          googleEventId = calResult.googleEventId;
          meetLink = calResult.meetLink;
          isSimulated = calResult.isSimulated;
          if (useSameLink && !sharedMeetLink) {
            sharedMeetLink = meetLink;
            sharedIsSimulated = isSimulated;
          }
        }

        const meeting = await prisma.meeting.create({
          data: {
            userId: user.id,
            title: meetingTitle,
            description: parsed.data.description || null,
            startTime: slot.start,
            endTime: slot.end,
            timezone: parsed.data.timezone,
            status: "SCHEDULED",
            googleEventId,
            meetLink,
            notifyEmails: slot.email,
            isSimulated,
          },
          include: {
            attendees: true,
          },
        });

        const emailResult = await sendMeetingEmailNotification({
          recipients: [slot.email],
          action: "SCHEDULED",
          title: meeting.title,
          description: meeting.description,
          startTime: slot.start,
          endTime: slot.end,
          timezone: meeting.timezone,
          meetLink,
        });

        if (emailResult.sent) sentCount += 1;
        if (emailResult.simulated) simulatedCount += 1;

        createdMeetings.push(meeting);
      }

      await createInAppNotification({
        userId: user.id,
        type: "SCHEDULED",
        title: `${createdMeetings.length} separate meeting${createdMeetings.length === 1 ? "" : "s"} scheduled`,
        message:
          sentCount > 0
            ? `Gmail notifications sent to ${sentCount}/${slots.length} recipients${useSameLink ? " (shared Meet link)" : ""}.`
            : simulatedCount > 0
            ? `${createdMeetings.length} meetings saved (Gmail demo mode).`
            : `${createdMeetings.length} meetings created for ${parsed.data.title}.`,
        link: "/meetings",
      });

      return NextResponse.json(
        { meeting: createdMeetings[0], meetings: createdMeetings },
        { status: 201 }
      );
    }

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
