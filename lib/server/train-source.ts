import "server-only";
import { STATIONS } from "../sample-data";
import type { ClassCode, Train, TrainClass, Trip } from "../types";
import { supabaseAdmin } from "./supabase";

// Train data adapter. TRAIN_SOURCE=sample (default) reads the labelled sample trains from Supabase.
// TRAIN_SOURCE=railcore tries Rail Core first (https://ir.railcore.tech/v1, docs: railcore.tech/docs) and falls back
// to the sample trains if the call fails or returns nothing. Every train carries its source.

export interface TrainSourceResult {
  trains: Train[];
  source: "Sample data" | "Rail Core";
  railcoreError?: string;
  stations?: { code: string; name: string; city: string }[]; // names of stations in the results
  routeMatched?: boolean;
}

interface SampleRow {
  number: string; name: string; runs_on: number[]; from_code: string; to_code: string; departure: string; arrival: string;
  arrival_day_offset: number; platform: string; classes: TrainClass[]; details: Record<string, string>; source: string;
}

export async function sampleTrains(from?: string, to?: string): Promise<Train[]> {
  let q = supabaseAdmin().from("sample_trains").select("number,name,runs_on,from_code,to_code,departure,arrival,arrival_day_offset,platform,classes,details,source");
  if (from) q = q.eq("from_code", from);
  if (to) q = q.eq("to_code", to);
  const { data, error } = await q;
  if (error) throw new Error(`sample_trains: ${error.message}`);
  return (data as SampleRow[]).map((r) => ({
    number: r.number,
    name: r.name,
    shortName: r.details.shortName ?? r.name.toUpperCase(),
    spokenName: r.details.spokenName ?? r.name,
    selectName: r.details.selectName || undefined,
    runsOn: r.runs_on,
    runsLabel: r.details.runsLabel ?? "",
    from: r.from_code,
    to: r.to_code,
    departure: r.departure.slice(0, 5),
    arrival: r.arrival.slice(0, 5),
    arrivalDayOffset: r.arrival_day_offset,
    platform: r.platform,
    speedLabel: r.details.speedLabel || undefined,
    primaryClass: (r.details.primaryClass as ClassCode) ?? r.classes[0].code,
    cateringMeals: r.details.cateringMeals || undefined,
    classes: r.classes,
    source: "Sample data",
  }));
}

// ---------------------------------------------------------------- Rail Core

interface RailCoreTrain {
  train_number: string;
  from_station_code: string;
  to_station_code: string;
  train_name: string;
  extended_train_name?: string;
  departure_time: string;
  arrival_time: string;
  duration_minutes: number;
  classes?: string[];
  running_days?: (string | number | boolean)[];
  has_pantry?: boolean | null;
  availability_summary?: { class_code: string; status?: string; text?: string; fare?: number | null }[];
}

const CLASS_LABELS: Record<string, [string, string]> = {
  CC: ["CC (Chair Car)", "AC Chair Car"], EC: ["EC (Executive Chair)", "Executive Chair Car"], "3A": ["3A (3rd AC Tier)", "3rd AC Tier"],
  "2A": ["2A (2nd AC Tier)", "2nd AC Tier"], "1A": ["1A (First AC)", "First AC"], SL: ["SL (Sleeper)", "Sleeper"],
};
const DAY_INDEX: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

function parseRunningDays(days: RailCoreTrain["running_days"]): number[] {
  if (!days || !days.length) return [0, 1, 2, 3, 4, 5, 6];
  if (typeof days[0] === "boolean") return days.map((d, i) => (d ? i : -1)).filter((i) => i >= 0);
  if (typeof days[0] === "number") return (days as number[]).map((d) => d % 7);
  return (days as string[]).map((d) => DAY_INDEX[String(d).slice(0, 3).toUpperCase()]).filter((d) => d !== undefined);
}

