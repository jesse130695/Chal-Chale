import "server-only";
import { after } from "next/server";
import { STATIONS } from "../sample-data";
import type { ClassCode, Train, TrainClass, Trip } from "../types";
import { supabaseAdmin } from "./supabase";
import { EXTRA_SAMPLE_TRAINS } from "./sample-extra";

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

// ---------------------------------------------------------------- Rail Core: calls, cache and daily budget
// Rail Core allows 100 calls a day on this key. Every successful answer is cached in Supabase Storage per route and
// date for 6 hours (and in memory for 10 minutes). Calls are counted per IST day; from 90 onwards only the cache or
// sample data is used until midnight IST. One search makes at most one Rail Core call (one retry on a timeout).

type RcBody = { success?: boolean; data?: { trains?: RailCoreTrain[] }; error?: { code?: string; message?: string } } | null;
const mem = new Map<string, { at: number; body: RcBody }>();
const BUCKET = "rail-cache";
const CACHE_MS = 6 * 3600 * 1000;
export const DAILY_BUDGET = 90;
let bucketReady = false;

// tests against a local Rail Core stand-in keep their own cache and counter
const NS = () => (!process.env.RAILCORE_BASE_URL || process.env.RAILCORE_BASE_URL.includes("railcore.tech") ? "" : "test/");
const istDay = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

