"use client";

// Speech output.
// - Free tier: Gemini's voice (Sulafat) only for the fixed phrase lines, generated once and cached; every line with
//   trip details uses the browser voice (a soft female hi-IN / en-IN voice where the device has one, normal speed).
// - iPhone (Safari and Chrome, both WebKit): sound is allowed only from a real tap (click / touchend; a touchstart or
//   pointerdown does not count). Inside the tap the app plays the ONE shared <audio playsinline> element and speaks
//   with speechSynthesis, which unlocks both for the rest of the visit. Every Gemini line reuses that same element.
// - No Web Audio routing for playback: iOS can silence an element routed through an AudioContext.
// - The first line can start synchronously inside the tap (speak() calls play() / speechSynthesis.speak() before any
//   await when the clip is already loaded, or for the browser voice).
// - Gemini audio not ready within 1.5 s, or play() rejected or not started within 1.5 s → the same line at once with
//   the browser voice. Never silent unless the device has no voice at all (logged).
// - Listening always stops before the app speaks (onBeforeSpeak), so the app never transcribes its own voice.
// - Every step is written to the ?debug=1 panel.

import type { ReplyLang } from "../types";
import { logEvent } from "../events";
import { debugMark, debugNote, debugSet } from "../debug";
import { PHRASES, type PhraseId } from "./phrases";

type LevelFn = (level: number) => void;
type Result = "gemini" | "fallback" | "stopped" | "failed";

interface Current {
  id: number;
  abort?: AbortController;
  utterance?: SpeechSynthesisUtterance;
  levelTimer?: ReturnType<typeof setInterval>;
  finish?: () => void; // resolves the line's wait (stop or end)
}

let audioEl: HTMLAudioElement | null = null;
let current: Current | null = null;
let seq = 0;
let levelListener: LevelFn | null = null;
let beforeSpeak: (() => boolean | void) | null = null;
let soundProblem: ((why: string) => void) | null = null;

/** Registered by the app shell: a line could not be played (blocked, rejected or a speech error) → banner. */
export function onSoundProblem(fn: ((why: string) => void) | null) {
  soundProblem = fn;
}
const problem = (why: string) => { log(`sound problem: ${why}`); try { soundProblem?.(why); } catch { /* ignore */ } };
let synthUnlocked = false;
let lastCancelAt = 0;
const clips = new Map<string, string>(); // `${text}|${lang}` → blob URL of a cached Gemini clip

export const GEMINI_WAIT_MS = 1500;
export const PLAY_START_MS = 1500;

export function onOutputLevel(fn: LevelFn | null) {
  levelListener = fn;
}

/** Registered by the voice controller: stops the recognizer before any spoken reply. */
export function onBeforeSpeak(fn: (() => boolean | void) | null) {
  beforeSpeak = fn;
}

const log = (s: string) => debugNote(s);
const IOS = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1));
const errText = (e: unknown) => {
  const x = e as { name?: string; message?: string };
  return `${x?.name ?? "Error"}${x?.message ? `: ${x.message}` : ""}`.slice(0, 90);
};

/** 0.1 s of real silence (a zero-length clip does not count as playback on iOS). */
let silentUrl: string | null = null;
function silentWav(): string {
  if (silentUrl) return silentUrl;
  const rate = 8000, n = 800;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  let bin = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  silentUrl = `data:audio/wav;base64,${btoa(bin)}`;
  return silentUrl;
}

/** The one shared audio element (created once, kept in the page so iOS keeps its unlock). */
function element(): HTMLAudioElement | null {
  if (typeof document === "undefined") return null;
  if (audioEl) return audioEl;
  const el = document.createElement("audio");
  el.setAttribute("playsinline", "");
  el.setAttribute("webkit-playsinline", "");
  el.preload = "auto";
  el.style.display = "none";
  document.body.appendChild(el);
  audioEl = el;
  return el;
}

/**
 * Call synchronously inside a tap (click / touchend handler). Plays the shared <audio> element and speaks a short
 * silent utterance, so both stay unlocked for the session. Skips the element when a line is about to play on it.
 */
