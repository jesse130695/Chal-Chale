"use client";

import { CloudRec, unlockCloudAudio } from "./cloud-rec";
import { debugNote } from "../debug";

// Speech input: the browser's SpeechRecognition (Hindi and English) plus a Web Audio AnalyserNode on the same
// microphone, so the orb, rings and waveform follow the real input level.

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};
type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; length: number; [k: number]: { transcript: string; confidence: number } }>;
};

/** End-of-speech detection in the app (iOS WebKit keeps the session open on silence and never ends it). */
export const ENDPOINT = { quietMs: 1200, quietCompleteMs: 800, noSpeechMs: 8000, maxSpeechMs: 10000 };

export interface RecognizerHandlers {
  /** true when the words so far already hold everything needed (from, to and date): submit after a shorter pause */
  isComplete?: (text: string) => boolean;
  /** words stopped for 0.4 s (true) or started again (false): the screen shows "processing" at once */
  onQuiet?: (quiet: boolean) => void;
  onInterim: (finalText: string, interim: string) => void;
  onFinal: (finalText: string, confidence: number | null, alternatives?: string[]) => void; // called once when listening ends
  onError: (kind: "denied" | "no-speech" | "network" | "unsupported" | "aborted" | "other") => void;
  onLevel: (level: number) => void;
}

const IS_IOS_EARLY = () => typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1));
export function recognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  // iPhone listens by recording the mic stream (cloud-rec.ts): it needs only getUserMedia and an audio context
  if (IS_IOS_EARLY() && typeof navigator.mediaDevices?.getUserMedia === "function" && (window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)) return true;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

let rec: Rec | null = null;
let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let raf = 0;
let finalText = "";
let interimText = "";
let confidences: number[] = [];
let altTexts: string[] = [];
let lastEndAt = 0; // when the previous recognizer was released

// iPhone: a recognizer started outside a tap (the automatic listen after "Kab jaana hai?") often hears nothing.
// So on iPhone the recognizer that was started by the tap is never stopped between turns: when the app has what
// it needs it is "parked" (kept running, its words ignored, the app's own voice included), and the next listen
// re-attaches to it, counting only results that arrive after that moment. Home, leaving the screen or 25 s
// without use stop it for real.
let currentLang: string | null = null;
let parked: { r: Rec; lang: string; seen: number; openText: string; openFinal: boolean; primed?: boolean; timer: ReturnType<typeof setTimeout> } | null = null;

// what the active recognizer had produced so far (so a parked one knows which results are old)
let lastSeen = { r: null as Rec | null, seen: 0, openText: "", openFinal: true };
function park(r: Rec, lang: string) {
  unpark(true);
  const known = lastSeen.r === r ? lastSeen : { seen: 0, openText: "", openFinal: true };
  const p = { r, lang, seen: known.seen, openText: known.openText, openFinal: known.openFinal, timer: setTimeout(() => unpark(true), 25_000) };
  r.onresult = (e) => {
    p.seen = e.results.length;
    const last = e.results[e.results.length - 1];
    p.openText = last ? last[0].transcript : "";
    p.openFinal = last ? last.isFinal : true;
  };
  r.onerror = () => undefined;
  r.onend = () => { if (parked === p) { clearTimeout(p.timer); parked = null; } };
  parked = p;
  debugNote("microphone kept open between turns");
}

function unpark(abort: boolean) {
  const p = parked;
  parked = null;
  if (!p) return null;
  clearTimeout(p.timer);
  if (abort) { p.r.onend = null; p.r.onresult = null; try { p.r.abort(); } catch { /* ignore */ } return null; }
  return p;
} // up to 5 whole-utterance alternatives (maxAlternatives = 5), best first
let handlers: RecognizerHandlers | null = null;
let ended = false;
let paused = false;
let quietTimer: ReturnType<typeof setTimeout> | null = null;
let softTimer: ReturnType<typeof setTimeout> | null = null;
let softQuiet = false;
let noSpeechTimer: ReturnType<typeof setTimeout> | null = null;
let maxTimer: ReturnType<typeof setTimeout> | null = null; // hard cap once words have started
let generation = 0; // callbacks from an older session are ignored

