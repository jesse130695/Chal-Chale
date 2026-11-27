"use client";

// Speech output: Gemini text-to-speech through /api/speak, played with the Web Audio API so the orb's responding state
// follows the real output level. Falls back to the browser's speechSynthesis if /api/speak fails or takes over 2.5 s.

import type { ReplyLang } from "../types";
import { logEvent } from "../events";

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

  let wav: ArrayBuffer | null = null;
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

  // Fallback: browser speech synthesis (female hi-IN / en-IN voice where the device offers one, rate 1.0)
  if (typeof window === "undefined" || !window.speechSynthesis) {
    if (current === me) current = null;
    return "failed";
  }
  logEvent("tts_fallback", { chars });
  const plain = opts.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const u = new SpeechSynthesisUtterance(plain);
  u.lang = opts.lang === "english" ? "en-IN" : "hi-IN";
  u.rate = 1.0;
  const voices = window.speechSynthesis.getVoices();
  const pick =
    voices.find((v) => v.lang.replace("_", "-").startsWith(u.lang) && /female|heera|lekha|kalpana|swara|neerja|veena|sangeeta|google हिन्दी/i.test(v.name)) ??
    voices.find((v) => v.lang.replace("_", "-").startsWith(u.lang));
  if (pick) u.voice = pick;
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
