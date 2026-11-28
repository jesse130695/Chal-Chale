"use client";

// The conversation engine. Voice and Smart Chat share this one flow, one trip object and one message list,
// so switching between them never restarts the trip.

import { logEvent } from "./events";
import { debugMark, debugNote, debugTurnStart } from "./debug";
import { shortDate, todayIST } from "./format";
import { mergeTrip, parseLocal, detectLang, tripAfter } from "./nlu-local";
import { placeDistance } from "./phonetic";
import { learnedStations, registerStations, station, STATIONS } from "./sample-data";
import { getState, initialTrip, setState, type AppState, type PendingQuestion } from "./store";
import { classOf, fareFor, type TrainResult } from "./trains";
import type { ChatMessage, ClassCode, DemoBooking, ReplyLang, Trip } from "./types";
import { renderPhrase, ttsLangFor, type PhraseId, type PhraseValues } from "./voice/phrases";
import { speak, stopSpeaking, unlockAudio, lastDurationSec, preloadClip, hasClip } from "./voice/player";
import { tripValues } from "./voice/values";

type Nav = (path: string) => void;
let navigate: Nav = () => undefined;
let currentPath = "/";
export function bindNavigation(nav: Nav, path: string) {
  navigate = nav;
  currentPath = path;
}
let busySince = 0;
let railLimitShown = false;
let turnStartedAt = 0;
let haltedAt = 0;
function go(path: string) {
  if (turnStartedAt < haltedAt && path !== "/assistant") return; // Home was pressed: a turn still finishing never navigates
  if (currentPath !== path) navigate(path);
}

/** A new action by the traveller (tap, mic, chip): its navigation and speech are allowed again. */
export function markActivity() {
  turnStartedAt = Date.now();
}

/** The words name a different route than the current trip, and are not an answer to a question. */
function newRoute(trip: Trip, p: { from?: string; to?: string }, pending: AppState["pending"]) {
  if (pending) return false;
  if (!p.from && !p.to) return false;
  return (Boolean(p.from) && p.from !== trip.from) || (Boolean(p.to) && p.to !== trip.to) || (Boolean(p.from) && Boolean(p.to));
}

function freshTrip(trip: Trip): Trip {
  return { passengers: 1, quota: trip.quota ?? "GN" } as Trip;
}

/** Home: stop whatever is happening right now (turn, speech, queued speech); later results never navigate. */
export function haltActivity() {
  haltedAt = Date.now();
  stopSpeaking("navigate");
  cancelQueuedSpeech();
  setState({ busy: false, loading: null, voice: "idle", micLevel: 0, sheet: null, transcript: "", interim: "", listenNote: null });
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const nowISO = () => new Date().toISOString();
export const today = () => todayIST();

// ---------------------------------------------------------------- session persistence (Supabase via /api/session)

const SESSION_KEY = "chalchale.session";
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function initSession() {
  if (getState().hydrated) return;
  let id: string | null = null;
  try {
    id = window.localStorage.getItem(SESSION_KEY);
  } catch {
    id = null;
  }
  if (!id) {
    id = crypto.randomUUID();
    try { window.localStorage.setItem(SESSION_KEY, id); } catch { /* private mode: session lives for this tab */ }
    setState({ sessionId: id, hydrated: true });
    void saveSession(true);
    return;
  }
  setState({ sessionId: id });
  try {
    const res = await fetch(`/api/session?id=${encodeURIComponent(id)}`, { headers: { "x-session-id": id } });
    if (res.ok) {
      const data = (await res.json()) as { session: Partial<SavedSession> | null; bookings: DemoBooking[] };
      const s = data.session;
      registerStations(s?.stations);
      setState({
        hydrated: true,
        bookings: data.bookings ?? [],
        ...(s
          ? {
              messages: s.messages ?? [],
              trip: { ...initialTrip(), ...(s.trip ?? {}) },
              results: s.results ?? null,
              resultsSource: s.resultsSource ?? null,
              resultsFor: s.resultsFor ?? null,
              brief: s.brief ?? null,
              settings: { ...getState().settings, ...(s.settings ?? {}) },
              traveller: { ...getState().traveller, ...(s.traveller ?? {}) },
              mode: s.mode ?? "voice",
              firstMicDone: s.firstMicDone ?? false,
              lastLang: s.lastLang ?? "hinglish",
              lastConfirmed: s.lastConfirmed ?? null,
              stations: s.stations ?? [],
            }
          : {}),
      });
      logEvent("user_returned", { hadSession: Boolean(s) });
      return;
    }
    setState({ hydrated: true, saveError: true });
  } catch {
    setState({ hydrated: true, saveError: true });
  }
}

interface SavedSession {
  messages: ChatMessage[];
  trip: Trip;
  results: TrainResult[] | null;
  resultsSource: string | null;
  resultsFor: string | null;
  brief: AppState["brief"];
  settings: AppState["settings"];
  traveller: AppState["traveller"];
  mode: AppState["mode"];
  firstMicDone: boolean;
  lastLang: ReplyLang;
  lastConfirmed: DemoBooking | null;
  stations: AppState["stations"];
}

export function saveSession(immediate = false) {
  if (saveTimer) clearTimeout(saveTimer);
  const run = async () => {
    const s = getState();
    if (!s.sessionId) return;
    const body: SavedSession & { id: string } = {
      id: s.sessionId,
      messages: s.messages.slice(-80),
      trip: s.trip,
      results: s.results,
      resultsSource: s.resultsSource,
      resultsFor: s.resultsFor,
      brief: s.brief,
      settings: s.settings,
      traveller: s.traveller,
      mode: s.mode,
      firstMicDone: s.firstMicDone,
      lastLang: s.lastLang,
      lastConfirmed: s.lastConfirmed,
      stations: s.stations,
    };
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-id": s.sessionId },
        body: JSON.stringify(body),
      });
      setState({ saveError: !res.ok });
    } catch {
      setState({ saveError: true });
    }
  };
  if (immediate) void run();
  else saveTimer = setTimeout(run, 400);
}

export async function refreshBookings() {
  const id = getState().sessionId;
  if (!id) return;
  try {
    const res = await fetch(`/api/bookings?session=${encodeURIComponent(id)}`, { headers: { "x-session-id": id } });
    if (res.ok) {
      const data = (await res.json()) as { bookings: DemoBooking[] };
      setState({ bookings: data.bookings });
    }
  } catch {
    /* keep what we have */
  }
}

// ---------------------------------------------------------------- messages and speech

export function addMessage(m: Omit<ChatMessage, "id" | "at"> & { at?: string }): ChatMessage {
  const msg: ChatMessage = { id: uid(), at: m.at ?? nowISO(), ...m };
  setState((s) => ({ messages: [...s.messages, msg] }));
  saveSession();
  return msg;
}

