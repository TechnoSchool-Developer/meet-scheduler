import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkCalendarAvailability } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const timeMinParam = req.nextUrl.searchParams.get("timeMin");
  const timeMaxParam = req.nextUrl.searchParams.get("timeMax");
  const excludeMeetingId =
    req.nextUrl.searchParams.get("excludeMeetingId") || undefined;

  if (!timeMinParam || !timeMaxParam) {
    return NextResponse.json(
      { error: "timeMin and timeMax query params are required" },
      { status: 400 }
    );
  }

  const timeMin = new Date(timeMinParam);
  const timeMax = new Date(timeMaxParam);

  if (Number.isNaN(timeMin.getTime()) || Number.isNaN(timeMax.getTime())) {
    return NextResponse.json(
      { error: "Invalid timeMin or timeMax date" },
      { status: 400 }
    );
  }

  const result = await checkCalendarAvailability(
    user.id,
    timeMin,
    timeMax,
    excludeMeetingId
  );

  return NextResponse.json(result);
}