/** "AVAILABLE-0929" → AVL 929; "GNWL13/WL9" → WL 9 (current position); "RAC 12" → RAC 12. null when not bookable. */
export function statusOf(text?: string, status?: string): TrainClass["status"] | null {
  const t = `${status ?? ""} ${text ?? ""}`.toUpperCase();
  if (/CANCEL|NOT AVAILABLE|REGRET|DEPARTED|NOSEAT|NO SEAT/.test(t)) return null;
  const last = (re: RegExp) => { const all = [...(text ?? "").toUpperCase().matchAll(re)]; return all.length ? Number(all[all.length - 1][1]) : 0; };
  if (t.includes("RAC")) return { kind: "RAC", count: last(/RAC\s*(\d+)/g) };
  if (t.includes("WL") || t.includes("WAIT")) return { kind: "WL", count: last(/WL\s*(\d+)/g) };
  if (t.includes("AVAIL")) return { kind: "AVL", count: last(/(\d+)/g) };
  return null;
}

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function runsLabelOf(days: number[]): string {
  const set = [...new Set(days)].sort();
  if (set.length === 7) return "Daily";
  if (set.length === 6) return `Daily except ${DAY_SHORT[[0, 1, 2, 3, 4, 5, 6].find((d) => !set.includes(d))!]}`;
  return set.map((d) => DAY_SHORT[d]).join(", ");
}

// Same route and date within 10 minutes (a prefetch while speaking, then the turn, a repeat): one Rail Core call.
// Rail Core allows 100 calls a day on this key, so repeats never spend quota.
const rcCache = new Map<string, { at: number; body: unknown }>();