async function ensureBucket() {
  if (bucketReady) return;
  try { await supabaseAdmin().storage.createBucket(BUCKET, { public: false }); } catch { /* exists */ }
  bucketReady = true;
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    await ensureBucket();
    const { data } = await supabaseAdmin().storage.from(BUCKET).download(path);
    return data ? (JSON.parse(await data.text()) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(path: string, value: unknown) {
  try {
    await ensureBucket();
    await supabaseAdmin().storage.from(BUCKET).upload(path, new Blob([JSON.stringify(value)], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  } catch { /* best effort */ }
}

// The day's call count is kept in memory and synced with Supabase at most every 30 s (writes never wait).
let counter: { day: string; n: number; syncedAt: number } | null = null;

/** Rail Core calls made today (IST), as counted by this app. */
export async function callsToday(): Promise<number> {
  const day = istDay();
  if (counter && counter.day === day && Date.now() - counter.syncedAt < 30_000) return counter.n;
  const stored = (await readJson<{ n: number }>(`${NS()}count/${day}.json`))?.n ?? 0;
  counter = { day, n: Math.max(stored, counter?.day === day ? counter.n : 0), syncedAt: Date.now() };
  return counter.n;
}

function setCount(n: number, extra: Record<string, unknown> = {}) {
  const day = istDay();
  counter = { day, n, syncedAt: counter?.day === day ? counter.syncedAt : Date.now() };
  void writeJson(`${NS()}count/${day}.json`, { n, at: new Date().toISOString(), ...extra });
}

function rcUrl(trip: Trip) {
  const base = process.env.RAILCORE_BASE_URL || "https://ir.railcore.tech/v1";
  const url = new URL(`${base}/routes/trains`);
  url.searchParams.set("from", trip.from!);
  url.searchParams.set("to", trip.to!);
  url.searchParams.set("date", trip.date!);
  url.searchParams.set("quota", "GN");
  url.searchParams.set("match", "city"); // "Delhi" covers New Delhi, Delhi Jn, Hazrat Nizamuddin and Anand Vihar
  return url;
}

class RailCoreError extends Error {
  constructor(public code: string) { super(`Rail Core ${code}`); }
}

/** One Rail Core call (retried once on a timeout only). Throws RailCoreError with the real code. */
async function callRailCore(trip: Trip): Promise<RcBody> {
  const key = process.env.RAILCORE_API_KEY;
  if (!key) throw new RailCoreError("NO_KEY");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(rcUrl(trip), { headers: { "X-RailCore-Key": key, Accept: "application/json" }, signal: AbortSignal.timeout(2500), cache: "no-store" });
      const body = (await res.json().catch(() => null)) as RcBody;
      if (!res.ok || !body?.success) throw new RailCoreError(`${res.status} ${body?.error?.code ?? ""}`.trim());
      return body;
    } catch (e) {
      const timeout = (e as Error).name === "TimeoutError" || (e as Error).name === "AbortError";
      if (timeout && attempt === 0) continue; // a real timeout: retry once
      if (e instanceof RailCoreError) throw e;
      throw new RailCoreError(timeout ? "TIMEOUT" : "NETWORK");
    }
  }
  throw new RailCoreError("TIMEOUT");
}

export interface RailCoreResult {
  body: RcBody | null;
  kind: "live" | "cache" | "stale-cache" | "none";
  error?: string;
  calls: number;
  cachedAt?: string;
}

/** Cache first (memory 10 min, Supabase 6 h), then one live call within the daily budget, then a stale cache. */
async function railcoreBody(trip: Trip): Promise<RailCoreResult> {
  const key = `${trip.from}-${trip.to}-${trip.date}`;
  const m = mem.get(key);
  if (m && Date.now() - m.at < 600_000) return { body: m.body, kind: "cache", calls: -1, cachedAt: new Date(m.at).toISOString() };
  const [stored, used] = await Promise.all([readJson<{ at: number; body: RcBody }>(`${NS()}trains/${key}.json`), callsToday()]);
  if (stored && Date.now() - stored.at < CACHE_MS) {
    mem.set(key, stored);
    return { body: stored.body, kind: "cache", calls: -1, cachedAt: new Date(stored.at).toISOString() };
  }
  if (used >= DAILY_BUDGET) {
    return stored ? { body: stored.body, kind: "stale-cache", error: "DAILY_BUDGET", calls: used, cachedAt: new Date(stored.at).toISOString() } : { body: null, kind: "none", error: "DAILY_BUDGET", calls: used };
  }
  let calls = used + 1;
  setCount(calls);
  try {
    const body = await callRailCore(trip);
    const entry = { at: Date.now(), body };
    mem.set(key, entry);
    if (mem.size > 300) mem.delete(mem.keys().next().value!);
    void writeJson(`${NS()}trains/${key}.json`, entry);
    return { body, kind: "live", calls };
  } catch (e) {
    const code = e instanceof RailCoreError ? e.code : "ERROR";
    console.warn(`[trains] Rail Core error ${code} (calls today ${calls})`);
    // Rail Core says the daily limit is used up: record that, so no more calls are made until midnight IST
    if (code.startsWith("429")) { calls = Math.max(calls, 100); setCount(calls, { limit: true }); }
    return stored ? { body: stored.body, kind: "stale-cache", error: code, calls, cachedAt: new Date(stored.at).toISOString() } : { body: null, kind: "none", error: code, calls };
  }
}

function parseRailCore(body: RcBody, trip: Trip, stations: Map<string, { code: string; name: string; city: string }>, source: "Rail Core" | "Sample data"): Train[] {
  const trains = body?.data?.trains ?? [];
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
      updatedAt: source === "Rail Core" ? updatedAt : undefined,
      from: t.from_station_code || trip.from!,
      to: t.to_station_code || trip.to!,
      departure: t.departure_time.slice(0, 5),
      arrival: t.arrival_time.slice(0, 5),
      arrivalDayOffset: offset,
      platform: "",
      // shown when no class is asked for: the everyday class first (CC on chair-car trains, 3A on sleepers)
      primaryClass: (["CC", "3A", "2A", "SL", "EC", "1A"] as ClassCode[]).find((c) => classes.some((x) => x.code === c)) ?? classes[0].code,
      classes,
      source,
    });
  }
  return out;
}

// Recorded Rail Core answers used as labelled sample data when Rail Core cannot be reached and nothing is cached.
const RECORDED: Record<string, () => Promise<RcBody>> = {
  "NDLS-ALJN": async () => (await import("./recorded/ndls-aljn.json")).default as unknown as RcBody,
};

