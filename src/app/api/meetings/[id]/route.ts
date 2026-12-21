import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  cancelGoogleMeetEvent,
  updateGoogleMeetEvent,
} from "@/lib/google-calendar";
import {
  createInAppNotification,
  parseEmailList,
  sendMeetingEmailNotification,
} from "@/lib/notifications";
import { updateMeetingSchema } from "@/lib/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { id } = await context.params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, userId: user.id },
    include: {
      attendees: {
        include: {
          client: {
            select: { id: true, name: true, email: true, company: true },
          },
        },
      },
    },
  });

  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  return NextResponse.json({ meeting });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { id } = await context.params;

  const existing = await prisma.meeting.findFirst({
    where: { id, userId: user.id },
    include: { attendees: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update data" },
        { status: 400 }
      );
    }

    const startTime = parsed.data.startTime
      ? new Date(parsed.data.startTime)
      : existing.startTime;

    const currentDuration = Math.max(
      10,
      Math.round(
        (existing.endTime.getTime() - existing.startTime.getTime()) / 60_000
      )
    );
    const durationMinutes = parsed.data.durationMinutes ?? currentDuration;
    const endTime = new Date(startTime.getTime() + durationMinutes * 60_000);
    const title = parsed.data.title ?? existing.title;
    const description =
      parsed.data.description !== undefined
        ? parsed.data.description
        : existing.description;
    const timezone = parsed.data.timezone ?? existing.timezone;
    const status = parsed.data.status ?? existing.status;

    if (status === "CANCELLED" && existing.status !== "CANCELLED") {
      await cancelGoogleMeetEvent({
        userId: user.id,
        googleEventId: existing.googleEventId,
      });
    } else if (existing.googleEventId && status !== "CANCELLED") {
      try {
        await updateGoogleMeetEvent({
          userId: user.id,
          googleEventId: existing.googleEventId,
          title,
          description,
          startTime,
          endTime,
          timezone,
          attendees: existing.attendees.map((a) => ({
            email: a.email,
            name: a.name,
          })),
        });
      } catch (err) {
        console.error("Failed to sync updated meeting to Google Calendar:", err);
      }
    }

    const updated = await prisma.meeting.update({
      where: { id },
      data: {
        title,
        description,
        startTime,
        endTime,
        timezone,
        status,
      },
      include: { attendees: true },
    });

    const recipients = parseEmailList(existing.notifyEmails);
    if (status === "CANCELLED" && existing.status !== "CANCELLED") {
      await sendMeetingEmailNotification({
        recipients,
        action: "CANCELLED",
        title: updated.title,
        description: updated.description,
        startTime: updated.startTime,
        endTime: updated.endTime,
        timezone: updated.timezone,
        meetLink: updated.meetLink,
      });
      await createInAppNotification({
        userId: user.id,
        type: "CANCELLED",
        title: `Meeting cancelled: ${updated.title}`,
        message:
          recipients.length > 0
            ? `Cancellation notice processed for ${recipients.join(", ")}.`
            : "This meeting has been cancelled.",
        link: "/meetings",
      });
    } else if (
      parsed.data.startTime !== undefined ||
      parsed.data.durationMinutes !== undefined
    ) {
      await sendMeetingEmailNotification({
        recipients,
        action: "RESCHEDULED",
        title: updated.title,
        description: updated.description,
        startTime: updated.startTime,
        endTime: updated.endTime,
        timezone: updated.timezone,
        meetLink: updated.meetLink,
      });
      await createInAppNotification({
        userId: user.id,
        type: "RESCHEDULED",
        title: `Meeting rescheduled: ${updated.title}`,
        message:
          recipients.length > 0
            ? `Reschedule notice processed for ${recipients.join(", ")}.`
            : "Meeting time has been updated.",
        link: "/meetings",
      });
    }

    return NextResponse.json({ meeting: updated });
  } catch (err) {
    console.error("Update meeting error:", err);
    return NextResponse.json(
      { error: "Failed to update meeting" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { id } = await context.params;

  const existing = await prisma.meeting.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  if (existing.status !== "CANCELLED") {
    await cancelGoogleMeetEvent({
      userId: user.id,
      googleEventId: existing.googleEventId,
    });
  }

  const updated = await prisma.meeting.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  const recipients = parseEmailList(existing.notifyEmails);
  await sendMeetingEmailNotification({
    recipients,
    action: "CANCELLED",
    title: updated.title,
    description: updated.description,
    startTime: updated.startTime,
    endTime: updated.endTime,
    timezone: updated.timezone,
    meetLink: updated.meetLink,
  });

  await createInAppNotification({
    userId: user.id,
    type: "CANCELLED",
    title: `Meeting cancelled: ${updated.title}`,
    message:
      recipients.length > 0
        ? `Cancellation notice processed for ${recipients.join(", ")}.`
        : "This meeting has been cancelled.",
    link: "/meetings",
  });

  return NextResponse.json({ meeting: updated });
}
