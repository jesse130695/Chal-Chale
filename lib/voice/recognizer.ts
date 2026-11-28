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
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence: number }; length: number }>;
};

export interface RecognizerHandlers {
  onInterim: (finalText: string, interim: string) => void;
  onFinal: (finalText: string, confidence: number | null) => void; // called once when listening ends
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
let handlers: RecognizerHandlers | null = null;
let ended = false;
let paused = false;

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
  handlers = h;
  finalText = "";
  interimText = "";
  confidences = [];
  ended = false;
  paused = false;
  rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        finalText = `${finalText} ${r[0].transcript}`.trim();
        if (typeof r[0].confidence === "number" && r[0].confidence > 0) confidences.push(r[0].confidence);
      } else interim += r[0].transcript;
    }
    interimText = interim.trim();
    h.onInterim(finalText, interimText);
  };
  rec.onerror = (e) => {
    const kind = e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "no-speech" : e.error === "network" ? "network" : e.error === "aborted" ? "aborted" : "other";
    if (kind !== "aborted") h.onError(kind);
  };
  rec.onend = () => {
    if (paused) return;
    finish();
  };
  try {
    rec.start();
  } catch {
    h.onError("other");
    return false;
  }
  startLevel(h);
  return true;
}

function finish() {
  if (ended) return;
  ended = true;
  const text = `${finalText} ${interimText}`.trim();
  const conf = confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null;
  const h = handlers;
  stopAll(false);
  h?.onFinal(text, conf);
}

/** Pause: stop the recogniser but keep the transcript. */
export function pauseListening() {
  paused = true;
  try { rec?.stop(); } catch { /* ignore */ }
}

/** Resume after a pause, appending to the same transcript. */
export function resumeListening(lang: "hi-IN" | "en-IN") {
  if (!handlers) return;
  const keep = finalText;
  const h = handlers;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return;
  paused = false;
  rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        finalText = `${finalText} ${r[0].transcript}`.trim();
        if (r[0].confidence > 0) confidences.push(r[0].confidence);
      } else interim += r[0].transcript;
    }
    interimText = interim.trim();
    h.onInterim(finalText, interimText);
  };
  rec.onerror = (e) => { if (e.error !== "aborted") h.onError(e.error === "not-allowed" ? "denied" : "other"); };
  rec.onend = () => { if (!paused) finish(); };
  finalText = keep;
  try { rec.start(); } catch { /* ignore */ }
}

/** Done: stop and deliver the final transcript. */
export function doneListening() {
  if (paused) {
    paused = false;
    finish();
    return;
  }
  try { rec?.stop(); } catch { finish(); }
  // some engines never fire onend after stop(); make sure the turn completes quickly
  setTimeout(() => finish(), 400);
}

export function clearTranscript() {
  finalText = "";
  interimText = "";
  confidences = [];
  handlers?.onInterim("", "");
}

/** Cancel without delivering (back button, navigation). */
export function cancelListening() {
  ended = true;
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
