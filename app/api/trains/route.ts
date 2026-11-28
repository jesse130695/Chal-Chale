import { NextResponse, type NextRequest } from "next/server";
import { trainsFor } from "@/lib/server/train-source";
import { nearestAlternative, searchTrains } from "@/lib/trains";
import type { ClassCode, Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

const CLASSES: ClassCode[] = ["CC", "EC", "SL", "3A", "2A", "1A"];

/** Matching trains for the trip, with a source tag and the one fare calculation. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { trip?: Partial<Trip> } | null;
  const t = body?.trip;
  // any station code: lexicon cities and stations found through the Rail Core stations search
  const valid = (c?: string) => !!c && /^[A-Z0-9]{1,6}$/.test(c);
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
    const { trains, source, stations, routeMatched, railcoreError, kind, calls } = await trainsFor(trip);
    // where the answer came from, for the ?debug=1 panel (no keys, no personal data)
    const debug = { kind, railcoreError: railcoreError ?? null, railcoreCallsToday: calls ?? null };
    const headers = { "x-train-source": `${kind}${railcoreError ? `; rail core ${railcoreError}` : ""}` };
    if (kind === "none") {
      // neither live nor sample data for this route: said honestly, with the routes that do have data
      return NextResponse.json({ results: [], source, alternative: null, stations: [], noData: true, debug }, { headers });
    }
    const opts = { routeMatched };
    let results = searchTrains(trains, trip, opts);
    // a stated departure window is a preference: if nothing leaves in it, show the day's trains instead
    if (!results.length && trip.timing) results = searchTrains(trains, { ...trip, timing: undefined }, opts);
    const alternative = results.length ? null : nearestAlternative(trains, trip, opts);
    return NextResponse.json({ results, source, alternative, stations: stations ?? [], debug }, { headers });
  } catch {
    return NextResponse.json({ error: "Train data unavailable" }, { status: 503 });
  }
}

/** Warm-up ping when the app loads (removes the cold start before the first real request). */
export async function GET() {
  return new NextResponse(null, { status: 204 });
}
