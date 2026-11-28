// Deterministic slot extraction from the station lexicon and date rules.
// Used for the live chips and highlighted tokens while the traveller speaks (Screen 3), and on the server to ground
// the model's output (station codes must exist in the lexicon, dates must be real and in the future).

import { addDays, parseISODate } from "./format";
import { NO_STATION_PLACES, STATIONS, station } from "./sample-data";
import { placeDistance } from "./phonetic";
import { STATION_VARIANTS } from "./station-variants";

// the busiest stations (the ones with spoken variants) win close medium matches
const BUSY = new Set(Object.keys(STATION_VARIANTS));
import type { ClassCode, ReplyLang, Trip } from "./types";

export type Intent =
  | "trip" | "tatkal" | "out_of_scope" | "payment" | "human" | "repeat" | "select" | "confirm" | "deny" | "ask_train" | "unknown";

export interface Highlight {
  start: number;
  end: number;
  kind: "station" | "date" | "class";
  fix?: string; // the station the app understood when the words were misheard ("Varanasi")
}

export interface LocalParse {
  from?: string;
  to?: string;
  date?: string;
  classCode?: ClassCode;
  passengers?: number;
  timing?: Trip["timing"];
  intent: Intent;
  selectIndex?: number; // 0-based ("pehla wala")
  trainHint?: string; // "kashi", "vande bharat"
  stationOptions?: [string, string]; // ambiguous station: two closest codes
  corrected?: Partial<Record<"from" | "to", string>>; // misheard words corrected to a station (strong match)
  confirmStation?: { code: string; role: "from" | "to"; heard: string }; // medium match: ask "Varanasi?"
  unknownPlace?: { heard: string; role: "from" | "to"; nearest: string[] }; // no match: ask with 3 closest
  noStation?: { city: string; hi: string; role: "from" | "to"; nearest: string | null }; // a real place with no railway station
  highlights: Highlight[];
  lang: ReplyLang;
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, जनवरी: 1, feb: 2, february: 2, फरवरी: 2, फ़रवरी: 2, mar: 3, march: 3, मार्च: 3, apr: 4, april: 4, अप्रैल: 4,
  may: 5, मई: 5, jun: 6, june: 6, जून: 6, jul: 7, july: 7, जुलाई: 7, aug: 8, august: 8, अगस्त: 8, sep: 9, sept: 9, september: 9, सितंबर: 9,
  oct: 10, october: 10, अक्टूबर: 10, nov: 11, november: 11, नवंबर: 11, dec: 12, december: 12, दिसंबर: 12, disambar: 12,
};
const WEEKDAYS: Record<string, number> = {
  sunday: 0, ravivar: 0, raviwar: 0, itvaar: 0, itwar: 0, रविवार: 0,
  monday: 1, somvar: 1, somwar: 1, सोमवार: 1,
  tuesday: 2, mangalvar: 2, mangalwar: 2, मंगलवार: 2,
  wednesday: 3, budhvar: 3, budhwar: 3, बुधवार: 3,
  thursday: 4, guruvar: 4, guruwar: 4, brihaspativar: 4, गुरुवार: 4,
  friday: 5, shukravar: 5, shukrawar: 5, शुक्रवार: 5,
  saturday: 6, shanivar: 6, shaniwar: 6, शनिवार: 6,
};
const NUMBER_WORDS: Record<string, number> = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5 };
const HINDI_MARKERS = /\b(se|ko|ka|ki|ke|hai|hain|chahiye|kal|parso|mujhe|karo|karna|wala|wali|haan|nahi|nahin|jaana|jana|chalna|kitne|kab|subah|shaam|sham|raat|liye|bhi|aur|mein|tak|agle|pichhli|pichli|baar)\b/i;

