import { NextResponse, type NextRequest } from "next/server";
import { trainsFor } from "@/lib/server/train-source";
import { nearestAlternative, searchTrains } from "@/lib/trains";
import { STATIONS } from "@/lib/sample-data";
import type { ClassCode, Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

const CLASSES: ClassCode[] = ["CC", "EC", "SL", "3A", "2A", "1A"];

/** Matching trains for the trip, with a source tag and the one fare calculation. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { trip?: Partial<Trip> } | null;
  const t = body?.trip;
  const valid = (c?: string) => !!c && STATIONS.some((s) => s.code === c);
  if (!t || !valid(t.from) || !valid(t.to) || !/^\d{4}-\d{2}-\d{2}$/.test(t.date ?? "")) {
    return NextResponse.json({ error: "from, to and date are required" }, { status: 400 });
  }
  const trip: Trip = {
    from: t.from,
    to: t.to,
    date: t.date,
    classCode: t.classCode && CLASSES.includes(t.classCode) ? t.classCode : undefined,
    timing: t.timing && ["morning", "afternoon", "evening", "night"].includes(t.timing) ? t.timing : undefined,
    passengers: Math.max(1, Math.min(6, Number(t.passengers) || 1)),
    quota: "GN",
  };
  try {
    const { trains, source } = await trainsFor(trip);
    let results = searchTrains(trains, trip);
    // a stated departure window is a preference: if nothing leaves in it, show the day's trains instead
    if (!results.length && trip.timing) results = searchTrains(trains, { ...trip, timing: undefined });
    const alternative = results.length ? null : nearestAlternative(trains, trip);
    return NextResponse.json({ results, source, alternative });
  } catch {
    return NextResponse.json({ error: "Train data unavailable" }, { status: 503 });
  }
}