function tidy(name: string): string {
  // "VARANASI JUNCTION" → "Varanasi Jn"; already tidy names are kept
  const n = name.trim().replace(/\.$/, "");
  const t = n === n.toUpperCase() ? n.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : n;
  return t.replace(/\bJunction\b/, "Jn").replace(/\bJn\.?/, "Jn");
}

/** Labelled sample trains: Supabase sample table, plus the extra demo routes, plus recorded Rail Core answers. */
const sampleMemo = new Map<string, { at: number; trains: Train[] }>();
async function sampleFor(trip: Trip, stations: Map<string, { code: string; name: string; city: string }>): Promise<Train[]> {
  const mk = `${trip.from}-${trip.to}`;
  let fromDb: Train[];
  const hit = sampleMemo.get(mk);
  if (hit && Date.now() - hit.at < 600_000) fromDb = hit.trains;
  else { fromDb = await sampleSafe(trip.from, trip.to); sampleMemo.set(mk, { at: Date.now(), trains: fromDb }); }
  const extra = EXTRA_SAMPLE_TRAINS.filter((t) => t.from === trip.from && t.to === trip.to);
  let recorded: Train[] = [];
  const rec = RECORDED[`${trip.from}-${trip.to}`];
  if (rec) recorded = parseRailCore(await rec(), trip, stations, "Sample data");
  return [...fromDb, ...extra, ...recorded];
}

export interface TrainsForResult extends TrainSourceResult {
  kind: "live" | "cache" | "stale-cache" | "sample" | "none";
  calls?: number;
}

/**
 * Train data for a trip: Rail Core (cache first, then one live call within the daily budget), else labelled
 * sample data. kind "none" means neither live nor sample data exists for this route (shown honestly).
 */
export async function trainsFor(trip: Trip): Promise<TrainsForResult> {
  const stations = new Map<string, { code: string; name: string; city: string }>();
  if ((process.env.TRAIN_SOURCE ?? "sample") === "railcore" && trip.from && trip.to && trip.date) {
    const sampleStations = new Map<string, { code: string; name: string; city: string }>();
    const sampleP = sampleFor(trip, sampleStations).catch(() => [] as Train[]);
    const rcP = railcoreBody(trip);
    // Rail Core slower than 1.5 s and sample data exists: show the sample now; Rail Core finishes in the
    // background and its answer is cached for the next search (update quietly)
    const quick = await Promise.race([rcP, new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
    let rc = quick;
    if (!rc) {
      const sample = await sampleP;
      if (sample.length) {
        try { after(() => rcP.then(() => undefined)); } catch { void rcP; }
        return { trains: sample, source: "Sample data", stations: [...sampleStations.values()], routeMatched: true, kind: "sample", railcoreError: "SLOW" };
      }
      rc = await rcP;
    }
    if (rc.body) {
      const trains = parseRailCore(rc.body, trip, stations, "Rail Core");
      if (trains.length) return { trains, source: "Rail Core", stations: [...stations.values()], routeMatched: true, kind: rc.kind, railcoreError: rc.error, calls: rc.calls };
    }
    const sample = await sampleP;
    const error = rc.error ?? (rc.body ? "EMPTY" : undefined);
    if (sample.length) return { trains: sample, source: "Sample data", stations: [...sampleStations.values()], routeMatched: true, kind: "sample", railcoreError: error, calls: rc.calls };
    return { trains: [], source: "Sample data", kind: "none", railcoreError: error, calls: rc.calls };
  }
  const sample = await sampleFor(trip, stations);
  return { trains: sample, source: "Sample data", stations: [...stations.values()], routeMatched: true, kind: sample.length ? "sample" : "none" };
}

async function sampleSafe(from?: string, to?: string): Promise<Train[]> {
  try {
    return await sampleTrains(from, to);
  } catch {
    return [];
  }
}
