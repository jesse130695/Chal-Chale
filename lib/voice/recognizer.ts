"use client";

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

export function recognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

let rec: Rec | null = null;
let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let raf = 0;
let finalText = "";
let interimText = "";
let confidences: number[] = [];
let altTexts: string[] = []; // up to 5 whole-utterance alternatives (maxAlternatives = 5), best first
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
export async function requestMic(): Promise<"granted" | "denied" | "unsupported"> {
  if (!navigator.mediaDevices?.getUserMedia) return "unsupported";
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    return "granted";
  } catch (e) {
    const name = (e as { name?: string }).name;
    return name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unsupported";
  }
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
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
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
  rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 5; // checked against the station lexicon: a misheard place name is often right in alternative 2–5
  rec.onresult = (e) => {
    if (gen !== generation || ended) return;
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        finalText = `${finalText} ${r[0].transcript}`.trim();
        // iOS WebKit reports confidence 0 (unknown): only real values count
        if (typeof r[0].confidence === "number" && r[0].confidence > 0) confidences.push(r[0].confidence);
      } else interim += r[0].transcript;
    }
    interimText = interim.trim();
    // whole-utterance alternatives: alternative k of every result in this session (falling back to the first)
    try {
      const n = Math.max(...Array.from({ length: e.results.length }, (_, i) => e.results[i].length));
      altTexts = Array.from({ length: Math.min(5, n) }, (_, k) =>
        Array.from({ length: e.results.length }, (_, i) => (e.results[i][k] ?? e.results[i][0]).transcript).join(" ").replace(/\s+/g, " ").trim(),
      ).filter((t, i, all) => t && all.indexOf(t) === i);
    } catch { altTexts = []; }
    h.onInterim(finalText, interimText);
    armEndpoint();
  };
  rec.onerror = (e) => {
    if (gen !== generation || ended) return;
    const kind = e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "no-speech" : e.error === "network" ? "network" : e.error === "aborted" ? "aborted" : "other";
    if (kind !== "aborted") h.onError(kind);
  };
  rec.onend = () => {
    if (gen !== generation || paused) return;
    finish();
  };
  try {
    rec.start();
  } catch {
    h.onError("other");
    return false;
  }
  // nothing said at all: end the session after 8 s (recovery screen)
  noSpeechTimer = setTimeout(() => { if (gen === generation && !ended && !`${finalText}${interimText}`.trim()) finishNow(); }, ENDPOINT.noSpeechMs);
  startLevel(h);
  return true;
}

/** Stop the recognizer now and deliver the words heard so far (end of speech detected by the app). */
function finishNow() {
  clearTimers();
  const r = rec;
  rec = null;
  if (r) { r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch { /* ignore */ } }
  finish();
}

function finish() {
  if (ended) return;
  ended = true;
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
export function cancelListening() {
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
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  handlers?.onLevel(0);
}

export function isListening() {
  return rec !== null && !ended;
}

export function isPaused() {
  return paused;
}