export function replyLangFor(detected: ReplyLang): ReplyLang {
  const pref = getState().settings.replyLang;
  if (pref === "en") return "english";
  if (pref === "hi") return detected === "hindi" ? "hindi" : "hinglish";
  return detected;
}

// Speech queue: replies are spoken in order without blocking the screen. A new turn cancels what is still queued.
let speechChain: Promise<unknown> = Promise.resolve();
let speechGen = 0;
export function cancelQueuedSpeech() {
  speechGen += 1;
  speechChain = Promise.resolve();
  stopSpeaking("mic");
}
function queueSpeech(fn: () => Promise<unknown>): Promise<unknown> {
  const gen = speechGen;
  speechChain = speechChain.then(() => (gen === speechGen ? fn() : undefined)).catch(() => undefined);
  return speechChain;
}

/** Show a phrase now and queue it for speech (does not wait for the speech to end). */
function sayQueued(id: PhraseId, p: Parameters<typeof tripValues>[1], opts: { via: "voice" | "chat"; lang: ReplyLang; message?: Partial<ChatMessage> | false; extra?: PhraseValues }) {
  const values = { ...tripValues({ lang: opts.lang, today: today() }, p), ...(opts.extra ?? {}) };
  const { display } = renderPhrase(id, opts.lang, values);
  if (opts.message !== false) addMessage({ role: "assistant", text: display, via: opts.via, kind: "text", ...(opts.message ?? {}) });
  if (opts.via === "voice") void queueSpeech(() => speakPhrase(id, p, opts.lang, opts.extra));
  return display;
}

/** Render a phrase in the reply language and, when the traveller spoke and the speaker is on, speak it. */
export async function say(
  id: PhraseId,
  p: Parameters<typeof tripValues>[1],
  opts: { via: "voice" | "chat"; lang: ReplyLang; message?: Partial<ChatMessage> | false; extra?: PhraseValues; immediate?: boolean },
): Promise<string> {
  const values = { ...tripValues({ lang: opts.lang, today: today() }, p), ...(opts.extra ?? {}) };
  const { display } = renderPhrase(id, opts.lang, values);
  if (opts.message !== false) addMessage({ role: "assistant", text: display, via: opts.via, kind: "text", ...(opts.message ?? {}) });
  if (opts.via === "voice") await speakPhrase(id, p, opts.lang, opts.extra, opts.immediate);
  return display;
}

export async function speakPhrase(id: PhraseId, p: Parameters<typeof tripValues>[1], lang: ReplyLang, extra?: PhraseValues, immediate = false) {
  const s = getState();
  if (!s.settings.speaker) return; // speaker off: nothing is sent to text-to-speech
  if (turnStartedAt < haltedAt && id !== "first_mic") return; // Home was pressed: the turn stays silent
  const ttsLang = ttsLangFor(id, lang);
  const values = { ...tripValues({ lang: ttsLang, today: today() }, p), ...(extra ?? {}) };
  const { tts } = renderPhrase(id, ttsLang, values);
  const prevVoice = s.voice;
  setState({ voice: "responding" });
  await speak({ text: tts, lang: ttsLang, phraseId: id, rate: s.settings.speed, immediate });
  // go back to what was happening before (still processing if the search is running)
  if (getState().voice === "responding") setState({ voice: prevVoice === "responding" ? "idle" : getState().busy && prevVoice === "processing" ? "processing" : prevVoice === "processing" ? "idle" : prevVoice });
}

/** The exact words and speech language a fixed line will be spoken with. */
export function lineFor(id: PhraseId, lang: ReplyLang) {
  const ttsLang = ttsLangFor(id, lang);
  return { text: renderPhrase(id, ttsLang, tripValues({ lang: ttsLang, today: today() }, {})).tts, lang: ttsLang };
}

/** Is the Gemini clip for this fixed line already loaded (so it can start inside the tap)? */
export function lineReady(id: PhraseId, lang: ReplyLang) {
  const l = lineFor(id, lang);
  return hasClip(l.text, l.lang);
}

/** Load line 1 ahead of time (cached clips only, never the daily quota), so it can start inside the mic tap. */
export function preloadFirstLine() {
  for (const lang of ["hinglish", "english"] as ReplyLang[]) {
    const l = lineFor("first_mic", lang);
    void preloadClip("first_mic", l.text, l.lang);
  }
  // the questions and the "didn't catch that" line too, so they start at once (cached clips only)
  setTimeout(() => {
    for (const id of ["ask_date", "ask_to", "ask_from", "not_understood"] as PhraseId[]) {
      for (const lang of ["hinglish", "hindi", "english"] as ReplyLang[]) {
        const l = lineFor(id, lang);
        void preloadClip(id, l.text, l.lang);
      }
    }
  }, 1500);
}

/** Speak taps too once the conversation is in voice (summary, confirmation), not only spoken turns. */
function voiceSession(via: "voice" | "chat") {
  return via === "voice" || getState().mode === "voice";
}

// ---------------------------------------------------------------- trip helpers

export function tripKey(t: Trip) {
  return [t.from, t.to, t.date, t.classCode ?? "", t.timing ?? "", t.passengers].join("|");
}

export function selectedResult(s: AppState = getState()): TrainResult | null {
  if (!s.results || !s.trip.trainNumber) return null;
  return s.results.find((r) => r.train.number === s.trip.trainNumber) ?? null;
}

/** The single booking view model: every screen and spoken line reads this. */
export function bookingView(s: AppState = getState()) {
  const r = selectedResult(s);
  if (!r || !s.trip.date) return null;
  const classCode = (s.trip.classCode && r.train.classes.some((c) => c.code === s.trip.classCode) ? s.trip.classCode : r.classCode) as ClassCode;
  const cls = classOf(r.train, classCode);
  const seat = cls.seats.find((x) => x.id === s.trip.seatId) ?? cls.seats[0];
  const fare = fareFor(r.train, classCode, s.trip.passengers || 1);
  return { result: r, train: r.train, classCode, cls, seat, fare, date: s.trip.date, traveller: s.traveller, durationMin: r.durationMin, source: r.train.source };
}

function missingSlot(t: Trip): "to" | "from" | "date" | null {
  if (!t.to) return "to";
  if (!t.from) return "from";
  if (!t.date) return "date";
  return null;
}

// ---------------------------------------------------------------- the turn

