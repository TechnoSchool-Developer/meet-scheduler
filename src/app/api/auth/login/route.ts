import { NextRequest, NextResponse } from "next/server";
import { createSessionCookie, ensureDefaultAvailability } from "@/lib/auth";
import { prisma } from "@/lib/db";

const DEMO_EMAIL = process.env.ADMIN_EMAIL || "admin@meetflow.app";
const DEMO_PASSWORD = process.env.ADMIN_PASSWORD || "MeetFlow@123";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    if (email !== DEMO_EMAIL.toLowerCase() || password !== DEMO_PASSWORD) {
      return NextResponse.json(
        { error: "Invalid email or password. Use the demo credentials shown below." },
        { status: 401 }
      );
    }

    const user = await prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: "MeetFlow Admin",
        timezone: "Asia/Kolkata",
        defaultDuration: 30,
        isGoogleConnected: false,
      },
      update: {},
    });

    await ensureDefaultAvailability(user.id);
    await createSessionCookie(user.id);

    return NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Failed to sign in. Please try again." },
      { status: 500 }
    );
  }
}
