import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { prisma } from "@/lib/db";
import {
  createSessionCookie,
  ensureDefaultAvailability,
  verifyOAuthStateCookie,
} from "@/lib/auth";
import { encryptToken } from "@/lib/encryption";
import { getOAuth2Client } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      `${appUrl}/settings?error=${encodeURIComponent(error || "oauth_cancelled")}`
    );
  }

  const validState = await verifyOAuthStateCookie(state);
  if (!validState) {
    return NextResponse.redirect(`${appUrl}/settings?error=invalid_state`);
  }

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const { data: profile } = await oauth2.userinfo.get();

    if (!profile.email) {
      return NextResponse.redirect(`${appUrl}/settings?error=missing_email`);
    }

    const existing = await prisma.user.findUnique({
      where: { email: profile.email },
    });

    const refreshTokenEnc = tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : existing?.googleRefreshTokenEnc ?? null;

    const user = await prisma.user.upsert({
      where: { email: profile.email },
      create: {
        email: profile.email,
        name: profile.name || profile.email.split("@")[0],
        avatarUrl: profile.picture ?? null,
        googleRefreshTokenEnc: refreshTokenEnc,
        googleAccessToken: tokens.access_token ?? null,
        tokenExpiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date)
          : null,
        isGoogleConnected: Boolean(refreshTokenEnc),
      },
      update: {
        name: profile.name || existing?.name || profile.email.split("@")[0],
        avatarUrl: profile.picture ?? existing?.avatarUrl ?? null,
        googleRefreshTokenEnc: refreshTokenEnc,
        googleAccessToken: tokens.access_token ?? existing?.googleAccessToken ?? null,
        tokenExpiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date)
          : existing?.tokenExpiresAt ?? null,
        isGoogleConnected: Boolean(refreshTokenEnc),
      },
    });

    await ensureDefaultAvailability(user.id);
    await createSessionCookie(user.id);

    return NextResponse.redirect(`${appUrl}/settings?connected=true`);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(`${appUrl}/settings?error=oauth_failed`);
  }
}
