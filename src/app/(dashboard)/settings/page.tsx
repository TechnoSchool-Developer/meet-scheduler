import {
  ensureDefaultAvailability,
  getCurrentUser,
  isGoogleOAuthConfigured,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  await ensureDefaultAvailability(user.id);
  const { connected, error } = await searchParams;

  const rules = await prisma.availabilityRule.findMany({
    where: { userId: user.id },
    orderBy: { dayOfWeek: "asc" },
  });

  const errorMap: Record<string, string> = {
    google_not_configured:
      "Google OAuth credentials are missing in .env. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    oauth_cancelled: "Google sign-in was cancelled.",
    invalid_state: "Security verification failed. Please try connecting again.",
    oauth_failed: "Failed to connect Google Calendar. Check your OAuth redirect URI and try again.",
  };

  return (
    <SettingsClient
      initialUser={{
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        defaultDuration: user.defaultDuration,
        isGoogleConnected: user.isGoogleConnected,
      }}
      oauthConfigured={isGoogleOAuthConfigured()}
      initialRules={rules.map((r) => ({
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        isActive: r.isActive,
      }))}
      statusMessage={
        connected === "true"
          ? "Google Calendar connected! New meetings will now generate real Google Meet links."
          : null
      }
      errorMessage={error ? errorMap[error] || `OAuth error: ${error}` : null}
    />
  );
}
