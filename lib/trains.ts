import { durationLabel, durationMinutes, minutesOf, addDays, weekdayOf } from "./format";
import { station } from "./sample-data";
import type { ClassCode, Fare, Train, TrainClass, Trip } from "./types";

/** The one fare calculation used by every screen, every spoken line and the saved booking. */
export function fareFor(train: Train, classCode: ClassCode, passengers = 1): Fare {
  const c = classOf(train, classCode);
  const perPassenger = c.base + c.catering + c.surcharge; // convenience fee shown as a simulated waiver (0)
  return {
    base: c.base,
    catering: c.catering,
    surcharge: c.surcharge,
    convenience: 0,
    perPassenger,
    passengers,
    total: perPassenger * passengers,
  };
}

export function classOf(train: Train, classCode: ClassCode): TrainClass {
  const c = train.classes.find((x) => x.code === classCode);
  if (!c) throw new Error(`Class ${classCode} not on ${train.number}`);
  return c;
}

export function trainDuration(t: Pick<Train, "departure" | "arrival" | "arrivalDayOffset">): number {
  return durationMinutes(t.departure, t.arrival, t.arrivalDayOffset);
}

export function isOvernight(t: Train): boolean {
  return t.arrivalDayOffset > 0 && minutesOf(t.departure) >= 19 * 60;
}

export type Badge = { kind: "fastest" | "overnight" | "duration"; label: string };

export interface TrainResult {
  train: Train;
  classCode: ClassCode; // class shown on the card
  fare: Fare;
  durationMin: number;
  badge: Badge;
  reason: { kind: "recommended" | "overnight" | "info"; text: string };
  recommended: boolean;
}

const STATUS_RANK = { AVL: 0, RAC: 1, WL: 2 } as const;

export function runsOnDate(t: Train, isoDate: string): boolean {
  return t.runsOn.includes(weekdayOf(isoDate));
}

/** Filter by hard constraints (route, date, class), rank by fit, build reasons only from each train's own fields. */
export function searchTrains(trains: Train[], trip: Trip, opts: { routeMatched?: boolean } = {}): TrainResult[] {
  if (!trip.from || !trip.to || !trip.date) return [];
  const timingWindow: Record<string, [number, number]> = {
    morning: [4 * 60, 12 * 60],
    afternoon: [12 * 60, 17 * 60],
    evening: [16 * 60, 21 * 60],
    night: [19 * 60, 24 * 60],
  };
  const matches = trains.filter(
    (t) =>
      // Rail Core results are already matched to the route by city (all Delhi stations for "Delhi")
      (opts.routeMatched || (t.from === trip.from && t.to === trip.to)) &&
      runsOnDate(t, trip.date!) &&
      (!trip.classCode || t.classes.some((c) => c.code === trip.classCode)) &&
      (!trip.timing ||
        (minutesOf(t.departure) >= timingWindow[trip.timing][0] && minutesOf(t.departure) < timingWindow[trip.timing][1])),
  );
  if (matches.length === 0) return [];

  const withMeta = matches.map((t) => {
    const classCode = trip.classCode ?? t.primaryClass;
    return { t, classCode, dur: trainDuration(t), cls: classOf(t, classCode) };
  });
  const byDuration = [...withMeta].sort((a, b) => a.dur - b.dur);
  const fastest = byDuration[0];

  // Second slot: the best overnight option (seat status, then fare), so the traveller gets a day and a night choice.
  const overnight = withMeta
    .filter((m) => m !== fastest && isOvernight(m.t))
    .sort((a, b) => STATUS_RANK[a.cls.status.kind] - STATUS_RANK[b.cls.status.kind] || fareFor(a.t, a.classCode).perPassenger - fareFor(b.t, b.classCode).perPassenger)[0];

  const ordered = [fastest, ...(overnight ? [overnight] : []), ...byDuration.filter((m) => m !== fastest && m !== overnight)];

  return ordered.map((m, i) => {
    const fare = fareFor(m.t, m.classCode, trip.passengers || 1);
    const isFastest = m === fastest;
    const night = isOvernight(m.t);
    const badge: Badge = isFastest
      ? { kind: "fastest", label: `Fastest • ${durationLabel(m.dur)}` }
      : night
        ? { kind: "overnight", label: `Overnight • ${durationLabel(m.dur)}` }
        : { kind: "duration", label: durationLabel(m.dur) };
    let reason: TrainResult["reason"];
    if (isFastest) {
      const meals = m.cls.catering > 0 ? mealPhrase(m.t) : "";
      reason = {
        kind: "recommended",
        text: matches.length > 1
          ? `Recommended: Fastest of the trains shown${meals ? `, and ${meals} is included` : ""}.`
          : `Recommended: The only train that matches${meals ? `, and ${meals} is included` : ""}.`,
      };
    } else if (night) {
      reason = { kind: "overnight", text: `Best for peaceful sleep. Save hotel costs and wake up fresh in ${cityShort(m.t.to)}.` };
    } else {
      reason = {
        kind: "info",
        text: `Leaves at ${m.t.departure}${m.cls.catering > 0 ? `, ${mealPhrase(m.t)} included` : ""}.`,
      };
    }
    return { train: m.t, classCode: m.classCode, fare, durationMin: m.dur, badge, reason, recommended: i === 0 };
  });
}