function clearTimers() {
  if (softTimer) clearTimeout(softTimer);
  softTimer = null;
  if (quietTimer) clearTimeout(quietTimer);
  if (noSpeechTimer) clearTimeout(noSpeechTimer);
  if (maxTimer) clearTimeout(maxTimer);
  quietTimer = null;
  noSpeechTimer = null;
  maxTimer = null;
}

/** Restart the silence timer after every new word. */
function armEndpoint() {
  if (quietTimer) clearTimeout(quietTimer);
  if (noSpeechTimer) { clearTimeout(noSpeechTimer); noSpeechTimer = null; }
  const text = `${finalText} ${interimText}`.trim();
  if (!text || paused) return;
  const wait = handlers?.isComplete?.(text) ? ENDPOINT.quietCompleteMs : ENDPOINT.quietMs;
  const gen = generation;
  const lastWordAt = Date.now();
  if (softQuiet) { softQuiet = false; handlers?.onQuiet?.(false); }
  if (softTimer) clearTimeout(softTimer);
  softTimer = setTimeout(() => { if (gen === generation && !ended && !paused) { softQuiet = true; handlers?.onQuiet?.(true); } }, 400);
  if (!maxTimer) maxTimer = setTimeout(() => { if (gen === generation && !ended && !paused) { debugMark("speechEnd", Date.now()); finishNow(); } }, ENDPOINT.maxSpeechMs);
  quietTimer = setTimeout(() => {
    if (gen !== generation || ended || paused) return;
    debugMark("speechEnd", lastWordAt);
    finishNow();
  }, wait);
}

function debugMark(k: string, at: number) {
  try { (window as unknown as { __ccMark?: (k: string, at?: number) => void }).__ccMark?.(k, at); } catch { /* debug only */ }
}

export async function checkPermission(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    const p = await navigator.permissions.query({ name: "microphone" as PermissionName });
    return p.state as "granted" | "denied" | "prompt";
  } catch {
    return "unknown";
  }
}

/** Ask for the microphone (only when the traveller taps the mic). */
/** iPhone and iPad (Safari and Chrome are both WebKit there). */
export const IS_IOS = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1));


/**
 * Asks for the microphone. Call it synchronously inside the mic tap (before any await): the browser shows its
 * permission popup only for a request that comes from a tap. On iPhone the stream is closed again at once: a
 * microphone stream left open next to speech recognition stops later sessions from hearing anything.
 */
/** iPhone: start the recognizer inside the tap itself (only a tap may start it) and keep it open; the listen that
 *  follows the spoken line attaches to it, so nothing has to start outside a tap. */
export function primeRecognizer(lang: string) {
  void lang; // iPhone now records from the open mic stream (cloud-rec.ts)

}
let tapPending = false; // a tap just happened: start a brand-new recognizer (allowed inside a tap)
export async function requestMic(fresh = false): Promise<"granted" | "denied" | "unsupported"> {
  if (fresh) tapPending = true;
  if (fresh && IS_IOS) unlockCloudAudio(); // inside the tap: the audio context for iPhone listening
  if (!navigator.mediaDevices?.getUserMedia) return IS_IOS ? "granted" : "unsupported";
  // every mic tap opens a fresh stream (inside the tap, where the browser always allows it); iPhone can leave an
  // older stream "live" but muted after the app has spoken, and recognition then hears nothing
  const usable = stream && stream.getAudioTracks().some((t) => t.readyState === "live" && !t.muted);
  if (fresh || !usable) {
    const old = stream;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream = next;
      if (old && old !== next) old.getTracks().forEach((t) => t.stop());
      debugNote(fresh ? "microphone ready (fresh for this tap)" : "microphone re-opened");
      return "granted";
    } catch (e) {
      const name = (e as { name?: string }).name;
      debugNote(`microphone permission: ${name}`);
      if (usable) return "granted";
      return name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unsupported";
    }
  }
  // one live microphone stream for the whole visit. On iPhone (Safari and Chrome) speech recognition hears
  // nothing unless the page holds a live microphone stream, and a stream asked for again outside a tap may
  // never start: so it is opened once, inside the first mic tap, and kept open.
  if (stream && stream.getAudioTracks().some((t) => t.readyState === "live")) return "granted";
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    debugNote("microphone allowed");
    return "granted";
  } catch (e) {
    const name = (e as { name?: string }).name;
    debugNote(`microphone permission: ${name}`);
    return name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unsupported";
  }
}

