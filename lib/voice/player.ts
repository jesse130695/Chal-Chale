"use client";

// Speech output.
// - Free tier: Gemini's voice (Sulafat) only for the fixed phrase lines, generated once and cached; every line with
//   trip details uses the browser voice (soft female hi-IN / en-IN where the device has one, normal speed).
// - iPhone: audio is unlocked inside the user's tap (Web Audio resumed, an <audio playsinline> element primed with
//   silence, speechSynthesis primed with a silent utterance). Gemini clips play through that <audio> element.
// - Listening always stops before the app speaks, so the app never transcribes its own voice.
// - Every playback has a time limit, so a blocked sound can never stall the flow; any failure falls back to the
//   browser voice silently, with no error on screen.

import type { ReplyLang } from "../types";
import { logEvent } from "../events";
import { debugMark, debugSet } from "../debug";
import { PHRASES, type PhraseId } from "./phrases";

type LevelFn = (level: number) => void;

let ctx: AudioContext | null = null;
let audioEl: HTMLAudioElement | null = null;
let elSource: MediaElementAudioSourceNode | null = null;
let analyser: AnalyserNode | null = null;
let unlocked = false;
let current: { abort?: AbortController; utterance?: SpeechSynthesisUtterance; raf?: number; resolve?: () => void; url?: string } | null = null;
let levelListener: LevelFn | null = null;
let beforeSpeak: (() => void) | null = null;

export function onOutputLevel(fn: LevelFn | null) {
  levelListener = fn;
}

/** Registered by the voice controller: stops the recognizer before any spoken reply. */
export function onBeforeSpeak(fn: (() => void) | null) {
  beforeSpeak = fn;
}

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

function audioContext(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    return ctx;
  } catch {
    return null;
  }
}

/** Call synchronously inside a tap (mic, chip, first tap anywhere) so iOS allows audio for the rest of the visit. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  try {
    const c = audioContext();
    if (c && c.state !== "running") void c.resume();
  } catch { /* ignore */ }
  try {
    if (!audioEl) {
      audioEl = new Audio();
      audioEl.setAttribute("playsinline", "");
      audioEl.setAttribute("webkit-playsinline", "");
      audioEl.preload = "auto";
    }
    if (!unlocked) {
      audioEl.src = SILENT_WAV;
      void audioEl.play().catch(() => undefined);
    }
  } catch { /* ignore */ }
  try {
    if (!unlocked && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
  } catch { /* ignore */ }
  unlocked = true;
  debugSet("audioUnlocked", true);
}

export function audioUnlocked() {
  return unlocked;
}

export interface SpeakOptions {
  text: string; // words only (may contain <short pause> tags)
  lang: ReplyLang;
  phraseId?: string;
  rate: number; // Gemini clips: 0.85 | 1 | 1.15; the browser voice always speaks at normal speed
  timeoutMs?: number;
}

/** Stop any speech now (mic, pause, done). Resolves the pending speak() promise. */
export function stopSpeaking(reason: "mic" | "pause" | "done" | "navigate" = "mic") {
  if (!current) return;
  const c = current;
  current = null;
  try { c.abort?.abort(); } catch { /* ignore */ }
  try { if (audioEl) { audioEl.pause(); audioEl.removeAttribute("src"); audioEl.load(); } } catch { /* ignore */ }
  if (c.utterance && typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  if (c.raf) cancelAnimationFrame(c.raf);
  if (c.url) URL.revokeObjectURL(c.url);
  levelListener?.(0);
  logEvent("speech_interrupted", { reason });
  c.resolve?.();
}

export function isSpeaking() {
  return current !== null;
}

/** Duration in seconds of the last Gemini clip (for the voice brief pill). */
export let lastDurationSec: number | null = null;

/** Resolve after `ms` at most, whatever happens (never let a blocked sound stall the flow). */
function withLimit(p: Promise<void>, ms: number): Promise<void> {
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))]);
}

export async function speak(opts: SpeakOptions): Promise<"gemini" | "fallback" | "stopped" | "failed"> {
  beforeSpeak?.(); // never record while speaking
  stopSpeaking("mic");
  const abort = new AbortController();
  const me: NonNullable<typeof current> = { abort };
  current = me;
  const chars = opts.text.replace(/<[^>]+>/g, "").length;
  logEvent("tts_requested", { chars, phraseId: opts.phraseId ?? null });

  // Gemini only for cached fixed lines; trip-specific lines never spend the free-tier quota
  const useGemini = Boolean(opts.phraseId && (PHRASES as Record<string, { fixed: boolean }>)[opts.phraseId as PhraseId]?.fixed);
  let wav: Blob | null = null;
  if (useGemini) {
    try {
      const timer = setTimeout(() => abort.abort(), opts.timeoutMs ?? 2500);
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: opts.text, language: opts.lang, phraseId: opts.phraseId }),
        signal: abort.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        if (res.headers.get("x-tts-cache") === "hit") logEvent("tts_cache_hit", { chars });
        wav = await res.blob();
      }
    } catch {
      wav = null;
    }
  }
  if (current !== me) return "stopped";

  if (wav && audioEl) {
    const played = await playElement(me, wav, opts.rate);
    if (played === "stopped") return "stopped";
    if (played === "ok") {
      if (current === me) current = null;
      logEvent("tts_played", { chars, engine: "gemini" });
      debugSet("lastVoice", "Gemini");
      return "gemini";
    }
    // could not play (blocked or failed): browser voice instead, silently
  }

  return speakBrowser(me, opts, chars, useGemini);
}