interface Understanding {
  intent: "trip" | "tatkal" | "out_of_scope" | "payment" | "human" | "repeat" | "select" | "confirm" | "deny" | "ask_train" | "unknown";
  slots: Partial<Pick<Trip, "from" | "to" | "date" | "classCode" | "passengers" | "timing">>;
  select_index: number | null;
  train_hint: string | null;
  station_options: [string, string] | null;
  station_role: "from" | "to" | null;
  confidence: number;
  lang: ReplyLang;
  reply: string; // on-screen reply (small talk / scope answers)
  spoken_reply: string; // ≤ 25 words
  stations?: { code: string; name: string; city: string; hi?: string }[];
}

const UNDERSTAND_TIMEOUT_MS = 4000; // then the fast parser and one clarifying question
const TRAINS_TIMEOUT_MS = 9000;

async function understand(text: string, timeoutMs = UNDERSTAND_TIMEOUT_MS): Promise<Understanding> {
  const s = getState();
  debugMark("understandStart");
  const res = await fetch("/api/understand", {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "Content-Type": "application/json", "x-session-id": s.sessionId ?? "" },
    body: JSON.stringify({
      transcript: text,
      trip: s.trip,
      pending: s.pending,
      today: today(),
      replyLang: s.settings.replyLang,
      hasResults: Boolean(s.results?.length),
      onSummary: currentPath === "/booking/summary",
      history: s.messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
    }),
  });
  if (!res.ok) throw new Error(`understand ${res.status}`);
  const u = (await res.json()) as Understanding;
  rememberStations(u.stations);
  debugMark("understandEnd");
  return u;
}

type Alternative = { kind: "date"; date: string; reason: string } | { kind: "class"; classCode: ClassCode; reason: string } | null;
interface TrainsData { results: TrainResult[]; source: string; alternative: Alternative; stations?: { code: string; name: string; city: string }[]; noData?: boolean }

function rememberStations(list: { code: string; name: string; city: string; hi?: string }[] | undefined) {
  if (!list?.length) return;
  registerStations(list);
  setState({ stations: learnedStations() });
}

// Searches already started (while the traveller was still speaking, or a moment ago), reused for 60 s
const inflight = new Map<string, { at: number; promise: Promise<TrainsData> }>();

/** Start the train search as soon as the words heard so far hold route and date (before the pause ends). */
export function prefetchFor(text: string) {
  try {
    const local = parseLocal(text, today());
    if (local.intent !== "trip" || local.stationOptions) return;
    const t = tripAfter(getState().trip, local, Boolean(getState().pending));
    if (!t.from || !t.to || !t.date || t.from === t.to) return;
    void fetchTrains({ ...t, trainNumber: undefined, seatId: undefined }).catch(() => undefined);
  } catch { /* prefetch is only a speed-up */ }
}

/** Train search with a timeout (shared by the prefetch and the turn). */
function fetchTrains(trip: Trip): Promise<TrainsData> {
  const key = tripKey(trip);
  const hit = inflight.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.promise;
  const promise = fetchTrainsNow(trip);
  inflight.set(key, { at: Date.now(), promise });
  promise.catch(() => inflight.delete(key));
  return promise;
}

/** The device has no connection: the only case that shows "Network dheema hai". */
export class OfflineError extends Error {}
/** Train data could not be read (server error after a retry): said honestly, never as a slow network. */
export class UnavailableError extends Error {}

export const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

async function fetchTrainsNow(trip: Trip): Promise<TrainsData> {
  debugMark("trainsStart");
  for (let attempt = 0; attempt < 2; attempt++) {
    if (isOffline()) throw new OfflineError("offline");
    let res: Response;
    try {
      res = await fetch("/api/trains", {
        method: "POST",
        signal: AbortSignal.timeout(TRAINS_TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "x-session-id": getState().sessionId ?? "" },
        body: JSON.stringify({ trip }),
      });
    } catch {
      if (isOffline()) throw new OfflineError("offline");
      if (attempt === 0) continue; // one retry on a timeout or dropped request
      throw new UnavailableError("unreachable");
    }
    if (!res.ok) {
      debugNote(`train search: HTTP ${res.status}`);
      if (attempt === 0 && res.status >= 500) continue;
      throw new UnavailableError(String(res.status));
    }
    const data = (await res.json()) as TrainsData & { debug?: { kind: string; railcoreError: string | null; railcoreCallsToday: number | null } };
    if (data.debug) debugNote(`train search: ${data.debug.kind}${data.debug.railcoreError ? ` (Rail Core ${data.debug.railcoreError})` : ""}${data.debug.railcoreCallsToday != null && data.debug.railcoreCallsToday >= 0 ? `, Rail Core calls today ${data.debug.railcoreCallsToday}` : ""}`);
    rememberStations(data.stations);
    debugMark("trainsEnd");
    return data;
  }
  throw new UnavailableError("unreachable");
}

export interface TurnInput {
  text: string;
  via: "voice" | "chat";
  confidence?: number | null; // recognition confidence for voice
  structured?: Partial<Trip> & { routeOnly?: boolean }; // tap chips carry their values, no understanding needed
  silentUser?: boolean; // do not echo a user bubble
}

const LOW_CONFIDENCE = 0.5;