let wordDecay: ReturnType<typeof setInterval> | null = null;
let wordLvl = 0;
/** Level from incoming words (iPhone, where no separate microphone stream is opened). */
function wordLevel(h: RecognizerHandlers) {
  if (stream) return;
  wordLvl = 0.75;
  h.onLevel(wordLvl);
  if (!wordDecay) wordDecay = setInterval(() => { wordLvl *= 0.8; h.onLevel(wordLvl < 0.05 ? 0 : wordLvl); if (wordLvl < 0.05 && wordDecay) { clearInterval(wordDecay); wordDecay = null; } }, 90);
}

function startLevel(h: RecognizerHandlers) {
  if (!stream) return;
  if (ctx) { void ctx.close().catch(() => undefined); ctx = null; }
  try {
    ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      h.onLevel(paused ? 0 : Math.min(1, Math.sqrt(sum / data.length) * 4));
      raf = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    /* level not available: visuals stay calm rather than fake a reaction */
  }
}

/** Start listening. `lang` is hi-IN (Hindi and Hinglish) or en-IN. */
export function startListening(lang: "hi-IN" | "en-IN", h: RecognizerHandlers): boolean {
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => Rec) | undefined;
  if (!Ctor && !(IS_IOS && stream)) {
    h.onError("unsupported");
    return false;
  }
  if (rec) {
    rec.onend = null;
    rec.onresult = null;
    rec.onerror = null;
    try { rec.abort(); } catch { /* ignore */ }
    rec = null;
  }
  if (raf) cancelAnimationFrame(raf);
  clearTimers();
  generation += 1;
  const gen = generation;
  handlers = h;
  finalText = "";
  interimText = "";
  confidences = [];
  altTexts = [];
  softQuiet = false;
  ended = false;
  paused = false;
  // One listening session may need several recognizer instances: iPhone (Safari and Chrome) often ends or
  // errors right after start, or after a few silent seconds, before the traveller has said anything. Until words
  // are heard, such an end is not the traveller's turn ending: a fresh recognizer is started at once, up to the
  // 8 s no-speech limit. Only then (or after words) does the session end.
  const deadline = Date.now() + ENDPOINT.noSpeechMs;
  const heardAnything = () => Boolean(`${finalText} ${interimText}`.trim());
  let restarts = 0;
  const respawn = (why: string) => {
    if (gen !== generation || ended || paused) return;
    if (heardAnything() || Date.now() > deadline - 400 || restarts >= 12) { finish(); return; }
    restarts++;
    debugNote(`microphone restarted (${why})`);
    const old = rec;
    if (old) { old.onend = null; old.onresult = null; old.onerror = null; try { old.abort(); } catch { /* ignore */ } }
    rec = null;
    setTimeout(() => { if (gen === generation && !ended && !paused) spawn(); }, 180);
  };
  const spawn = () => {
    unpark(true);
    const reuse = null as null | { r: Rec; primed?: boolean; openFinal: boolean; seen: number; openText: string };
    tapPending = false;
    // iPhone always listens through the recorder. If the stream is not there yet (permission still settling),
    // wait for it instead of falling back to Safari's recognizer, which refuses outside a tap ("not-allowed")
    if (IS_IOS && !reuse && !(stream && stream.getAudioTracks().some((t) => t.readyState === "live"))) {
      debugNote("iPhone mic: waiting for the microphone stream");
      void requestMic().then((p) => {
        if (gen !== generation || ended) return;
        if (p === "granted" && stream) spawn();
        else h.onError(p === "denied" ? "denied" : "other");
      });
      return;
    }
    const r: Rec = reuse ? reuse.r : IS_IOS && stream ? (new CloudRec(stream) as unknown as Rec) : new Ctor!();
    if (r instanceof CloudRec) {
      (r as CloudRec).onlevel = (l) => h.onLevel(paused ? 0 : l);
      (r as CloudRec).onspeech = (on) => { if (on) { clearTimers(); } else h.onQuiet?.(true); };
    }
    // results from before this listen (the app's own voice) are ignored; if the last one was still open, only the
    // words added to it after this moment count
    const old = reuse && !reuse.primed;
    const base = old ? (reuse.openFinal ? reuse.seen : Math.max(0, reuse.seen - 1)) : 0;
    const skipPrefix = old && !reuse.openFinal ? reuse.openText : "";
    rec = r;
    currentLang = lang;
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 5; // checked against the station lexicon: a misheard place name is often right in alternative 2–5
    const keptFinal = finalText; // words from an earlier instance of this session stay
    r.onresult = (e) => {
      { const last = e.results[e.results.length - 1]; lastSeen = { r, seen: e.results.length, openText: last ? last[0].transcript : "", openFinal: last ? last.isFinal : true }; }
      if (gen !== generation || ended || rec !== r) return;
      let fin = keptFinal;
      let interim = "";
      const words = (i: number, k = 0) => {
        const raw = (e.results[i][k] ?? e.results[i][0]).transcript;
        return i === base && skipPrefix && raw.startsWith(skipPrefix) ? raw.slice(skipPrefix.length) : raw;
      };
      for (let i = base; i < e.results.length; i++) {
        const x = e.results[i];
        if (x.isFinal) {
          fin = `${fin} ${words(i)}`.trim();
          if (i >= e.resultIndex && typeof x[0].confidence === "number" && x[0].confidence > 0) confidences.push(x[0].confidence);
        } else interim += words(i);
      }
      finalText = fin;
      interimText = interim.trim();
      try {
        const n = Math.max(...Array.from({ length: e.results.length }, (_, i) => e.results[i].length));
        altTexts = Array.from({ length: Math.min(5, n) }, (_, k) =>
          `${keptFinal} ${Array.from({ length: Math.max(0, e.results.length - base) }, (_, i) => words(i + base, k)).join(" ")}`.replace(/\s+/g, " ").trim(),
        ).filter((t, i, all) => t && all.indexOf(t) === i);
      } catch { altTexts = []; }
      wordLevel(h);
      h.onInterim(finalText, interimText);
      if (r instanceof CloudRec) { finish(); return; } // one complete utterance: no extra pause needed
      armEndpoint();
    };
    // shown in the ?debug=1 log: does the recognizer receive sound at all?
    (r as unknown as { onaudiostart: () => void }).onaudiostart = () => debugNote("recognizer: sound received");
    (r as unknown as { onspeechstart: () => void }).onspeechstart = () => debugNote("recognizer: speech detected");
    r.onerror = (e) => {
      if (gen === generation) debugNote(`recognizer error: ${e.error}`);
      if (gen !== generation || ended || rec !== r) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        // a live, allowed microphone stream means permission is fine: this is a recognizer refusing to start
        // outside a tap, not the traveller turning the mic off. Try again instead of saying "Mic band hai".
        if (stream && stream.getAudioTracks().some((t) => t.readyState === "live") && !heardAnything()) return respawn(e.error);
        h.onError("denied");
        return;
      }
      // before any words: start again instead of failing (iOS reports aborted / no-speech / audio-capture early)
      if (!heardAnything()) return respawn(e.error);
      const kind = e.error === "no-speech" ? "no-speech" : e.error === "network" ? "network" : e.error === "aborted" ? "aborted" : "other";
      if (kind !== "aborted") h.onError(kind);
    };
    r.onend = () => {
      if (gen !== generation || paused || rec !== r) return;
      if (!heardAnything()) return respawn("ended early");
      finish();
    };
    if (reuse) {
      debugNote(`microphone listening (kept open, ${lang})`);
      return;
    }
    try {
      r.start();
      debugNote(restarts ? `microphone listening again (${lang})` : `microphone listening (${lang})`);
    } catch (e) {
      // the previous instance is still closing: try again in a moment
      if (restarts < 12) respawn(`start refused: ${(e as Error).name}`);
      else h.onError("other");
    }
  };
  // a recognizer started right after the previous one (or right after the app spoke) is often refused on iPhone:
  // wait for the audio to be released
  const since = Date.now() - lastEndAt;
  if (since < 350) setTimeout(() => { if (gen === generation && !ended && !paused) spawn(); }, 350 - since);
  else spawn();
  // nothing said at all: end the session after 8 s (recovery screen)
  noSpeechTimer = setTimeout(() => { if (gen === generation && !ended && !heardAnything()) finishNow(); }, ENDPOINT.noSpeechMs);
  startLevel(h);
  return true;
}