/** Gemini clip through the <audio playsinline> element; output level through Web Audio when it is running. */
async function playElement(me: NonNullable<typeof current>, wav: Blob, rate: number): Promise<"ok" | "failed" | "stopped"> {
  const el = audioEl!;
  const url = URL.createObjectURL(wav);
  me.url = url;
  try {
    el.src = url;
    el.playbackRate = rate;
    const c = audioContext();
    if (c && c.state === "running" && !elSource) {
      try {
        elSource = c.createMediaElementSource(el);
        analyser = c.createAnalyser();
        analyser.fftSize = 512;
        elSource.connect(analyser);
        analyser.connect(c.destination);
      } catch { elSource = null; analyser = null; }
    }
    const ended = new Promise<void>((resolve) => {
      me.resolve = resolve;
      el.onended = () => resolve();
      el.onerror = () => resolve();
    });
    await el.play();
    lastDurationSec = Number.isFinite(el.duration) ? el.duration / rate : null;
    if (analyser) {
      const data = new Uint8Array(analyser.fftSize);
      const a = analyser;
      const tick = () => {
        a.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
        levelListener?.(Math.min(1, Math.sqrt(sum / data.length) * 3.2));
        me.raf = requestAnimationFrame(tick);
      };
      tick();
    }
    const limit = ((lastDurationSec ?? 6) + 1.5) * 1000;
    await withLimit(ended, limit);
    if (me.raf) cancelAnimationFrame(me.raf);
    levelListener?.(0);
    URL.revokeObjectURL(url);
    return current === me ? "ok" : "stopped";
  } catch {
    URL.revokeObjectURL(url);
    return current === me ? "failed" : "stopped";
  }
}

async function speakBrowser(me: NonNullable<typeof current>, opts: SpeakOptions, chars: number, wasGemini: boolean): Promise<"fallback" | "stopped" | "failed"> {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    if (current === me) current = null;
    return "failed";
  }
  if (wasGemini) logEvent("tts_fallback", { chars });
  const plain = opts.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const u = new SpeechSynthesisUtterance(plain);
  u.lang = opts.lang === "english" ? "en-IN" : "hi-IN";
  u.rate = 1.0;
  u.pitch = 1.0;
  const voice = await pickVoice(u.lang as "hi-IN" | "en-IN");
  if (current !== me) return "stopped";
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  }
  me.utterance = u;
  lastDurationSec = null;
  debugSet("lastVoice", voice ? `Browser (${voice.name})` : "Browser (default voice)");
  const done = new Promise<void>((resolve) => {
    me.resolve = resolve;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    // no real output level is available from speechSynthesis, so the orb uses its idle look with gentle motion
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
  // iOS sometimes never fires onend: about 90 ms a character plus 2 s at most
  await withLimit(done, chars * 90 + 2000);
  if (current === me) {
    current = null;
    logEvent("tts_played", { chars, engine: "browser" });
    debugMark("spoke");
    return "fallback";
  }
  return "stopped";
}

// Known female voices on Android, Chrome, Windows, macOS and iOS; known male voices are avoided.
const FEMALE = /female|woman|swara|kalpana|lekha|veena|isha|neerja|heera|aditi|raveena|priya|kavya|ananya|shruti|google हिन्दी|google hindi|hi-in-x-hia|hi-in-x-hic|en-in-x-ena|en-in-x-enc|samantha|karen|moira|tessa|zira|aria|jenny|sonia/i;
const MALE = /\bmale\b|madhur|hemant|prabhat|rishi|ravi|aaditya|kunal|arjun|hi-in-x-hid|hi-in-x-hie|en-in-x-end|en-in-x-ene|daniel|alex|fred|david|mark|guy|ryan/i;

function voicesReady(): Promise<SpeechSynthesisVoice[]> {
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 400);
  });
}

/** Best soft female voice for the language: same locale first, then the other Indian locale, never a known male voice. */
export async function pickVoice(lang: "hi-IN" | "en-IN"): Promise<SpeechSynthesisVoice | null> {
  const voices = await voicesReady();
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
  const other = lang === "hi-IN" ? "en-in" : "hi-in";
  const score = (v: SpeechSynthesisVoice) => {
    let sc = 0;
    if (norm(v) === lang.toLowerCase()) sc += 10;
    else if (norm(v) === other) sc += 4;
    else if (norm(v).startsWith(lang.slice(0, 2).toLowerCase())) sc += 3;
    else return -100;
    if (FEMALE.test(v.name)) sc += 6;
    if (MALE.test(v.name)) sc -= 20;
    if (v.localService) sc += 1;
    return sc;
  };
  const ranked = voices.map((v) => ({ v, sc: score(v) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc);
  return ranked[0]?.v ?? null;
}
