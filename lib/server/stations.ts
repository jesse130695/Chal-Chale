import "server-only";
import { STATIONS } from "../sample-data";
import { parseLocal } from "../nlu-local";
import { todayIST } from "../format";

export interface StationRef { code: string; name: string; city: string; hi?: string }

// Station lookups are cached for the life of the server instance.
const cache = new Map<string, StationRef | null>();

const titleCase = (s: string) =>
  s.toLowerCase().replace(/\.$/, "").replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bJn\b/i, "Jn").replace(/\bJunction\b/i, "Jn");

export function lexiconRef(code: string): StationRef | null {
  const s = STATIONS.find((x) => x.code === code);
  return s ? { code: s.code, name: s.name, city: s.city, hi: s.hi } : null;
}

/** A place name (Roman or Devanagari) or a station code → a station, through the lexicon, then Rail Core's stations search. */
export async function resolveStation(place: string | null | undefined): Promise<StationRef | null> {
  const q = String(place ?? "").normalize("NFC").trim();
  if (!q || q.length > 60) return null;
  const key = q.toLowerCase();
  if (cache.has(key)) return cache.get(key) ?? null;
  // code in the lexicon
  const byCode = STATIONS.find((s) => s.code === q.toUpperCase());
  if (byCode) return remember(key, lexiconRef(byCode.code));
  // alias in the lexicon (any script)
  const p = parseLocal(q, todayIST());
  const hit = p.to ?? p.from;
  if (hit) return remember(key, lexiconRef(hit));
  // Rail Core stations search
  const apiKey = process.env.RAILCORE_API_KEY;
  if (!apiKey) return null;
  try {
    const base = process.env.RAILCORE_BASE_URL || "https://ir.railcore.tech/v1";
    const res = await fetch(`${base}/stations/search?q=${encodeURIComponent(q)}`, { headers: { "X-RailCore-Key": apiKey }, signal: AbortSignal.timeout(3000), cache: "no-store" });
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: { results?: { station_code: string; station_name: string; city?: string | null; is_major?: boolean; confidence?: number }[] } } | null;
    const results = (body?.success && body.data?.results) || [];
    const good = results.filter((r) => (r.confidence ?? 0) >= 0.9);
    const best = good.find((r) => r.is_major) ?? good.find((r) => /\bJN\b|JUNCTION/i.test(r.station_name)) ?? good[0];
    if (!best) return remember(key, null);
    return remember(key, { code: best.station_code, name: titleCase(best.station_name), city: best.city || titleCase(best.station_name).replace(/ Jn$/, "") });
  } catch {
    return null; // not cached: a timeout may succeed next time
  }
}

function remember(key: string, v: StationRef | null) {
  cache.set(key, v);
  return v;
}
