import { NextRequest, NextResponse } from "next/server";
import {
  ensureDefaultAvailability,
  getCurrentUser,
  isGoogleOAuthConfigured,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { settingsSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  await ensureDefaultAvailability(user.id);

  const rules = await prisma.availabilityRule.findMany({
    where: { userId: user.id },
    orderBy: { dayOfWeek: "asc" },
  });

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
      defaultDuration: user.defaultDuration,
      isGoogleConnected: user.isGoogleConnected,
    },
    oauthConfigured: isGoogleOAuthConfigured(),
    availabilityRules: rules,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();

  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    if (
      parsed.data.name !== undefined ||
      parsed.data.timezone !== undefined ||
      parsed.data.defaultDuration !== undefined
    ) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(parsed.data.name !== undefined && { name: parsed.data.name }),
          ...(parsed.data.timezone !== undefined && {
            timezone: parsed.data.timezone,
          }),
          ...(parsed.data.defaultDuration !== undefined && {
            defaultDuration: parsed.data.defaultDuration,
          }),
        },
      });
    }

    if (parsed.data.availabilityRules) {
      for (const rule of parsed.data.availabilityRules) {
        await prisma.availabilityRule.upsert({
          where: {
            userId_dayOfWeek: {
              userId: user.id,
              dayOfWeek: rule.dayOfWeek,
            },
          },
          create: {
            userId: user.id,
            dayOfWeek: rule.dayOfWeek,
            startTime: rule.startTime,
            endTime: rule.endTime,
            isActive: rule.isActive,
          },
          update: {
            startTime: rule.startTime,
            endTime: rule.endTime,
            isActive: rule.isActive,
          },
        });
      }
    }

    const updatedUser = await prisma.user.findUnique({ where: { id: user.id } });
    const rules = await prisma.availabilityRule.findMany({
      where: { userId: user.id },
      orderBy: { dayOfWeek: "asc" },
    });

    return NextResponse.json({
      user: {
        id: updatedUser!.id,
        email: updatedUser!.email,
        name: updatedUser!.name,
        avatarUrl: updatedUser!.avatarUrl,
        timezone: updatedUser!.timezone,
        defaultDuration: updatedUser!.defaultDuration,
        isGoogleConnected: updatedUser!.isGoogleConnected,
      },
      availabilityRules: rules,
    });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}