export function unlockAudio(opts: { skipElement?: boolean; skipSynth?: boolean } = {}) {
  if (typeof window === "undefined") return;
  const el = element();
  if (el && !opts.skipElement && !current) {
    try {
      el.muted = false;
      el.src = silentWav();
      const p = el.play();
      p.then(
        () => { debugSet("audioUnlocked", "yes (audio element played in the tap)"); },
        (e) => {
          if ((e as { name?: string }).name === "AbortError") return; // a spoken line took over the element: fine
          debugSet("audioUnlocked", `no: ${errText(e)}`);
          log(`unlock play() rejected: ${errText(e)}`);
          // the silent unlock being refused is not a spoken line failing: no banner (the line itself falls back)
        },
      );
    } catch (e) {
      log(`unlock play() threw: ${errText(e)}`);
    }
  }
  const synth = window.speechSynthesis;
  if (synth && !synthUnlocked && !opts.skipSynth) {
    try {
      const u = new SpeechSynthesisUtterance("ok");
      u.volume = 0;
      u.rate = 1.6;
      synth.speak(u);
      synthUnlocked = true;
      log("browser voice primed in the tap");
    } catch (e) {
      log(`browser voice prime failed: ${errText(e)}`);
    }
  }
  refreshVoices();
}

// ---------------------------------------------------------------- browser voices

let voices: SpeechSynthesisVoice[] = [];
function refreshVoices() {
  try {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    const v = synth.getVoices();
    if (v.length) voices = v;
    // iOS WebKit: SpeechSynthesis may not be an EventTarget, so use the property
    if (!(synth as unknown as { __ccBound?: boolean }).__ccBound) {
      (synth as unknown as { __ccBound?: boolean }).__ccBound = true;
      synth.onvoiceschanged = () => { const nv = synth.getVoices(); if (nv.length) voices = nv; };
    }
  } catch { /* no voice list */ }
}
if (typeof window !== "undefined") refreshVoices();

// Known female voices on Android, Chrome, Windows, macOS and iOS; known male voices are avoided.
const FEMALE = /female|woman|swara|kalpana|lekha|veena|isha|neerja|heera|aditi|raveena|priya|kavya|ananya|shruti|google हिन्दी|google hindi|hi-in-x-hia|hi-in-x-hic|en-in-x-ena|en-in-x-enc|samantha|karen|moira|tessa|zira|aria|jenny|sonia/i;
const MALE = /\bmale\b|madhur|hemant|prabhat|rishi|ravi|aaditya|kunal|arjun|hi-in-x-hid|hi-in-x-hie|en-in-x-end|en-in-x-ene|daniel|alex|fred|david|mark|guy|ryan/i;

/** Best soft female voice for the language: same locale first, then the other Indian locale, never a known male voice. */
export function pickVoiceSync(lang: "hi-IN" | "en-IN", list: SpeechSynthesisVoice[] = voices): SpeechSynthesisVoice | null {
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
  const ranked = list.map((v) => ({ v, sc: score(v) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc);
  return ranked[0]?.v ?? null;
}

/** Same choice, after waiting briefly for the voice list (tests and the first visit). */
export async function pickVoice(lang: "hi-IN" | "en-IN"): Promise<SpeechSynthesisVoice | null> {
  refreshVoices();
  if (!voices.length) await new Promise((r) => setTimeout(r, 300));
  refreshVoices();
  return pickVoiceSync(lang);
}

// ---------------------------------------------------------------- Gemini clips

const clipKey = (text: string, lang: ReplyLang) => `${lang}|${text}`;

/** Fetch a cached Gemini clip ahead of time (cache only: never spends the daily quota), so it can start in a tap. */
export async function preloadClip(phraseId: PhraseId, text: string, lang: ReplyLang) {
  const key = clipKey(text, lang);
  if (clips.has(key)) return;
  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: lang, phraseId, cacheOnly: true }),
    });
    if (res.status === 200) {
      clips.set(key, URL.createObjectURL(await res.blob()));
      log(`preloaded Gemini line "${phraseId}" (${lang})`);
    }
  } catch { /* the line will be fetched or spoken by the browser voice */ }
}

export function hasClip(text: string, lang: ReplyLang) {
  return clips.has(clipKey(text, lang));
}