export async function handleTurn(input: TurnInput) {
  const s0 = getState();
  // one turn at a time; a turn that has been busy for more than 12 s is treated as finished
  if (s0.busy && Date.now() - busySince < 12_000) return;
  busySince = Date.now();
  turnStartedAt = Date.now();
  cancelQueuedSpeech();
  const via = input.via;
  let spec: { key: string; promise: Promise<TrainsData> } | null = null;
  setState({ mode: via, busy: true, voice: via === "voice" ? "processing" : s0.voice, dateChips: false });
  debugTurnStart();
  debugMark("processing");

  try {
    // Voice: nothing heard, or recognition confidence too low → recovery (screen 7), two in a row → typing
    if (via === "voice" && !input.structured) {
      const captured = input.text.trim();
      // low recognizer confidence alone is not "not understood": if the words name a place, a date or a clear
      // request, carry on (iOS often reports low confidence for Hindi words it got right)
      const lp = captured ? parseLocal(captured, today()) : null;
      const usable = Boolean(lp && (lp.from || lp.to || lp.date || lp.confirmStation || lp.unknownPlace || lp.intent !== "unknown"));
      const low = !captured || (!usable && input.confidence != null && input.confidence < LOW_CONFIDENCE);
      if (low) {
        const lang = replyLangFor(captured ? detectLang(captured) : s0.lastLang);
        const turns = s0.lowConfidenceTurns + 1;
        setState({ lowConfidenceTurns: turns, recovery: { reason: captured ? "low-confidence" : "no-speech", captured, confidence: input.confidence ?? null, at: nowISO() }, busy: false });
        if (turns >= 2) {
          logEvent("fallback_to_manual", { reason: "low_confidence" });
          setState({ composer: captured, voice: "manual", lowConfidenceTurns: 0 });
          go("/chat");
          await say("second_low_confidence", {}, { via, lang });
          setState({ voice: "idle" });
        } else {
          setState({ voice: "error" });
          go("/assistant/recovery");
      debugMark("recoveryShown");
          await say("not_understood", {}, { via, lang, message: false });
          setState({ voice: "error" });
        }
        return;
      }
    }

    if (getState().messages.length === 0) addMessage({ role: "assistant", text: GREETING, via: "chat" });
    // Typed words and chips are shown at once. Spoken words are saved only once they are understood as a real
    // request, so a garbled or misheard transcript never appears as the traveller's message.
    let userShown = false;
    const showUser = () => {
      if (userShown || input.silentUser) return;
      userShown = true;
      addMessage({ role: "user", text: input.text, via });
    };
    if (via === "chat" || input.structured) showUser();

    // Tap chips: values are known, no understanding call
    if (input.structured) {
      const lang = s0.lastLang;
      const trip = { ...s0.trip, ...input.structured };
      delete (trip as { routeOnly?: boolean }).routeOnly;
      if (input.structured.from && input.structured.to && input.structured.routeOnly) {
        trip.date = s0.trip.from === input.structured.from && s0.trip.to === input.structured.to ? s0.trip.date : undefined;
        trip.trainNumber = undefined;
      }
      setState({ trip, pending: null, lowConfidenceTurns: 0, recovery: null });
      await continueTrip(via, lang);
      return;
    }

    // The lexicon reads route and date at once: start the train search and show the "understood" line now,
    // while the model's understanding runs in parallel.
    const local = parseLocal(input.text, today());
    const pend = getState().pending;
    const llang = replyLangFor(local.lang);

    // answer to "Varanasi?" (medium-confidence station): Haan → use it, Nahi → ask which city with 3 closest
    if (pend?.slot === "station-confirm") {
      const yes = local.intent === "confirm" || /^(haan|haa|ha|han|yes|yeah|ji|sahi|हाँ|हां|जी)(?![\p{L}\p{M}])/iu.test(input.text.trim());
      const no = local.intent === "deny" || /^(nahi|nahin|no|nope|galat|नहीं|ना)(?![\p{L}\p{M}])/iu.test(input.text.trim());
      if (yes || no) {
        showUser();
        if (yes) {
          setState({ trip: { ...getState().trip, [pend.role]: pend.code, trainNumber: undefined, seatId: undefined }, pending: null });
          return await continueTrip(via, llang);
        }
        return await askWhichCity(pend.role, nearestTo(pend.heard, pend.code), via, llang);
      }
    }
    // a one-word answer to "Kahan se?" / "Kahan jaana hai?" / "Kaunsa shehar?" fills the asked role
    if (pend && (pend.slot === "from" || pend.slot === "to" || pend.slot === "station") && local.intent === "trip") {
      const role = pend.slot === "station" ? pend.role : pend.slot;
      const code = local.from && !local.to ? local.from : local.to && !local.from ? local.to : undefined;
      if (code) { local.from = role === "from" ? code : local.from === code ? undefined : local.from; local.to = role === "to" ? code : local.to === code ? undefined : local.to; }
      if (local.confirmStation) local.confirmStation.role = role;
      if (local.unknownPlace) local.unknownPlace.role = role;
    }
    // a new route said out loud starts a new trip: the date (and class, time) of the last search are not reused,
    // so "Delhi se Varanasi" is asked "Kab jaana hai?" instead of silently searching the old date
    const localTrip = tripAfter(getState().trip, local, Boolean(pend));
    if (local.from && local.to) setState({ trip: { ...localTrip } }); // a full new route replaces the old trip now
    // medium match ("varnan" → Varanasi?): ask once before searching
    if (local.intent === "trip" && local.confirmStation && !localTrip[local.confirmStation.role]) {
      showUser();
      setState({ trip: { ...localTrip, trainNumber: undefined, seatId: undefined }, lastLang: llang });
      const c = local.confirmStation;
      setState({ pending: { slot: "station-confirm", code: c.code, role: c.role, heard: c.heard } });
      // most answers are "haan": start that search now, so the results are ready when the traveller says it
      const guess = { ...localTrip, [c.role]: c.code, trainNumber: undefined, seatId: undefined } as Trip;
      if (guess.from && guess.to && guess.date && guess.from !== guess.to) void fetchTrains(guess).catch(() => undefined);
      debugMark("questionShown");
      await sayText(`${station(c.code).city}?`, via, llang, { kind: "station-confirm", data: { code: c.code, role: c.role } });
      return;
    }
    if (local.intent === "trip" && !local.stationOptions && !local.unknownPlace && localTrip.from && localTrip.to && localTrip.date && localTrip.from !== localTrip.to) {
      const t: Trip = { ...localTrip, trainNumber: undefined, seatId: undefined };
      setState({ trip: t, pending: null, loading: `Checking availability for ${t.from} to ${t.to}…` });
      spec = { key: tripKey(t), promise: fetchTrains(t) };
      spec.promise.catch(() => undefined);
      showUser();
      if (via === "voice") {
        const l = replyLangFor(local.lang);
        sayQueued("understood", { from: t.from, to: t.to, date: t.date, classCode: t.classCode }, { via, lang: l });
        understoodFor = tripKey(t);
      }
    }

    // a real place with no railway station (Gangtok, Shillong, Leh…): said honestly; the nearest city with a
    // station is offered with Haan / Nahi, or the traveller names another city
    if (local.intent === "trip" && local.noStation && !localTrip[local.noStation.role]) {
      const ns = local.noStation;
      showUser();
      setState({ trip: { ...localTrip, trainNumber: undefined, seatId: undefined }, lastLang: llang });
      const en = llang === "english";
      const place = en ? ns.city : ns.hi || ns.city;
      if (ns.nearest) {
        const near = station(ns.nearest).city;
        setState({ pending: { slot: "station-confirm", code: ns.nearest, role: ns.role, heard: ns.city } });
        debugMark("questionShown");
        const guess = { ...localTrip, [ns.role]: ns.nearest, trainNumber: undefined, seatId: undefined } as Trip;
        if (guess.from && guess.to && guess.date && guess.from !== guess.to) void fetchTrains(guess).catch(() => undefined);
        await sayText(en ? `${place} has no railway station. The nearest is ${near}. Search from there?` : `${place} mein railway station nahi hai. Sabse paas ${near} hai. Wahan ki train dekhun?`, via, llang, { kind: "station-confirm", data: { code: ns.nearest, role: ns.role } });
        return;
      }
      setState({ pending: { slot: ns.role }, loading: null });
      debugMark("questionShown");
      await sayText(en ? `${place} has no railway station. Say or type a nearby city.` : `${place} mein railway station nahi hai. Paas ka koi shehar boliye ya type kijiye.`, via, llang);
      return;
    }
    // a place in the origin/destination position that matches nothing: ask now with the 3 closest (no model wait)
    if (local.intent === "trip" && local.unknownPlace && !localTrip[local.unknownPlace.role]) {
      showUser();
      setState({ trip: { ...localTrip, trainNumber: undefined, seatId: undefined }, lastLang: llang });
      return await askWhichCity(local.unknownPlace.role, local.unknownPlace.nearest, via, llang);
    }
    // Fast path: the lexicon filled from, to and date (or recognised a clear request) → no model call at all.
    if (spec) {
      setState({ lastLang: llang, lowConfidenceTurns: 0, recovery: null });
      return await runSearch(via, llang, spec.promise);
    }

    // Route known, only the date (or passengers…) missing: ask the one question now (within a second), no model wait
    if (local.intent === "trip" && localTrip.from && localTrip.to && localTrip.from !== localTrip.to && !local.stationOptions && !local.unknownPlace && !local.confirmStation && !local.noStation) {
      showUser();
      setState({ trip: { ...localTrip, trainNumber: undefined, seatId: undefined }, lastLang: llang, lowConfidenceTurns: 0, recovery: null });
      return await continueTrip(via, llang);
    }

    // The lexicon's own reading, used when the model is slow or unavailable (free tier: daily limit, slow days).
    const localSlots: Understanding["slots"] = {};
    for (const k of ["from", "to", "date", "classCode", "timing", "passengers"] as const) {
      if (local[k] !== undefined) (localSlots as Record<string, unknown>)[k] = local[k];
    }
    const localU: Understanding = {
      intent: local.intent,
      slots: localSlots,
      select_index: local.selectIndex ?? null,
      train_hint: local.trainHint ?? null,
      station_options: local.stationOptions ?? null,
      station_role: null,
      confidence: 0.6,
      lang: local.lang,
      reply: "",
      spoken_reply: "",
    };
    const localUsable = local.intent !== "unknown" && (local.intent !== "trip" || Object.keys(localSlots).length > 0 || Boolean(local.stationOptions));
    // When the lexicon already has the whole trip the model gets 2 s, when it understood something usable 2.5 s
    // (results within about 3 s even when the free-tier model is slow); otherwise the full 8 s.
    const clearIntent = (["tatkal", "payment", "human", "out_of_scope", "repeat", "deny"] as const).includes(local.intent as "tatkal")
      || (local.intent === "select" && local.selectIndex !== undefined && Boolean(getState().results?.length))
      || (local.intent === "confirm" && (currentPath === "/booking/summary" || Boolean(getState().results?.length)));
    let u: Understanding;
    try {
      if (clearIntent) throw new Error("fast path"); // regex-clear request: answered without the model
      u = await understand(input.text, UNDERSTAND_TIMEOUT_MS);
    } catch {
      // understanding timed out or failed: carry on with what the lexicon understood
      if (spec) return await runSearch(via, replyLangFor(local.lang), spec.promise);
      // only a device with no connection hears "Network dheema hai"; otherwise carry on with the fast parser
      if (isOffline()) return await networkError(input.text, via);
      u = localU;
    }
    // the traveller's words are shown once they are understood as a real request (never garbled words)
    if (u.intent !== "unknown" || Object.keys(u.slots).length) showUser();
    const lang = replyLangFor(u.lang);
    setState({ lastLang: lang, lowConfidenceTurns: 0, recovery: null });

    if (spec && !["trip", "unknown"].includes(u.intent)) setState({ loading: null });
    switch (u.intent) {
      case "tatkal": {
        // On screen: PRD 6.2 reply. Spoken: phrase 13.
        addMessage({ role: "assistant", text: "Tatkal assist is not in this prototype. I can search normal trains instead.", via, kind: "tatkal" });
        if (via === "voice") await speakPhrase("tatkal", {}, lang);
        if (currentPath !== "/chat") go("/chat");
        return;
      }
      case "out_of_scope":
        await say("out_of_scope", {}, { via, lang });
        go("/chat");
        return;
      case "payment":
        await say("payment", {}, { via, lang });
        go("/chat");
        return;
      case "human":
        await say("human", {}, { via, lang });
        go("/chat");
        return;
      case "repeat":
        return await repeatTrip(u, via, lang);
      case "select":
      case "ask_train": {
        const res = getState().results;
        if (res?.length) {
          const idx = u.train_hint ? res.findIndex((r) => r.train.spokenName === u.train_hint || r.train.name === u.train_hint) : u.select_index ?? -1;
          const r = res[idx];
          if (r && u.intent === "ask_train") {
            await say("other_train", { train: r.train, fare: r.fare.total }, { via, lang });
            return;
          }
          if (r) return await selectTrain(r.train.number, via);
        }
        break;
      }
      case "confirm": {
        const st = getState();
        if (currentPath === "/booking/summary" && bookingView(st)) return await confirmBooking(via);
        if (st.results?.length && !st.trip.trainNumber) return await selectTrain(st.results[0].train.number, via);
        break;
      }
      case "deny": {
        addMessage({ role: "assistant", text: "Okay. Pick any train below, or tell me what to change.", via });
        return;
      }
      default:
        break;
    }

    // trip details (also the fall-through for select/confirm without context)
    // the lexicon's reading of the places wins over the model's (the model must not swap Varanasi for Nashik)
    const slots = { ...u.slots, ...(local.from ? { from: local.from } : {}), ...(local.to ? { to: local.to } : {}) };
    const merged = tripAfter(getState().trip, slots, Boolean(getState().pending));
    if (u.intent === "trip" || Object.keys(u.slots).length) {
      const changedRoute = merged.from !== getState().trip.from || merged.to !== getState().trip.to || merged.date !== getState().trip.date || merged.classCode !== getState().trip.classCode;
      setState({ trip: { ...merged, trainNumber: changedRoute ? undefined : merged.trainNumber, seatId: changedRoute ? undefined : merged.seatId } });
    }
    // a place neither the lexicon nor the model could resolve: "Kaunsa shehar?" with the 3 closest stations
    if (local.unknownPlace && !u.station_options && !getState().trip[local.unknownPlace.role]) {
      showUser();
      return await askWhichCity(local.unknownPlace.role, local.unknownPlace.nearest, via, lang);
    }
    if (u.station_options) {
      const pending: PendingQuestion = { slot: "station", options: u.station_options, role: u.station_role ?? (merged.to ? "from" : "to") };
      setState({ pending });
      logEvent("clarifying_question_asked", { slot: "station" });
      const [a, b] = u.station_options;
      await say("station_unclear", {}, { via, lang, extra: { option_1: station(a).name, option_2: station(b).name }, message: { kind: "station-choice", data: { options: u.station_options, role: pending.role } } });
      return;
    }
    if (u.intent === "unknown" && !Object.keys(u.slots).length) {
      // understood nothing useful: polite one-line apology and one fix
      if (via === "voice") {
        setState({ recovery: { reason: "low-confidence", captured: input.text, confidence: input.confidence ?? null, at: nowISO() }, voice: "error", lowConfidenceTurns: getState().lowConfidenceTurns + 1 });
        go("/assistant/recovery");
      debugMark("recoveryShown");
        await say("not_understood", {}, { via, lang, message: false });
        return;
      }
      addMessage({ role: "assistant", text: u.reply || renderPhrase("not_understood", lang).display, via });
      return;
    }
    await continueTrip(via, lang);
  } catch {
    // never a frozen screen: anything unexpected ends in the recovery state with the words kept
    setState({ loading: null });
    await networkError(input.text, via);
  } finally {
    setState((s) => ({ busy: false, voice: s.voice === "processing" ? "idle" : s.voice }));
    saveSession();
  }
}