/** Stop the recognizer now and deliver the words heard so far (end of speech detected by the app). */
function finishNow() {
  clearTimers();
  // iPhone recorder: stop recording and let it deliver the transcribed words (onresult → finish)
  if (rec instanceof CloudRec) { (rec as CloudRec).stop(); return; }
  const r = rec;
  rec = null;
  if (r) {
    r.onend = null; r.onresult = null; r.onerror = null;
    try { r.abort(); } catch { /* ignore */ }
  }
  finish();
}

function finish() {
  if (ended) return;
  ended = true;
  lastEndAt = Date.now();
  clearTimers();
  const text = `${finalText} ${interimText}`.trim();
  const conf = confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null;
  const h = handlers;
  stopAll(false);
  h?.onFinal(text, conf, altTexts.length > 1 ? altTexts : undefined);
}

/** Pause: stop the recogniser but keep the transcript. */
export function pauseListening() {
  paused = true;
  clearTimers();
  try { rec?.stop(); } catch { /* ignore */ }
}

/** Resume after a pause, appending to the same transcript (same endpointing as a fresh session). */
export function resumeListening(lang: "hi-IN" | "en-IN") {
  if (!handlers) return;
  const keepFinal = `${finalText} ${interimText}`.trim();
  const h = handlers;
  const keptConf = confidences.slice();
  if (!startListening(lang, h)) return;
  finalText = keepFinal;
  confidences = keptConf;
  h.onInterim(finalText, "");
}