async function railcoreTrains(trip: Trip, stations: Map<string, { code: string; name: string; city: string }>): Promise<Train[]> {
  const key = process.env.RAILCORE_API_KEY;
  const base = process.env.RAILCORE_BASE_URL || "https://ir.railcore.tech/v1";
  if (!key) throw new Error("RAILCORE_API_KEY not set");
  const url = new URL(`${base}/routes/trains`);
  url.searchParams.set("from", trip.from!);
  url.searchParams.set("to", trip.to!);
  url.searchParams.set("date", trip.date!);
  url.searchParams.set("quota", "GN");
  url.searchParams.set("match", "city"); // "Delhi" covers New Delhi, Delhi Jn, Hazrat Nizamuddin and Anand Vihar
  type Body = { success?: boolean; data?: { trains?: RailCoreTrain[] }; error?: { code?: string } } | null;
  const cacheKey = url.toString();
  const hit = rcCache.get(cacheKey);
  let body: Body;
  if (hit && Date.now() - hit.at < 600_000) body = hit.body as Body;
  else {
    const res = await fetch(url, { headers: { "X-RailCore-Key": key, Accept: "application/json" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    body = (await res.json().catch(() => null)) as Body;
    if (!res.ok || !body?.success) throw new Error(`Rail Core ${res.status} ${body?.error?.code ?? ""}`.trim());
    rcCache.set(cacheKey, { at: Date.now(), body });
    if (rcCache.size > 200) rcCache.delete(rcCache.keys().next().value!);
  }
  if (!body?.success) throw new Error("Rail Core");
  const trains = body.data?.trains ?? [];
  const out: Train[] = [];
  const cityOf = (code: string) => STATIONS.find((s) => s.code === code)?.city;
  for (const t of trains) {
    const tt = t as RailCoreTrain & { from_station_name?: string; to_station_name?: string };
    if (tt.from_station_code) stations.set(tt.from_station_code, { code: tt.from_station_code, name: tidy(tt.from_station_name ?? tt.from_station_code), city: cityOf(trip.from!) ?? tidy(tt.from_station_name ?? "") });
    if (tt.to_station_code) stations.set(tt.to_station_code, { code: tt.to_station_code, name: tidy(tt.to_station_name ?? tt.to_station_code), city: cityOf(trip.to!) ?? tidy(tt.to_station_name ?? "") });
    const classes: TrainClass[] = [];
    let updatedAt: string | undefined;
    for (const a of (t.availability_summary ?? []) as (NonNullable<RailCoreTrain["availability_summary"]>[number] & { last_updated_at?: string })[]) {
      if (!a.fare || !CLASS_LABELS[a.class_code]) continue; // only classes with a fare can be shown honestly
      const st = statusOf(a.text, a.status);
      if (!st) continue; // cancelled or not bookable
      const [label, longLabel] = CLASS_LABELS[a.class_code];
      if (a.last_updated_at && (!updatedAt || a.last_updated_at > updatedAt)) updatedAt = a.last_updated_at;
      classes.push({
        code: a.class_code as ClassCode, label, longLabel,
        base: Math.round(a.fare), catering: 0, surcharge: 0, // Rail Core returns a total fare only
        status: st,
        seats: [{ id: "AUTO", coach: "", number: 0, position: "Auto-allotted" }], // Rail Core does not allocate seats
      });
    }
    if (!classes.length) continue;
    const depMin = Number(t.departure_time.slice(0, 2)) * 60 + Number(t.departure_time.slice(3, 5));
    const arrMin = Number(t.arrival_time.slice(0, 2)) * 60 + Number(t.arrival_time.slice(3, 5));
    const offset = Math.max(0, Math.round((depMin + t.duration_minutes - arrMin) / 1440));
    const runsOn = parseRunningDays(t.running_days);
    out.push({
      number: t.train_number,
      name: t.extended_train_name || t.train_name,
      shortName: (t.train_name || t.extended_train_name || "").toUpperCase(),
      spokenName: t.extended_train_name || t.train_name,
      runsOn,
      runsLabel: runsLabelOf(runsOn),
      updatedAt,
      from: t.from_station_code || trip.from!,
      to: t.to_station_code || trip.to!,
      departure: t.departure_time.slice(0, 5),
      arrival: t.arrival_time.slice(0, 5),
      arrivalDayOffset: offset,
      platform: "",
      // shown when no class is asked for: the everyday class first (CC on chair-car trains, 3A on sleepers)
      primaryClass: (["CC", "3A", "2A", "SL", "EC", "1A"] as ClassCode[]).find((c) => classes.some((x) => x.code === c)) ?? classes[0].code,
      classes,
      source: "Rail Core",
    });
  }
  return out;
}

function tidy(name: string): string {
  // "VARANASI JUNCTION" → "Varanasi Jn"; already tidy names are kept
  const n = name.trim().replace(/\.$/, "");
  const t = n === n.toUpperCase() ? n.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : n;
  return t.replace(/\bJunction\b/, "Jn").replace(/\bJn\.?/, "Jn");
}

/** Sample trains only exist for the sample routes; a failure to read them never hides Rail Core's answer. */
async function sampleSafe(from?: string, to?: string): Promise<Train[]> {
  try {
    return await sampleTrains(from, to);
  } catch {
    return [];
  }
}

export async function trainsFor(trip: Trip): Promise<TrainSourceResult> {
  if ((process.env.TRAIN_SOURCE ?? "sample") === "railcore" && trip.from && trip.to && trip.date) {
    const stations = new Map<string, { code: string; name: string; city: string }>();
    try {
      const trains = await railcoreTrains(trip, stations);
      if (trains.length) return { trains, source: "Rail Core", stations: [...stations.values()], routeMatched: true };
      console.warn("[trains] Rail Core returned no trains; labelled sample data used");
      return { trains: await sampleSafe(trip.from, trip.to), source: "Sample data", railcoreError: "empty" };
    } catch (e) {
      // labelled sample data where the route has it (PRD fallback)
      const msg = (e as Error).message.slice(0, 80);
      console.warn(`[trains] Rail Core unavailable (${msg}); labelled sample data used`);
      return { trains: await sampleSafe(trip.from, trip.to), source: "Sample data", railcoreError: msg };
    }
  }
  return { trains: await sampleTrains(trip.from, trip.to), source: "Sample data" };
}