let understoodFor: string | null = null;

async function networkError(text: string, via: "voice" | "chat") {
  const lang = replyLangFor(detectLang(text));
  if (!isOffline()) return notUnderstood(text, via, lang); // the network is fine: never blame it
  if (via === "voice") {
    setState({ recovery: { reason: "network", captured: text, confidence: null, at: nowISO() }, voice: "error" });
    go("/assistant/recovery");
      debugMark("recoveryShown");
    await say("network_error", {}, { via, lang, message: false });
    return;
  }
  addMessage({ role: "assistant", text: renderPhrase("network_error", lang).display, via, kind: "error", data: { retryText: text } });
}

/** Speak a short line that is not a fixed PRD phrase (station questions), showing it first. */
async function sayText(text: string, via: "voice" | "chat", lang: ReplyLang, message?: Partial<ChatMessage>) {
  addMessage({ role: "assistant", text, via, kind: "text", ...(message ?? {}) });
  if (via === "voice" && getState().settings.speaker) {
    setState({ voice: "responding" });
    await speak({ text, lang, rate: getState().settings.speed });
    if (getState().voice === "responding") setState({ voice: "idle" });
  }
}

/** Closest stations to a misheard word (for the "Kaunsa shehar?" chips). */
function nearestTo(heard: string, exclude?: string): string[] {
  return STATIONS.map((st) => ({ code: st.code, d: Math.min(...st.aliases.map((a) => placeDistance(heard, a))) }))
    .filter((x) => x.code !== exclude).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.code);
}

