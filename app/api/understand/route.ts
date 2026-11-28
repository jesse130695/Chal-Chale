import { NextResponse, type NextRequest } from "next/server";
import { understandWithGemini } from "@/lib/server/gemini";
import { parseLocal } from "@/lib/nlu-local";
import { dateParts, todayIST } from "@/lib/format";
import { STATIONS } from "@/lib/sample-data";
import { lexiconRef, resolveStation, type StationRef } from "@/lib/server/stations";
import { MAX_SPOKEN_WORDS, renderPhrase, wordCount, type PhraseId } from "@/lib/voice/phrases";
import type { ClassCode, ReplyLang, Trip } from "@/lib/types";

export const dynamic = "force-dynamic";

const CLASSES: ClassCode[] = ["CC", "EC", "SL", "3A", "2A", "1A"];
const TIMINGS = ["morning", "afternoon", "evening", "night"] as const;
const INTENTS = ["trip", "tatkal", "out_of_scope", "payment", "human", "repeat", "select", "confirm", "deny", "ask_train", "unknown"] as const;

const PAYMENT_WORDS = /\b(\d{4,}|upi|@\w+|cvv|otp|pin)\b/i;

/**
 * Takes the transcript, current trip details and history; returns updated details, what is missing, one next question,
 * a confidence score, the on-screen reply and spoken_reply (25 words at most). Never invents trains, fares or times.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    transcript?: string; trip?: Trip; pending?: unknown; today?: string; replyLang?: "auto" | "hi" | "en"; history?: { role: string; text: string }[];
  } | null;
  const transcript = String(body?.transcript ?? "").slice(0, 500).trim();
  if (!transcript) return NextResponse.json({ error: "empty" }, { status: 400 });
  const today = todayIST();
  const trip = body?.trip ?? { passengers: 1, quota: "GN" };
  const local = parseLocal(transcript, today);

  let model;
  try {
    model = await understandWithGemini({
      transcript,
      today,
      weekday: dateParts(today).weekdayLong,
      trip,
      pending: body?.pending ?? null,
      history: (body?.history ?? []).slice(-4).map((h) => ({ role: h.role, text: String(h.text).slice(0, 300) })),
    });
  } catch {
    return NextResponse.json({ error: "Understanding service unavailable" }, { status: 503 });
  }

  // Grounding: only lexicon station codes, real future dates, known classes. The lexicon parse wins where it matched,
  // because it is deterministic; the model fills what the lexicon could not read.
  const code = (c: string | null | undefined) => (c && STATIONS.some((s) => s.code === c) ? c : undefined);
  // places the lexicon does not know are resolved through the Rail Core stations search (cached), in parallel
  const [fromRef, toRef] = await Promise.all([
    local.from || code(model.from) ? null : resolveStation(model.from_place || model.from),
    local.to || code(model.to) ? null : resolveStation(model.to_place || model.to),
  ]);
  const stationRefs: StationRef[] = [];
  const date = (d: string | null | undefined) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d >= today ? d : undefined);
  const slots: Partial<Trip> = {};
  const from = local.from ?? code(model.from) ?? fromRef?.code;
  const to = local.to ?? code(model.to) ?? toRef?.code;
  for (const c of [from, to]) {
    const ref = c ? lexiconRef(c) ?? (c === fromRef?.code ? fromRef : c === toRef?.code ? toRef : null) : null;
    if (ref) stationRefs.push(ref);
  }
  if (from) slots.from = from;
  if (to && to !== from) slots.to = to;
  const d = local.date ?? date(model.date);
  if (d) slots.date = d;
  const cls = local.classCode ?? (CLASSES.includes(model.class_code as ClassCode) ? (model.class_code as ClassCode) : undefined);
  if (cls) slots.classCode = cls;
  // a passenger count only when the traveller said one (the model tends to default it to 1)
  const saidCount = /\b(\d|ek|do|teen|char|chaar|paanch|one|two|three|four|five)\s*(log|people|persons|passengers|travellers|travelers|adults|tickets?|seats?)\b|लोग/i.test(transcript);
  const pax = local.passengers ?? (saidCount && model.passengers && model.passengers > 0 && model.passengers <= 6 ? model.passengers : undefined);
  if (pax) slots.passengers = pax;
  const timing = local.timing ?? (TIMINGS.includes(model.timing as (typeof TIMINGS)[number]) ? (model.timing as Trip["timing"]) : undefined);
  if (timing) slots.timing = timing;

  // Pending question answered with a bare station: fill the asked slot
  const pending = body?.pending as { slot?: string } | null;
  if (pending?.slot === "from" && !slots.from && slots.to) { slots.from = slots.to; delete slots.to; }

  // Intent: safety intents from the lexicon always win (Tatkal, payment, out of scope)
  let intent = (INTENTS as readonly string[]).includes(model.intent) ? (model.intent as (typeof INTENTS)[number]) : model.intent === "smalltalk" ? "unknown" : "unknown";
  if (["tatkal", "payment", "out_of_scope", "human", "repeat"].includes(local.intent)) intent = local.intent as typeof intent;
  if (intent === "unknown" && Object.keys(slots).length) intent = "trip";

  // reply in the script the traveller used: Devanagari only when they wrote Devanagari
  const devanagari = /[\u0900-\u097F]/.test(transcript);
  const lang: ReplyLang = devanagari ? "hindi" : model.language === "english" ? "english" : model.language === "hindi" || model.language === "hinglish" ? "hinglish" : local.lang;
  const replyLang: ReplyLang = body?.replyLang === "en" ? "english" : body?.replyLang === "hi" ? (lang === "hindi" ? "hindi" : "hinglish") : lang;

  const stationOptions: [string, string] | null = local.stationOptions && !(slots.from && slots.to) ? local.stationOptions : null;

  // spoken_reply: phrase-file lines for every fixed moment; the model's line only for small talk, checked for length
  const phraseFor: Partial<Record<string, PhraseId>> = { tatkal: "tatkal", out_of_scope: "out_of_scope", payment: "payment", human: "human" };
  let spoken = "";
  let reply = model.reply ?? "";
  const pid = phraseFor[intent];
  if (pid) {
    spoken = renderPhrase(pid, replyLang).display;
    reply = intent === "tatkal" ? "Tatkal assist is not in this prototype. I can search normal trains instead." : spoken;
  } else if (intent === "unknown") {
    const m = String(model.spoken_reply ?? "").trim();
    spoken = m && wordCount(m) <= MAX_SPOKEN_WORDS && !PAYMENT_WORDS.test(m) && !/\bbooked\b/i.test(m) ? m : renderPhrase("not_understood", replyLang).display;
    if (!reply || PAYMENT_WORDS.test(reply)) reply = spoken;
  }
  if (wordCount(spoken) > MAX_SPOKEN_WORDS) spoken = renderPhrase("not_understood", replyLang).display;

  return NextResponse.json({
    intent,
    slots,
    select_index: local.selectIndex ?? (Number.isInteger(model.select_index) ? model.select_index : null),
    train_hint: local.trainHint ?? model.train_hint ?? null,
    station_options: stationOptions,
    station_role: stationOptions ? (slots.to || trip.to ? "from" : "to") : null,
    missing: [!(slots.to ?? trip.to) && "to", !(slots.from ?? trip.from) && "from", !(slots.date ?? trip.date) && "date"].filter(Boolean),
    confidence: Math.max(0, Math.min(1, Number(model.confidence) || 0)),
    lang: replyLang,
    reply,
    spoken_reply: spoken,
    stations: stationRefs,
  });
}

/** Warm-up ping when the app loads (removes the cold start before the first real request). */
export async function GET() {
  return new NextResponse(null, { status: 204 });
}
