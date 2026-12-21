import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST() {
  const user = await getCurrentUser();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      googleRefreshTokenEnc: null,
      googleAccessToken: null,
      tokenExpiresAt: null,
      isGoogleConnected: false,
    },
  });
  return NextResponse.json({ ok: true });
}