/** No match for a place: "Kaunsa shehar? Dobara boliye ya type kijiye" with the 3 closest stations as chips. */
async function askWhichCity(role: "from" | "to", options: string[], via: "voice" | "chat", lang: ReplyLang) {
  setState({ pending: { slot: "station", options, role }, loading: null });
  logEvent("clarifying_question_asked", { slot: "station" });
  debugMark("questionShown");
  const text = lang === "english" ? "Which city? Say it again or type it." : "Kaunsa shehar? Dobara boliye ya type kijiye.";
  await sayText(text, via, lang, { kind: "station-choice", data: { options, role } });
}

/** Something went wrong but the device is online: the honest "didn't catch that" recovery, not "network slow". */
async function notUnderstood(text: string, via: "voice" | "chat", lang: ReplyLang) {
  if (via === "voice") {
    setState({ recovery: { reason: "low-confidence", captured: text, confidence: null, at: nowISO() }, voice: "error" });
    go("/assistant/recovery");
    debugMark("recoveryShown");
    await say("not_understood", {}, { via, lang, message: false });
    return;
  }
  addMessage({ role: "assistant", text: renderPhrase("not_understood", lang).display, via, kind: "error", data: { retryText: text } });
}

/** Ask one missing detail, or search. */
async function continueTrip(via: "voice" | "chat", lang: ReplyLang) {
  const t = getState().trip;
  const missing = missingSlot(t);
  if (missing) {
    setState({ pending: { slot: missing } });
    logEvent("clarifying_question_asked", { slot: missing });
    const id: PhraseId = missing === "date" ? "ask_date" : missing === "from" ? "ask_from" : "ask_to";
    setState({ loading: null });
    debugMark("questionShown");
    await say(id, {}, { via, lang, message: { kind: missing === "date" ? "date-chips" : "text" } });
    return;
  }
  setState({ pending: null });
  // Phrase 2 (spoken and written) while the search runs; the speech never holds back the results
  if (via === "voice" && understoodFor !== tripKey(t)) {
    sayQueued("understood", { from: t.from, to: t.to, date: t.date, classCode: t.classCode }, { via, lang });
    understoodFor = tripKey(t);
  }
  await runSearch(via, lang);
}

