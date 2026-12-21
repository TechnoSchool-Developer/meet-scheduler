import { NextResponse } from "next/server";
import { createOAuthStateCookie, isGoogleOAuthConfigured } from "@/lib/auth";
import { getOAuth2Client, GOOGLE_OAUTH_SCOPES } from "@/lib/google-calendar";

export async function GET() {
  if (!isGoogleOAuthConfigured()) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    return NextResponse.redirect(
      `${appUrl}/settings?error=google_not_configured`
    );
  }

  const state = await createOAuthStateCookie();
  const oauth2Client = getOAuth2Client();

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_OAUTH_SCOPES,
    state,
    include_granted_scopes: true,
  });

  return NextResponse.redirect(authUrl);
}
