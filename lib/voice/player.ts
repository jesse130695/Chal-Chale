"use client";

// Speech output. The Gemini key is on the free tier (10 speech requests a day), so Gemini's voice is used only for the
// fixed phrase lines, which are generated once and cached; every line with trip details uses the browser voice.
// Gemini audio is played with the Web Audio API so the orb's responding state follows the real output level.
// If /api/speak fails, is over its daily limit or takes over 2.5 s, the browser voice speaks instead, silently.

import type { ReplyLang } from "../types";
import { logEvent } from "../events";
import { PHRASES, type PhraseId } from "./phrases";

type LevelFn = (level: number) => void;

let ctx: AudioContext | null = null;
let current: { source?: AudioBufferSourceNode; abort?: AbortController; utterance?: SpeechSynthesisUtterance; raf?: number; resolve?: () => void } | null = null;
let levelListener: LevelFn | null = null;

export function onOutputLevel(fn: LevelFn | null) {
  levelListener = fn;
}

function audioContext(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}

/** Call from a user gesture (mic tap, chip tap) so iOS/Chrome allow audio later. */
export function unlockAudio() {
  try {
    const c = audioContext();
    if (c.state === "suspended") void c.resume();
  } catch {
    /* no Web Audio: fallback voice only */
  }
}

export interface SpeakOptions {
  text: string; // words only (may contain <short pause> tags)
  lang: ReplyLang;
  phraseId?: string;
  rate: number; // 0.85 | 1 | 1.15
  timeoutMs?: number;
}

/** Stop any speech now (mic, pause, done). Resolves the pending speak() promise. */
export function stopSpeaking(reason: "mic" | "pause" | "done" | "navigate" = "mic") {
  if (!current) return;
  const c = current;
  current = null;
  try { c.abort?.abort(); } catch { /* ignore */ }
  try { c.source?.stop(); } catch { /* ignore */ }
  if (c.utterance && typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  if (c.raf) cancelAnimationFrame(c.raf);
  levelListener?.(0);
  logEvent("speech_interrupted", { reason });
  c.resolve?.();
}

export function isSpeaking() {
  return current !== null;
}

/** Duration in seconds of the last decoded clip (for the voice brief pill). */
export let lastDurationSec: number | null = null;

export async function speak(opts: SpeakOptions): Promise<"gemini" | "fallback" | "stopped" | "failed"> {
  stopSpeaking("mic");
  const abort = new AbortController();
  const me: NonNullable<typeof current> = { abort };
  current = me;
  const chars = opts.text.replace(/<[^>]+>/g, "").length;
  logEvent("tts_requested", { chars, phraseId: opts.phraseId ?? null });

  // Gemini only for cached fixed lines; trip-specific lines never spend the free-tier quota
  const useGemini = Boolean(opts.phraseId && (PHRASES as Record<string, { fixed: boolean }>)[opts.phraseId as PhraseId]?.fixed);
  let wav: ArrayBuffer | null = null;
  if (useGemini) try {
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
      wav = await res.arrayBuffer();
    }
  } catch {
    wav = null;
  }
  if (current !== me) return "stopped";

  if (wav) {
    try {
      const c = audioContext();
      if (c.state === "suspended") await c.resume();
      const buffer = await c.decodeAudioData(wav.slice(0));
      if (current !== me) return "stopped";
      lastDurationSec = buffer.duration / opts.rate;
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = opts.rate;
      const analyser = c.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyser.connect(c.destination);
      me.source = source;
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        levelListener?.(Math.min(1, Math.sqrt(sum / data.length) * 3.2));
        me.raf = requestAnimationFrame(tick);
      };
      await new Promise<void>((resolve) => {
        me.resolve = resolve;
        source.onended = () => resolve();
        source.start();
        tick();
      });
      if (me.raf) cancelAnimationFrame(me.raf);
      levelListener?.(0);
      if (current === me) {
        current = null;
        logEvent("tts_played", { chars, engine: "gemini" });
        return "gemini";
      }
      return "stopped";
    } catch {
      /* decode failed: use the fallback */
    }
  }

  // Browser voice: a soft female hi-IN or en-IN voice where the device offers one, at normal speed. No error is shown.
  if (typeof window === "undefined" || !window.speechSynthesis) {
    if (current === me) current = null;
    return "failed";
  }
  if (useGemini) logEvent("tts_fallback", { chars });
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
  await new Promise<void>((resolve) => {
    me.resolve = resolve;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    // no real output level is available from speechSynthesis, so the orb uses its idle look with gentle motion
    window.speechSynthesis.speak(u);
  });
  if (current === me) {
    current = null;
    logEvent("tts_played", { chars, engine: "browser" });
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