export async function runSearch(via: "voice" | "chat", lang: ReplyLang = getState().lastLang, pre?: Promise<TrainsData>) {
  const t = getState().trip;
  if (!t.from || !t.to || !t.date) return;
  const loadingText = `Checking availability for ${t.from} to ${t.to}…`;
  setState({ loading: loadingText });
  let results: TrainResult[] = [];
  let source = "Sample data";
  let alternative: Alternative = null;
  let noData = false;
  try {
    const data = await (pre ?? fetchTrains(t));
    results = data.results;
    source = data.source;
    alternative = data.alternative;
    noData = Boolean(data.noData);
    const why = (data as { debug?: { railcoreError?: string | null } }).debug?.railcoreError ?? "";
    if (/^429|DAILY_BUDGET/.test(why) && !railLimitShown) {
      // tell the traveller once: live train data is used up for today, sample data is shown (searches keep working)
      railLimitShown = true;
      addMessage({ role: "assistant", text: "Live train data (Rail Core) has used today's 100 searches. Until midnight IST you'll see labelled sample trains — voice and search keep working as usual.", via: "chat", kind: "text" });
    }
  } catch (e) {
    setState({ loading: null });
    if (!(e instanceof OfflineError)) return showNoData(t, via, true);
    if (via === "voice") {
      setState({ recovery: { reason: "network", captured: getState().messages.filter((m) => m.role === "user").at(-1)?.text ?? "", confidence: null, at: nowISO() }, voice: "error" });
      go("/assistant/recovery");
      debugMark("recoveryShown");
      sayQueued("network_error", {}, { via, lang, message: false });
    } else addMessage({ role: "assistant", text: renderPhrase("network_error", lang).display, via, kind: "error", data: { retrySearch: true } });
    return;
  }
  setState({ loading: null });
  if (noData) return showNoData(t, via, false);

  if (!results.length) {
    setState({ results: null, resultsFor: null });
    go("/chat");
    debugMark("resultsShown");
    const alt = alternative as { kind: "date"; date: string; reason: string } | { kind: "class"; classCode: ClassCode; reason: string } | null;
    const altDate = alt && alt.kind === "date" ? alt.date : null;
    const msg: Partial<ChatMessage> = { kind: "no-trains", data: { alternative, trip: t } };
    if (altDate && t.classCode) {
      sayQueued("no_trains", { classCode: t.classCode }, { via, lang, message: msg, extra: { date: spokenDayFor(t.date, lang), alt_date: spokenDayFor(altDate, lang) } });
    } else {
      addMessage({ role: "assistant", text: noTrainsText(t, alt), via, ...msg });
    }
    return;
  }
  const first = results[0];
  const brief = renderPhrase("results_brief", lang, tripValues({ lang, today: today() }, { n: results.length, train: first.train, fare: first.fare.total }));
  const ttsLang = ttsLangFor("results_brief", lang);
  const tts = renderPhrase("results_brief", ttsLang, tripValues({ lang: ttsLang, today: today() }, { n: results.length, train: first.train, fare: first.fare.total })).tts;
  setState({
    results,
    resultsSource: source,
    resultsFor: tripKey(t),
    showMore: false,
    trip: { ...t, trainNumber: undefined, seatId: undefined },
    brief: { display: brief.display, tts, lang: ttsLang, phraseId: "results_brief", durationSec: null },
  });
  addMessage({ role: "assistant", text: introText(results.length, t.date), via, kind: "results", data: { from: t.from, to: t.to, n: results.length } });
  logEvent("options_shown", { n: results.length });
  go("/chat");
  debugMark("resultsShown");
  // screen first, then speech: the brief follows the "understood" line in the queue
  if (via === "voice") void queueSpeech(() => playBriefNow());
}

/** Routes that always have live or labelled sample data (offered when a route has none). */
export const DEMO_ROUTES: { from: string; to: string; label: string }[] = [
  { from: "NDLS", to: "ALJN", label: "Delhi → Aligarh" },
  { from: "NDLS", to: "BSB", label: "Delhi → Varanasi" },
  { from: "NDLS", to: "LKO", label: "Delhi → Lucknow" },
  { from: "NDLS", to: "AGC", label: "Delhi → Agra" },
  { from: "NDLS", to: "JP", label: "Delhi → Jaipur" },
  { from: "CSMT", to: "PUNE", label: "Mumbai → Pune" },
  { from: "CSMT", to: "MAO", label: "Mumbai → Goa" },
];

/** No live or sample data for this route (or the data service could not be read): said honestly, never "network slow". */
function showNoData(t: Trip, via: "voice" | "chat", unavailable: boolean) {
  setState({ results: null, resultsFor: null, recovery: null, voice: via === "voice" ? "idle" : getState().voice });
  go("/chat");
  debugMark("resultsShown");
  const route = `${station(t.from!).city} → ${station(t.to!).city}`;
  const text = unavailable
    ? `I couldn't read train data for ${route} just now. These routes have data you can try:`
    : `There's no live or sample train data for ${route} in this prototype right now. These routes have data:`;
  addMessage({ role: "assistant", text, via, kind: "no-data", data: { routes: DEMO_ROUTES.filter((r) => !(r.from === t.from && r.to === t.to)) } });
}

export async function playBrief() {
  cancelQueuedSpeech();
  return playBriefNow();
}

async function playBriefNow() {
  const s = getState();
  if (!s.brief) return;
  if (!s.settings.speaker) return;
  setState({ voice: "responding" });
  await speak({ text: s.brief.tts, lang: s.brief.lang, phraseId: "results_brief", rate: s.settings.speed });
  const b = getState().brief;
  if (b && lastDurationSec) setState({ brief: { ...b, durationSec: lastDurationSec } });
  if (getState().voice === "responding") setState({ voice: "idle" });
}

function spokenDayFor(iso: string, lang: ReplyLang) {
  return tripValues({ lang, today: today() }, { date: iso }).date as string;
}

/** D2: "Got it! Found {n} direct trains for {Day}, {d} {Mon}. Here are the top recommendations for you:" */
export function introText(n: number, date: string) {
  return `Got it! Found ${n} direct ${n === 1 ? "train" : "trains"} for ${shortDate(date)}. Here are the top recommendations for you:`;
}

function noTrainsText(t: Trip, alt: { kind: "date"; date: string; reason: string } | { kind: "class"; classCode: ClassCode; reason: string } | null) {
  const what = t.classCode ? `${t.classCode} trains` : "trains";
  if (!alt) return `No ${what} from ${station(t.from!).name} to ${station(t.to!).name} on ${shortDate(t.date!)} in the sample data.`;
  if (alt.kind === "date") return `No ${what} on ${shortDate(t.date!)}. ${alt.reason} The nearest date is ${shortDate(alt.date)}.`;
  return `${alt.reason} ${alt.classCode} is available on ${shortDate(t.date!)}.`;
}

// ---------------------------------------------------------------- selection, summary, booking

export async function selectTrain(trainNumber: string, via: "voice" | "chat") {
  markActivity();
  const s = getState();
  const r = s.results?.find((x) => x.train.number === trainNumber);
  if (!r) return;
  const cls = classOf(r.train, r.classCode);
  setState({ trip: { ...s.trip, trainNumber, classCode: s.trip.classCode ?? undefined, seatId: cls.seats[0].id } });
  logEvent("option_chosen", { index: s.results!.indexOf(r) });
  saveSession();
  go("/booking/summary");
  logEvent("readback_shown", {});
  const v = bookingView();
  if (v && voiceSession(via)) {
    // screen first (above), then speech
    await say("summary", { train: v.train, date: v.date, seat: v.seat, fare: v.fare.total }, { via: "voice", lang: getState().lastLang, message: via === "voice" ? undefined : false });
    if (via === "voice") setState({ awaitingConfirm: true });
  }
}

export function setSeat(seatId: string) {
  setState((s) => ({ trip: { ...s.trip, seatId } }));
  logEvent("readback_edited", { field: "seat" });
  saveSession();
}

export function setClass(classCode: ClassCode) {
  setState((s) => ({ trip: { ...s.trip, classCode, seatId: undefined, trainNumber: undefined } }));
  logEvent("readback_edited", { field: "class" });
}

