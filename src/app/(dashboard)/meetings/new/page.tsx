import { getCurrentUser } from "@/lib/auth";
import { ScheduleMeetingForm } from "@/components/ScheduleMeetingForm";

export const dynamic = "force-dynamic";

export default async function NewMeetingPage() {
  const user = await getCurrentUser();

  return (
    <ScheduleMeetingForm
      defaultTimezone={user.timezone}
      defaultDuration={user.defaultDuration}
      isGoogleConnected={user.isGoogleConnected}
    />
  );
}