async function fetchClip(opts: SpeakOptions, me: Current): Promise<string | null> {
  const key = clipKey(opts.text, opts.lang);
  const ready = clips.get(key);
  if (ready) return ready;
  const t0 = Date.now();
  const abort = new AbortController();
  me.abort = abort;
  const timer = setTimeout(() => abort.abort(), GEMINI_WAIT_MS);
  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: opts.text, language: opts.lang, phraseId: opts.phraseId }),
      signal: abort.signal,
    });
    if (!res.ok) {
      log(`Gemini "${opts.phraseId}": HTTP ${res.status} (${Date.now() - t0} ms)`);
      return null;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    clips.set(key, url);
    log(`Gemini "${opts.phraseId}": ${res.headers.get("x-tts-cache") === "hit" ? "cached clip" : "new clip"} in ${Date.now() - t0} ms`);
    if (res.headers.get("x-tts-cache") === "hit") logEvent("tts_cache_hit", {});
    return url;
  } catch (e) {
    log(`Gemini "${opts.phraseId}": ${abort.signal.aborted ? `not ready in ${GEMINI_WAIT_MS} ms` : errText(e)}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- speaking

export interface SpeakOptions {
  text: string; // words only (may contain <short pause> tags)
  lang: ReplyLang;
  phraseId?: string;
  rate: number; // Gemini clips: 0.85 | 1 | 1.15; the browser voice always speaks at normal speed
  immediate?: boolean; // start now, inside the current tap: the loaded Gemini clip, else the browser voice (no fetch)
}

/** Stop any speech now (mic, pause, done). Resolves the pending speak() promise. */
export function stopSpeaking(reason: "mic" | "pause" | "done" | "navigate" = "mic") {
  if (!current) return;
  const c = current;
  current = null;
  try { c.abort?.abort(); } catch { /* ignore */ }
  try { if (audioEl && !audioEl.paused) audioEl.pause(); } catch { /* ignore */ }
  try { if (c.utterance && window.speechSynthesis) { window.speechSynthesis.cancel(); lastCancelAt = Date.now(); } } catch { /* ignore */ }
  if (c.levelTimer) clearInterval(c.levelTimer);
  levelListener?.(0);
  logEvent("speech_interrupted", { reason });
  c.finish?.();
}

export function isSpeaking() {
  return current !== null;
}

/** Duration in seconds of the last Gemini clip (for the voice brief pill). */
export let lastDurationSec: number | null = null;

const isFixed = (id?: string) => Boolean(id && (PHRASES as Record<string, { fixed: boolean }>)[id as PhraseId]?.fixed);

/**
 * Speak one line. When called synchronously inside a tap, the sound starts inside that tap: play() on the shared
 * element when the Gemini clip is already loaded, otherwise speechSynthesis.speak() — both before any await.
 */
export function speak(opts: SpeakOptions): Promise<Result> {
  const wasListening = beforeSpeak?.() === true; // never record while speaking
  // the microphone was just on: on iPhone the audio needs a moment to switch from recording back to the
  // speaker, or the line plays silently (or very quietly through the earpiece)
  if (wasListening && IOS) return new Promise((r) => setTimeout(r, 200)).then(() => speakNow(opts));
  return speakNow(opts);
}

function speakNow(opts: SpeakOptions): Promise<Result> {
  stopSpeaking("mic");
  const me: Current = { id: ++seq };
  current = me;
  const chars = opts.text.replace(/<[^>]+>/g, "").length;
  logEvent("tts_requested", { chars, phraseId: opts.phraseId ?? null });
  log(`line "${opts.phraseId ?? "text"}" (${opts.lang}) requested`);

  if (isFixed(opts.phraseId)) {
    const ready = clips.get(clipKey(opts.text, opts.lang));
    if (ready) return playClip(me, ready, opts, chars); // synchronous play() call
    if (opts.immediate) return speakBrowser(me, opts, chars, "clip not loaded yet; speaking inside the tap");
    return fetchClip(opts, me).then((url) => {
      if (current !== me) return "stopped" as const;
      return url ? playClip(me, url, opts, chars) : speakBrowser(me, opts, chars, "Gemini not available");
    });
  }
  return speakBrowser(me, opts, chars, null); // synchronous speechSynthesis.speak()
}

function simulateLevel(me: Current) {
  const t0 = Date.now();
  me.levelTimer = setInterval(() => levelListener?.(0.35 + 0.25 * Math.sin((Date.now() - t0) / 140)), 70);
}

/** Gemini clip on the shared element. play() is called synchronously; start is checked within 1.5 s. */
function playClip(me: Current, url: string, opts: SpeakOptions, chars: number): Promise<Result> {
  const found = element();
  if (!found) return speakBrowser(me, opts, chars, "no audio element");
  const el: HTMLAudioElement = found;
  let playPromise: Promise<void> | undefined;
  try {
    el.muted = false;
    if (el.src !== url) el.src = url;
    el.currentTime = 0;
    el.playbackRate = opts.rate;
    playPromise = el.play();
  } catch (e) {
    log(`play() threw: ${errText(e)}`);
    return speakBrowser(me, opts, chars, "play() threw");
  }
  return (async (): Promise<Result> => {
    const started = await new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => resolve(`did not start within ${PLAY_START_MS} ms`), PLAY_START_MS);
      const ok = () => { clearTimeout(timer); el.removeEventListener("playing", ok); resolve(null); };
      el.addEventListener("playing", ok);
      playPromise?.then(ok, (e) => { clearTimeout(timer); el.removeEventListener("playing", ok); resolve(`play() rejected: ${errText(e)}`); });
    });
    if (current !== me) return "stopped";
    if (started) {
      log(`Gemini "${opts.phraseId}": ${started} → browser voice`);
      debugSet("lastVoice", `Browser fallback (${started})`);
      try { el.pause(); } catch { /* ignore */ }
      return speakBrowser(me, opts, chars, started);
    }
    lastDurationSec = Number.isFinite(el.duration) ? el.duration / opts.rate : null;
    debugSet("lastVoice", "Gemini (Sulafat)");
    debugSet("audioUnlocked", "yes (Gemini line playing)");
    log(`Gemini "${opts.phraseId}": playing${lastDurationSec ? ` (${lastDurationSec.toFixed(1)} s)` : ""}`);
    debugMark("spoke");
    simulateLevel(me);
    await new Promise<void>((resolve) => {
      const limit = setTimeout(done, ((lastDurationSec ?? 8) + 1.5) * 1000);
      function done() {
        clearTimeout(limit);
        el.removeEventListener("ended", done);
        el.removeEventListener("error", done);
        resolve();
      }
      me.finish = done;
      el.addEventListener("ended", done);
      el.addEventListener("error", done);
    });
    if (me.levelTimer) clearInterval(me.levelTimer);
    levelListener?.(0);
    if (current !== me) return "stopped";
    current = null;
    logEvent("tts_played", { chars, engine: "gemini" });
    return "gemini";
  })();
}

/** Browser voice. speechSynthesis.speak() is called synchronously unless another utterance must be cancelled first. */
function speakBrowser(me: Current, opts: SpeakOptions, chars: number, why: string | null): Promise<Result> {
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!synth) {
    log("no browser voice on this device");
    debugSet("lastVoice", "none (no speechSynthesis)");
    problem("no speech on this device");
    if (current === me) current = null;
    return Promise.resolve("failed");
  }
  if (why) logEvent("tts_fallback", { chars });
  refreshVoices();
  const plain = opts.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const lang = opts.lang === "english" ? "en-IN" : "hi-IN";
  const u = new SpeechSynthesisUtterance(plain);
  u.lang = lang;
  u.rate = 1.0;
  u.pitch = 1.0;
  u.volume = 1;
  const voice = pickVoiceSync(lang);
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  }
  me.utterance = u;
  lastDurationSec = null;
  const label = voice ? voice.name : `device default ${lang}`;

  return new Promise<Result>((resolve) => {
    let started = false;
    let settled = false;
    const settle = (r: Result) => {
      if (settled) return;
      settled = true;
      clearTimeout(startTimer);
      clearTimeout(endTimer);
      if (me.levelTimer) clearInterval(me.levelTimer);
      levelListener?.(0);
      if (current === me) current = null;
      resolve(r);
    };
    me.finish = () => settle("stopped");
    u.onstart = () => {
      started = true;
      debugSet("lastVoice", `Browser (${label})`);
      log(`browser voice speaking: ${label}`);
      debugMark("spoke");
      simulateLevel(me);
    };
    u.onend = () => { log("browser voice finished"); settle(current === me ? "fallback" : "stopped"); };
    u.onerror = (e) => {
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err !== "interrupted" && err !== "canceled" && current === me) problem(`browser voice error: ${err}`);
      settle(current === me ? "failed" : "stopped");
    };
    // iOS sometimes never fires start (voice still loading, or the synthesizer paused): nudge once, then move on
    const startTimer = setTimeout(() => {
      if (started || settled) return;
      log("browser voice did not start within 1.5 s; resuming");
      try { synth.resume(); } catch { /* ignore */ }
    }, 1500);
    const endTimer = setTimeout(() => {
      if (settled) return;
      if (!started && current === me) problem("browser voice never started");
      else log("browser voice timed out");
      settle(current === me ? "fallback" : "stopped");
    }, chars * 90 + 3500);
    const go = () => {
      try {
        try { synth.resume(); } catch { /* iOS can leave the synthesizer paused after the microphone */ }
        synth.speak(u);
        logEvent("tts_played", { chars, engine: "browser" });
      } catch (e) {
        log(`speechSynthesis.speak threw: ${errText(e)}`);
        settle("failed");
      }
    };
    // speaking right after cancel() drops the utterance on iOS: wait a beat after a cancel; otherwise speak at once
    // (inside a tap). A tiny silent priming utterance still playing is not cancelled: the line simply follows it.
    const since = Date.now() - lastCancelAt;
    if (since < 120) setTimeout(go, 120 - since);
    else go();
  });
}