export async function confirmBooking(via: "voice" | "chat") {
  markActivity();
  const s = getState();
  const v = bookingView(s);
  if (!v || !s.sessionId || s.busy) return;
  setState({ busy: true });
  stopSpeaking("done");
  try {
    const res = await fetch("/api/demo-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-session-id": s.sessionId },
      body: JSON.stringify({
        sessionId: s.sessionId,
        trainNumber: v.train.number,
        source: v.source,
        train: v.source === "Rail Core" ? v.train : undefined,
        date: v.date,
        classCode: v.classCode,
        seatId: v.seat.id,
        passengers: s.trip.passengers || 1,
        traveller: s.traveller,
        expectedTotal: v.fare.total,
      }),
    });
    if (!res.ok) throw new Error(String(res.status));
    const { booking } = (await res.json()) as { booking: DemoBooking };
    setState((st) => ({ lastConfirmed: booking, bookings: [booking, ...st.bookings.filter((b) => b.reference !== booking.reference)] }));
    logEvent("readback_accepted", {});
    logEvent("booking_completed", { source: booking.source });
    addMessage({ role: "assistant", text: renderPhrase("confirmed", s.lastLang, { ref: booking.reference }).display, via });
    saveSession(true);
    go("/booking/confirmed");
    if (voiceSession(via)) await speakPhrase("confirmed", { ref: booking.reference }, s.lastLang);
  } catch {
    const lang = s.lastLang;
    const offline = isOffline();
    addMessage({ role: "assistant", text: offline ? renderPhrase("network_error", lang).display : "The demo booking couldn't be saved just now. Please try again.", via, kind: "error", data: { retryConfirm: true } });
    setState({ saveError: true });
    if (offline && voiceSession(via)) await speakPhrase("network_error", {}, lang);
    throw new Error("booking_failed");
  } finally {
    setState({ busy: false });
  }
}

async function repeatTrip(u: Understanding, via: "voice" | "chat", lang: ReplyLang) {
  await refreshBookings();
  const last = getState().bookings[0] ?? getState().lastConfirmed;
  if (!last) {
    addMessage({ role: "assistant", text: "There is no earlier demo booking yet, so I'll search fresh.", via });
    setState({ trip: mergeTrip(getState().trip, u.slots) });
    return await continueTrip(via, lang);
  }
  const date = u.slots.date ?? getState().trip.date;
  const trip: Trip = { ...initialTrip(), from: last.train.from, to: last.train.to, classCode: last.classCode, passengers: 1, date };
  setState({ trip, traveller: { ...last.traveller } });
  if (!date) return await continueTrip(via, lang);
  // search silently, then pick the same train if it runs that day
  const res = await fetch("/api/trains", { method: "POST", headers: { "Content-Type": "application/json", "x-session-id": getState().sessionId ?? "" }, body: JSON.stringify({ trip }) }).catch(() => null);
  if (!res || !res.ok) return await networkError(`${last.train.from} ${last.train.to}`, via);
  const data = (await res.json()) as { results: TrainResult[]; source: string };
  const same = data.results.find((r) => r.train.number === last.train.number) ?? data.results[0];
  if (!same) {
    setState({ trip: { ...trip, classCode: undefined } });
    return await runSearch(via, lang);
  }
  const seatPos = last.seat.position;
  const cls = classOf(same.train, same.classCode);
  const seat = cls.seats.find((x) => x.position === seatPos) ?? cls.seats[0];
  setState({ results: data.results, resultsSource: data.source, resultsFor: tripKey(trip), trip: { ...trip, trainNumber: same.train.number, seatId: seat.id } });
  go("/booking/summary");
  logEvent("readback_shown", { repeat: true });
  await say("repeat_trip", { train: same.train, classCode: same.classCode, date, firstName: last.traveller.firstName }, { via, lang });
  if (via === "voice") setState({ awaitingConfirm: true });
}

// ---------------------------------------------------------------- resets

export function resetConversation() {
  stopSpeaking("navigate");
  cancelQueuedSpeech();
  understoodFor = null;
  inflight.clear();
  setState({
    messages: [],
    trip: initialTrip(),
    results: null,
    resultsSource: null,
    resultsFor: null,
    brief: null,
    pending: null,
    recovery: null,
    composer: "",
    transcript: "",
    interim: "",
    lowConfidenceTurns: 0,
    voice: "idle",
    loading: null,
    dateChips: false,
    busy: false,
    awaitingConfirm: false,
    listenNote: null,
    soundHint: null,
    // the next mic tap behaves like a first use: "Kahan chalna hai?", then listen
    firstMicDone: false,
  });
  saveSession(true);
}

/** A selected train that is not booked yet (Start over asks before clearing it). */
export function hasUnfinishedBooking(s: AppState = getState()) {
  return Boolean(s.trip.trainNumber) && currentPath !== "/booking/confirmed";
}

/** Home: Voice Idle, keeping the conversation. */
export function goHome() {
  go("/assistant");
}

export function primeAudio() {
  unlockAudio();
}

// ---------------------------------------------------------------- quick chips (Screen 4) and greeting

export const GREETING = "Namaste! 🙏 How can I help you plan your journey today?";

export function ensureGreeting() {
  if (getState().messages.length === 0) addMessage({ role: "assistant", text: GREETING, via: "chat" });
}

/** Tatkal (quick chip or "+"): the PRD reply, never a Tatkal feature. */
export async function tatkalReply(via: "voice" | "chat", userText = "Tatkal Availability") {
  ensureGreeting();
  addMessage({ role: "user", text: userText, via });
  addMessage({ role: "assistant", text: "Tatkal assist is not in this prototype. I can search normal trains instead.", via, kind: "tatkal" });
  if (via === "voice") await speakPhrase("tatkal", {}, getState().lastLang);
}

/** "Search normal trains" after a Tatkal reply. */
export async function offerNormalSearch(via: "voice" | "chat") {
  const t = getState().trip;
  addMessage({ role: "user", text: "Search normal trains", via });
  if (t.from && t.to && t.date) return runSearch(via);
  setState({ busy: true });
  try {
    await continueTripPublic(via);
  } finally {
    setState({ busy: false });
  }
}

export async function continueTripPublic(via: "voice" | "chat") {
  return continueTrip(via, getState().lastLang);
}

export function foodOptions() {
  const res = getState().results;
  addMessage({ role: "user", text: "Food Options", via: "chat" });
  addMessage({ role: "assistant", text: "Food on the trains shown (sample data):", via: "chat", kind: "food", data: { numbers: (res ?? []).slice(0, 3).map((r) => r.train.number) } });
}

export function compareFares() {
  const res = getState().results;
  addMessage({ role: "user", text: "Compare Fares", via: "chat" });
  addMessage({ role: "assistant", text: "Fares for the trains shown (sample data, per passenger):", via: "chat", kind: "compare", data: { numbers: (res ?? []).slice(0, 2).map((r) => r.train.number) } });
}