function norm(s: string) {
  return s.toLowerCase().replace(/[“”"'‘’.,!?…]/g, " ").replace(/\s+/g, " ").trim();
}

export function detectLang(text: string): ReplyLang {
  if (/[ऀ-ॿ]/.test(text)) return "hindi";
  return HINDI_MARKERS.test(text) ? "hinglish" : "english";
}

function lev(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

interface StationHit { code: string; start: number; end: number; exact: boolean; heard?: string }

// words that are never place names (Roman and Devanagari)
const NOT_PLACE = /^(chahiye|subah|shaam|sham|raat|december|november|january|february|march|april|june|july|august|september|october|tomorrow|today|chair|sleeper|executive|kitne|jaana|jana|chalna|kaunsi|wala|wali|pehla|pehli|doosra|book|karo|kardo|tatkal|seats?|check|same|last|time|baar|jaisa|liye|vande|bharat|express|trains?|morning|evening|night|confirm|please|mujhe|hamein|humein|batao|bataiye|dikhao|show|want|from|hain|koyi|koi|going|need|ticket|tickets|aana|kahan|kaun|kitna|chalo|jaldi|parso|parson|abhi|sunday|monday|tuesday|wednesday|thursday|friday|saturday|hai|hoon|aur|tak|wale|agle|next|this|class|seat|window|lower|upper|middle|ladies|general|quota|sabse|sasta|fast|fastest|cheap|cheapest|direct|kitni|kitne|kaise|kyun|haan|nahi|nahin|theek|accha|achha|thank|thanks|hello|namaste|travel|journey|yatra|safar|ghar|jaa|raha|rahi|rahe|hu|ho|to|the|and|for|with|kal|aaj|मुझे|जाना|जाने|है|हैं|कल|आज|परसों|के|लिए|ट्रेन|ट्रेनें|बताओ|बताइए|दिखाओ|कोई|हो|तो|से|को|का|की|चाहिए|टिकट|सुबह|शाम|रात|वाला|पहला|बुक|करो|और|तक|जानकारी|यात्रा)$/u;

const SURE = 0.2; // strong match: used directly
const UNSURE = 0.4; // medium match: asked once ("Varanasi?")

function bestPlaces(heard: string): { code: string; d: number }[] {
  const byCode = new Map<string, number>();
  for (const st of STATIONS) {
    let best = 1;
    for (const a of st.aliases) {
      if (a.length < 3 && a !== heard) continue;
      const d = placeDistance(heard, a);
      if (d < best) best = d;
    }
    // busier stations are likelier when two medium matches are close (Varanasi before Vasco for "वसी")
    byCode.set(st.code, !BUSY.has(st.code) || best <= SURE ? best : Math.max(SURE + 0.01, best - 0.08)); // ranking only: never turns a medium match into a sure one
  }
  return [...byCode.entries()].map(([code, d]) => ({ code, d })).sort((x, y) => x.d - y.d);
}

interface StationFind {
  hits: StationHit[];
  ambiguous?: [string, string];
  unsure?: { code: string; start: number; end: number; heard: string; role: "from" | "to" };
  unknown?: { heard: string; start: number; end: number; nearest: string[]; role: "from" | "to" };
}

/** Where a word sits in the sentence: before "se"/"से"/after "from" = origin; after "se"/"to", before "jana"/"tak" = destination. */
function roleAt(text: string, start: number, end: number): "from" | "to" | null {
  const after = text.slice(end, end + 14).toLowerCase();
  const before = text.slice(Math.max(0, start - 8), start).toLowerCase();
  if (/^\s*(se|से|say)(?![\p{L}\p{M}])/u.test(after) || /from\s*$/.test(before)) return "from";
  if (/(^|\s)(se|से|to|तो|टू|tak)\s*$/u.test(before) || /^\s*(ke liye|tak|jaana|jana|jaana|chalna|को|के लिए|तक|जाना)/u.test(after)) return "to";
  return null;
}

function findStations(text: string): StationFind {
  const lower = text.toLowerCase();
  const hits: StationHit[] = [];
  // exact alias matches, longest first
  const taken: [number, number][] = [];
  for (const { code, a } of ALIASES) {
    const re = new RegExp(`(^|[^\\p{L}\\p{M}])(${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=$|[^\\p{L}\\p{M}])`, "giu");
    let m: RegExpExecArray | null;
    while ((m = re.exec(lower))) {
      const start = m.index + m[1].length;
      const end = start + m[2].length;
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      if (hits.some((h) => h.code === code)) continue;
      taken.push([start, end]);
      hits.push({ code, start, end, exact: true });
    }
  }
  if (hits.length >= 2) return { hits: hits.sort((a, b) => a.start - b.start) };

  // fuzzy and sound-alike: words in the origin/destination positions first, then any other long word
  const words = [...lower.matchAll(/[\p{L}\p{M}]+/gu)]
    .map((w) => ({ w: w[0], start: w.index!, end: w.index! + w[0].length }))
    .filter((x) => !taken.some(([s, e]) => x.start < e && x.end > s) && !NOT_PLACE.test(x.w) && x.w.length >= 3);
  const out: StationFind = { hits };
  const filled = new Set(hits.map((h) => roleAt(text, h.start, h.end) ?? "any"));
  const cands = words
    .map((x) => ({ ...x, role: roleAt(text, x.start, x.end) }))
    .sort((a, b) => Number(Boolean(b.role)) - Number(Boolean(a.role)));
  for (const c of cands) {
    if (hits.length >= 2) break;
    if (!c.role && c.w.length < 4) continue;
    const ranked = bestPlaces(c.w).filter((r) => !hits.some((h) => h.code === r.code));
    const [best, second] = ranked;
    if (best.d <= SURE) {
      if (second && second.d - best.d < 0.04 && second.d <= SURE) out.ambiguous = [best.code, second.code];
      else hits.push({ code: best.code, start: c.start, end: c.end, exact: false, heard: c.w });
      continue;
    }
    if (!c.role) continue; // outside a place position only strong matches count
    if (filled.has(c.role)) continue;
    if (best.d <= UNSURE && !out.unsure) out.unsure = { code: best.code, start: c.start, end: c.end, heard: c.w, role: c.role };
    else if (!out.unknown && !out.unsure) out.unknown = { heard: c.w, start: c.start, end: c.end, nearest: ranked.slice(0, 3).map((r) => r.code), role: c.role };
  }
  out.hits = hits.sort((a, b) => a.start - b.start);
  return out;
}

function futureDate(today: string, month: number, day: number): string | undefined {
  const t = parseISODate(today);
  let y = t.y;
  const iso = (yy: number) => `${yy}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const valid = (yy: number) => {
    const d = new Date(Date.UTC(yy, month - 1, day));
    return d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  };
  if (!valid(y) && !valid(y + 1)) return undefined;
  if (iso(y) < today) y += 1;
  return valid(y) ? iso(y) : undefined;
}

/** The next occurrence of a weekday after today ("agle Shukrawar", "Friday"). */
function nextWeekday(today: string, wd: number): string {
  const t = parseISODate(today).weekday;
  let diff = (wd - t + 7) % 7;
  if (diff === 0) diff = 7;
  return addDays(today, diff);
}

// alias list, longest first, Unicode-normalised (Devanagari nukta letters can arrive composed or decomposed)
const ALIASES = STATIONS.flatMap((s) => s.aliases.map((a) => ({ code: s.code, a: a.normalize("NFC") }))).sort((x, y) => y.a.length - x.a.length);

export function parseLocal(input: string, today: string): LocalParse {
  const text = input.normalize("NFC");
  const n = norm(text);
  const out: LocalParse = { intent: "unknown", highlights: [], lang: detectLang(text) };

  // intents that bypass trip search
  if (/(tatkal|tatkaal|तत्काल)/iu.test(n)) out.intent = "tatkal";
  else if (/(?<![\p{L}\p{M}])(cancel|cancellation|refund|pnr)(?![\p{L}\p{M}])|रद्द|रिफंड/iu.test(n)) out.intent = "out_of_scope";
  else if (/(?<![\p{L}\p{M}])(payment|pay|upi|card|otp|cvv|bank|paise kaise|पेमेंट)(?![\p{L}\p{M}])/iu.test(n)) out.intent = "payment";
  else if (/(are you (a )?(human|real person|robot)|insaan ho|human ho|kaun ho|आप कौन|इंसान)/iu.test(n)) out.intent = "human";
  else if (/(same as last time|pichh?li baar|last time jaisa|pichh?le baar|पिछली बार)/iu.test(n)) out.intent = "repeat";

  // select by ordinal or train name
  const ord: [RegExp, number][] = [
    [/(?<![\p{L}\p{M}])(pehla|pehli|pahla|pahli|first one|first wala|first train|pehle wala|पहला|पहली)(?![\p{L}\p{M}])/iu, 0],
    [/(?<![\p{L}\p{M}])(doosra|dusra|doosri|dusri|second one|second wala|second train|दूसरा|दूसरी)(?![\p{L}\p{M}])/iu, 1],
    [/(?<![\p{L}\p{M}])(teesra|tisra|teesri|third one|third wala|तीसरा)(?![\p{L}\p{M}])/iu, 2],
  ];
  for (const [re, i] of ord) if (re.test(n)) { out.selectIndex = i; if (out.intent === "unknown") out.intent = "select"; }
  if (/\bvande bharat\b|वंदे भारत/iu.test(n)) out.trainHint = "Vande Bharat";
  else if (/\bkashi\b(?! se| ke liye| jana| jaana)|काशी विश्वनाथ/iu.test(n)) out.trainHint = "Kashi Vishwanath Express";
  else if (/\bshiv ganga\b/i.test(n)) out.trainHint = "Shiv Ganga Express";

  if (/(?<![\p{L}\p{M}])(haan|haa|han|yes|yeah|ok book|book karo|book kar do|book kardo|confirm karo|confirm kar do|kar do|theek hai book|हाँ|बुक करो)(?![\p{L}\p{M}])/iu.test(n) && out.intent === "unknown") out.intent = "confirm";
  if (/^(nahi|nahin|no|mat|नहीं)(?![\p{L}\p{M}])/iu.test(n) && out.intent === "unknown") out.intent = "deny";

  // stations
  const { hits, ambiguous, unsure, unknown } = findStations(text);
  const fromMarker = (h: StationHit) => {
    const after = text.slice(h.end, h.end + 8).toLowerCase();
    const before = text.slice(Math.max(0, h.start - 6), h.start).toLowerCase();
    return /^\s*(se|से|say)(?![\p{L}\p{M}])/u.test(after) || /^\s*(to|तो|टू)\s+\S/u.test(after) || /from\s*$/.test(before);
  };
  const toMarker = (h: StationHit) => {
    const after = text.slice(h.end, h.end + 12).toLowerCase();
    const before = text.slice(Math.max(0, h.start - 4), h.start).toLowerCase();
    return /^\s*(ke liye|tak|jaana|jana|chalna|के लिए|तक)/.test(after) || /\bto\s*$/.test(before);
  };
  if (hits.length >= 2) {
    const [a, b] = hits;
    if (fromMarker(b) || toMarker(a)) { out.from = b.code; out.to = a.code; } else { out.from = a.code; out.to = b.code; }
  } else if (hits.length === 1) {
    const h = hits[0];
    // the other end is a misheard or unknown place in the destination position: this one is the origin
    if (fromMarker(h) || unsure?.role === "to" || unknown?.role === "to") out.from = h.code; else out.to = h.code;
  }
  // a real place with no railway station (Gangtok, Shillong, Leh…): said honestly, never guessed as another city
  if (!(out.from && out.to)) {
    const low = text.toLowerCase();
    for (const [name, info] of NO_STATION_PLACES) {
      const i = low.search(new RegExp(`(^|[^\\p{L}\\p{M}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{M}])`, "u"));
      if (i < 0) continue;
      const start = i === 0 && low.startsWith(name) ? 0 : i + 1;
      const role = roleAt(text, start, start + name.length) ?? (out.to ? "from" : "to");
      if (out[role]) continue;
      out.noStation = { city: info.city, hi: info.hi, role, nearest: info.nearest };
      out.unknownPlace = undefined;
      out.confirmStation = undefined;
      break;
    }
  }
  for (const h of hits) out.highlights.push({ start: h.start, end: h.end, kind: "station", fix: h.exact ? undefined : station(h.code).city });
  for (const h of hits) if (!h.exact) (out.corrected ??= {})[out.from === h.code ? "from" : "to"] = h.heard ?? "";
  if (ambiguous && !(out.from && out.to)) out.stationOptions = ambiguous;
  // a place heard in the origin/destination position that is only a medium match: ask once ("Varanasi?")
  if (out.noStation) { /* honest no-station answer wins */ } else if (unsure && !out[unsure.role]) {
    out.confirmStation = { code: unsure.code, role: unsure.role, heard: unsure.heard };
    out.highlights.push({ start: unsure.start, end: unsure.end, kind: "station", fix: `${station(unsure.code).city}?` });
  } else if (unknown && !out[unknown.role]) {
    out.unknownPlace = { heard: unknown.heard, role: unknown.role, nearest: unknown.nearest };
  }

  // date
  const lower = text.toLowerCase();
  const dm = /(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec|disambar|जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)(?![\p{L}\p{M}])/iu.exec(lower)
    ?? null;
  const md = dm ? null : /(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i.exec(lower);
  const slash = dm || md ? null : /\b(\d{1,2})[/-](\d{1,2})\b/.exec(lower);
  if (dm) {
    const d = futureDate(today, MONTHS[dm[2].toLowerCase()], Number(dm[1]));
    if (d) { out.date = d; out.highlights.push({ start: dm.index, end: dm.index + dm[0].length, kind: "date" }); }
  } else if (md) {
    const d = futureDate(today, MONTHS[md[1].toLowerCase()], Number(md[2]));
    if (d) { out.date = d; out.highlights.push({ start: md.index, end: md.index + md[0].length, kind: "date" }); }
  } else if (slash) {
    const d = futureDate(today, Number(slash[2]), Number(slash[1]));
    if (d) { out.date = d; out.highlights.push({ start: slash.index, end: slash.index + slash[0].length, kind: "date" }); }
  } else {
    const rel: [RegExp, number][] = [
      [/(?<![\p{L}\p{M}])(day after tomorrow|parso|parson|परसों)(?![\p{L}\p{M}])/iu, 2],
      [/(?<![\p{L}\p{M}])(tomorrow|kal|कल)(?![\p{L}\p{M}])/iu, 1],
      [/(?<![\p{L}\p{M}])(today|aaj|आज)(?![\p{L}\p{M}])/iu, 0],
    ];
    for (const [re, days] of rel) {
      const m = re.exec(lower);
      if (m) { out.date = addDays(today, days); out.highlights.push({ start: m.index, end: m.index + m[0].length, kind: "date" }); break; }
    }
    if (!out.date) {
      const wd = /(?<![\p{L}\p{M}])(?:(agle|next|is|this|coming)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|ravivar|raviwar|itvaar|itwar|somvar|somwar|mangalvar|mangalwar|budhvar|budhwar|guruvar|guruwar|brihaspativar|shukravar|shukrawar|shanivar|shaniwar|रविवार|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार)(?![\p{L}\p{M}])/iu.exec(lower);
      if (wd) {
        out.date = nextWeekday(today, WEEKDAYS[wd[2].toLowerCase()]);
        out.highlights.push({ start: wd.index, end: wd.index + wd[0].length, kind: "date" });
      } else {
        const wk = /\b(next weekend|agle weekend|is weekend|this weekend)\b/i.exec(lower);
        if (wk) { out.date = nextWeekday(today, 6); out.highlights.push({ start: wk.index, end: wk.index + wk[0].length, kind: "date" }); }
      }
    }
  }

  // class
  const cls: [RegExp, ClassCode][] = [
    [/(?<![\p{L}\p{M}])(executive( chair car)?|ec)(?![\p{L}\p{M}])|एग्ज़िक्यूटिव/iu, "EC"],
    [/(?<![\p{L}\p{M}])((ac )?chair ?car|cc)(?![\p{L}\p{M}])|चेयर कार/iu, "CC"],
    [/(?<![\p{L}\p{M}])(3a|3 ?ac|third ac|3rd ac|three tier|3 tier|third tier|थर्ड एसी)(?![\p{L}\p{M}])/iu, "3A"],
    [/(?<![\p{L}\p{M}])(2a|2 ?ac|second ac|2nd ac|two tier|2 tier|सेकंड एसी)(?![\p{L}\p{M}])/iu, "2A"],
    [/(?<![\p{L}\p{M}])(1a|first ac|1st ac|फर्स्ट एसी)(?![\p{L}\p{M}])/iu, "1A"],
    [/(?<![\p{L}\p{M}])(sleeper|sl)(?![\p{L}\p{M}])|स्लीपर/iu, "SL"],
  ];
  for (const [re, code] of cls) {
    const m = re.exec(text);
    if (m) { out.classCode = code; out.highlights.push({ start: m.index, end: m.index + m[0].length, kind: "class" }); break; }
  }

  // timing
  if (/(?<![\p{L}\p{M}])(subah|morning|सुबह)(?![\p{L}\p{M}])/iu.test(lower)) out.timing = "morning";
  else if (/(?<![\p{L}\p{M}])(dopahar|afternoon|दोपहर)(?![\p{L}\p{M}])/iu.test(lower)) out.timing = "afternoon";
  else if (/(?<![\p{L}\p{M}])(shaam|sham|evening|शाम)(?![\p{L}\p{M}])/iu.test(lower)) out.timing = "evening";
  else if (/(?<![\p{L}\p{M}])(raat|night|रात)(?![\p{L}\p{M}])/iu.test(lower)) out.timing = "night";

  // passengers
  const pm = /(?<![\p{L}\p{M}])(\d|ek|do|teen|char|chaar|paanch|panch|one|two|three|four|five)\s*(log|logon|people|persons|passengers|travellers|travelers|adults|tickets?|seats?|लोग)(?![\p{L}\p{M}])/iu.exec(lower);
  if (pm) out.passengers = /^\d$/.test(pm[1]) ? Number(pm[1]) : NUMBER_WORDS[pm[1].toLowerCase()];

  if (out.intent === "unknown" && (out.from || out.to || out.date || out.classCode)) out.intent = "trip";
  if (out.intent === "select" && (out.from && out.to)) out.intent = "trip";
  out.highlights.sort((a, b) => a.start - b.start);
  return out;
}

/** Merge newly heard slots into the trip without losing what was already said. */
export function mergeTrip(trip: Trip, p: Partial<LocalParse>): Trip {
  let from = p.from ?? trip.from;
  let to = p.to ?? trip.to;
  // never the same station at both ends: the newly heard one wins, the old one is dropped
  if (from && from === to) { if (p.to) from = p.from && p.from !== p.to ? p.from : undefined; else to = undefined; }
  return {
    ...trip,
    from,
    to,
    date: p.date ?? trip.date,
    classCode: p.classCode ?? trip.classCode,
    passengers: p.passengers ?? trip.passengers,
    timing: p.timing ?? trip.timing,
  };
}

/**
 * The trip after these words. A full route (from and to) always starts a new trip, and so does a new place when
 * no question is waiting: the date, class and time of the last search are never carried into a new route (the
 * traveller is asked "Kab jaana hai?" instead). An answer to a question merges into the current trip.
 */
export function tripAfter(trip: Trip, p: Partial<LocalParse>, questionWaiting: boolean): Trip {
  // a place said (or a place being confirmed) without a question waiting is a new request
  const placeSaid = Boolean(p.from || p.to || p.confirmStation || p.unknownPlace || p.noStation);
  const fresh = Boolean(p.from && p.to) || (!questionWaiting && placeSaid);
  return mergeTrip(fresh ? ({ passengers: 1, quota: trip.quota ?? "GN" } as Trip) : trip, p);
}