function mealPhrase(t: Train): string {
  const dep = minutesOf(t.departure);
  if (dep < 11 * 60) return "breakfast";
  if (dep < 15 * 60) return "lunch";
  return "dinner";
}

export function cityShort(code: string): string {
  return station(code).city;
}

/** For "No trains match": the nearest date (within a week) or class that does work, with the reason. */
export function nearestAlternative(
  trains: Train[],
  trip: Trip,
  opts: { routeMatched?: boolean } = {},
): { kind: "date"; date: string; reason: string } | { kind: "class"; classCode: ClassCode; reason: string } | null {
  if (!trip.from || !trip.to || !trip.date) return null;
  const onRoute = opts.routeMatched ? trains : trains.filter((t) => t.from === trip.from && t.to === trip.to);
  if (onRoute.length === 0) return null;
  if (trip.classCode) {
    for (let d = 1; d <= 7; d++) {
      for (const sign of [1, -1]) {
        const date = addDays(trip.date, d * sign);
        if (date < todayFloor()) continue;
        if (searchTrains(trains, { ...trip, date }, opts).length > 0) {
          return { kind: "date", date, reason: `No ${trip.classCode} train runs on that day in the sample data.` };
        }
      }
    }
    const other = onRoute.find((t) => runsOnDate(t, trip.date!));
    if (other) return { kind: "class", classCode: other.primaryClass, reason: `${trip.classCode} is not offered on that day.` };
  }
  for (let d = 1; d <= 7; d++) {
    const date = addDays(trip.date, d);
    if (searchTrains(trains, { ...trip, date, timing: undefined }, opts).length > 0) {
      return { kind: "date", date, reason: "No train runs on that day in the sample data." };
    }
  }
  return null;
}

function todayFloor(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

/** City searches cover every station of the city (match=city): the route shows "Delhi (all)" for these. */
const CITY_HUBS: Record<string, string> = { NDLS: "Delhi", CSMT: "Mumbai" };

/** One route label for every screen: "Delhi (all)" for a whole-city search, else the station code. */
export function routeCode(code: string): string {
  return CITY_HUBS[code] ? `${CITY_HUBS[code]} (all)` : code;
}

/** Longer form for the results route line: "Delhi (all)" or "Aligarh Jn (ALJN)". */
export function routeName(code: string, source: string = "Rail Core"): string {
  // the labelled sample data has one station per city, so "(all)" only for live whole-city results
  return CITY_HUBS[code] && source === "Rail Core" ? `${CITY_HUBS[code]} (all)` : `${station(code).name} (${code})`;
}
