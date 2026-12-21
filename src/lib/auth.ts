import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

const SESSION_COOKIE = "meetflow_session";
const STATE_COOKIE = "meetflow_oauth_state";

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || "meetflow-local-dev-secret";
}

function signValue(value: string): string {
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("base64url");
  return `${value}.${sig}`;
}

function verifyValue(signed: string): string | null {
  const lastDot = signed.lastIndexOf(".");
  if (lastDot === -1) return null;
  const value = signed.slice(0, lastDot);
  const sig = signed.slice(lastDot + 1);
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return value;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
}

export async function createSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, signValue(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function createOAuthStateCookie(): Promise<string> {
  const state = crypto.randomBytes(16).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 min
  });
  return state;
}

export async function verifyOAuthStateCookie(state: string | null): Promise<boolean> {
  if (!state) return false;
  const cookieStore = await cookies();
  const stored = cookieStore.get(STATE_COOKIE)?.value;
  cookieStore.delete(STATE_COOKIE);
  if (!stored) return false;
  return stored === state;
}

const DEFAULT_AVAILABILITY = [
  { dayOfWeek: 0, startTime: "09:00", endTime: "18:00", isActive: false },
  { dayOfWeek: 1, startTime: "09:00", endTime: "18:00", isActive: true },
  { dayOfWeek: 2, startTime: "09:00", endTime: "18:00", isActive: true },
  { dayOfWeek: 3, startTime: "09:00", endTime: "18:00", isActive: true },
  { dayOfWeek: 4, startTime: "09:00", endTime: "18:00", isActive: true },
  { dayOfWeek: 5, startTime: "09:00", endTime: "18:00", isActive: true },
  { dayOfWeek: 6, startTime: "10:00", endTime: "14:00", isActive: false },
];

export async function ensureDefaultAvailability(userId: string): Promise<void> {
  const existing = await prisma.availabilityRule.count({ where: { userId } });
  if (existing > 0) return;
  for (const rule of DEFAULT_AVAILABILITY) {
    await prisma.availabilityRule.upsert({
      where: {
        userId_dayOfWeek: {
          userId,
          dayOfWeek: rule.dayOfWeek,
        },
      },
      create: { ...rule, userId },
      update: {},
    });
  }
}

export async function getOrCreateLocalHost() {
  const email = "host@local.workspace";
  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: "Host Workspace",
      timezone: "Asia/Kolkata",
      defaultDuration: 30,
      isGoogleConnected: false,
    },
    update: {},
  });
  await ensureDefaultAvailability(user.id);
  return user;
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (raw) {
    const userId = verifyValue(raw);
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user) return user;
    }
  }
  // Fallback to local host workspace so the app works immediately without mandatory OAuth setup
  return getOrCreateLocalHost();
}
