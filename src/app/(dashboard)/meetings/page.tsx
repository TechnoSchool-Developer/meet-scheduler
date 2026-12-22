import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MeetingsListClient } from "@/components/MeetingsListClient";

export const dynamic = "force-dynamic";

export default async function MeetingsPage() {
  const user = await getCurrentUser();
  const meetings = await prisma.meeting.findMany({
    where: { userId: user.id },
    include: { attendees: true },
    orderBy: { startTime: "asc" },
  });

  return (
    <MeetingsListClient
      initialMeetings={meetings.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        startTime: m.startTime.toISOString(),
        endTime: m.endTime.toISOString(),
        timezone: m.timezone,
        status: m.status,
        meetLink: m.meetLink,
        notifyEmails: m.notifyEmails,
        isSimulated: m.isSimulated,
        attendees: m.attendees.map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
        })),
      }))}
    />
  );
}