/** Done (✓, optional shortcut): stop and deliver the words heard so far, at once. */
export function doneListening() {
  paused = false;
  debugMark("speechEnd", Date.now());
  finishNow();
}

export function clearTranscript() {
  finalText = "";
  interimText = "";
  confidences = [];
  handlers?.onInterim("", "");
}

/** Cancel without delivering (back button, navigation, and before the app speaks). */
/** keepMic: on iPhone the running recognizer is kept open (parked) for the next listen instead of being ended,
 *  because a new one cannot be started outside a tap. Home and leaving pass false. */
export function cancelListening(keepMic = false) {
  void keepMic; unpark(true);
  if (!ended) lastEndAt = Date.now();
  ended = true;
  clearTimers();
  generation += 1;
  stopAll(true);
}

function stopAll(abort: boolean) {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (rec) {
    rec.onend = null;
    rec.onresult = null;
    rec.onerror = null;
    try { abort ? rec.abort() : rec.stop(); } catch { /* ignore */ }
  }
  rec = null;
  if (ctx) { void ctx.close().catch(() => undefined); ctx = null; }
  // the microphone stream stays open for the visit (see requestMic); only Home/leaving the page releases it
  handlers?.onLevel(0);
}

export function isListening() {
  return rec !== null && !ended;
}

export function isPaused() {
  return paused;
}
