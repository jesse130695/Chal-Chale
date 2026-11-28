"use client";

import { addMessage, cancelQueuedSpeech, haltActivity, handleTurn, hasUnfinishedBooking, markActivity, isOffline, lineReady, resetConversation, prefetchFor, replyLangFor, say, speakPhrase, today } from "../engine";
import { logEvent } from "../events";
import { debugNote, debugSet } from "../debug";
import { showSoundHintOnce } from "../sound-help";
import { detectLang, mergeTrip, parseLocal, tripAfter } from "../nlu-local";
import { getState, setState } from "../store";
import { onBeforeSpeak, stopSpeaking, unlockAudio } from "./player";
import {
  IS_IOS,
  primeRecognizer,
  cancelListening, clearTranscript, doneListening, isListening, isPaused, pauseListening, recognitionSupported, requestMic, resumeListening, startListening,
} from "./recognizer";

type Nav = (p: string) => void;

function recLang(): "hi-IN" | "en-IN" {
  return getState().settings.replyLang === "en" ? "en-IN" : "hi-IN";
}

// Never record while speaking: any spoken reply first stops the recognizer.
onBeforeSpeak(() => {
  if (isListening()) {
    cancelListening(true);
    setState({ micLevel: 0, voice: getState().voice === "listening" ? "idle" : getState().voice });
    return true;
  }
  // a session that just ended also needs the audio released before speaking
  return Date.now() - lastListenEnd < 400;
});
let lastListenEnd = 0;

/** Mic tap from any screen. Audio is unlocked inside the tap; the first tap of a visit speaks line 1 first. */
export async function tapMic(nav: Nav) {
  markActivity();
  // Everything up to the first spoken line runs synchronously inside this tap (iPhone allows sound only from a tap):
  // the shared <audio> element and speechSynthesis are both started here. No await comes before line 1 starts.
  const firstLine = !getState().firstMicDone && recognitionSupported() && !isListening();
  const lang = replyLangFor(getState().lastLang);
  const clip = firstLine && lineReady("first_mic", lang);
  // the line itself unlocks the engine it plays on; the other engine gets a silent start in the same tap
  unlockAudio(firstLine ? (clip ? { skipElement: true } : { skipSynth: true }) : {});
  // (line 1 then plays the loaded clip on the element, or speaks with the browser voice, before any await)
  if (isListening()) {
    stopSpeaking("mic");
    return finishListening();
  }
  // a tap means the traveller wants to speak now: lines still waiting from the last turn are dropped
  if (!firstLine) { stopSpeaking("mic"); cancelQueuedSpeech(); }
  stopSpeaking("mic");
  logEvent("voice_entry_tapped", {});
  if (!recognitionSupported()) {
    setState({ micPermission: "unsupported", voice: "mic-denied", mode: "chat" });
    return micUnavailable(nav, true);
  }
  // the permission popup appears only for a request made inside the tap: ask now, before line 1 is spoken
  const permission = requestMic(true);
  primeRecognizer(recLang());
  if (firstLine) {
    // first mic tap of the conversation: screen first, then "Kahan chalna hai?" starts inside this tap;
    // the microphone opens when the line ends (never while the app is speaking)
    setState({ firstMicDone: true, voice: "responding", transcript: "", interim: "", mode: "voice" });
    nav("/assistant/listening");
    showSoundHintOnce();
    markFirstLineCall();
    await say("first_mic", {}, { via: "voice", lang, immediate: true });
  }
  const perm = await permission;
  logEvent("mic_permission_result", { result: perm });
  if (perm !== "granted") {
    setState({ micPermission: perm === "denied" ? "denied" : "unsupported", voice: "mic-denied", mode: "chat" });
    return micUnavailable(nav, perm === "unsupported");
  }
  setState({ micPermission: "granted", mode: "voice" });
  beginListening(nav);
}

/** Test hook: the moment line 1 is requested inside the tap handler (checked against the tap event). */
function markFirstLineCall() {
  try { (window as unknown as { __ccFirstLineAt?: number }).__ccFirstLineAt = performance.now(); } catch { /* ignore */ }
}

/** The app's own recent reply coming back through the microphone is never treated as the traveller's words. */
function isEcho(text: string): boolean {
  const norm = (x: string) => x.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  // iPhone records only while the app is silent (cloud-rec.ts), so nothing it hears can be the app's own voice;
  // a traveller repeating a route the app just said ("Delhi se Jaipur kal") must never be thrown away
  if (IS_IOS) return false;
  const heard = norm(text);
  if (heard.length < 4) return false;
  const since = Date.now() - 8_000; // only a line spoken just now can echo
  // the traveller's own last words are not an echo even when the app repeated them
  const lastUser = [...getState().messages].reverse().find((m) => m.role === "user");
  if (lastUser && norm(lastUser.text).join(" ") === heard.join(" ")) return false;
  const recent = getState().messages.filter((m) => m.role === "assistant" && Date.parse(m.at) >= since);
  return recent.some((m) => {
    const said = new Set(norm(m.text));
    const overlap = heard.filter((w) => said.has(w)).length / heard.length;
    return overlap >= 0.85;
  });
}

/** Of the recognizer's alternatives, the one the station lexicon understands best (a misheard place name is
 *  often right in alternative 2–5). Ties keep the recognizer's first choice. */
function bestAlternative(text: string, alternatives?: string[]): string {
  if (!alternatives?.length) return text;
  // the first choice wins whenever it names a place (or a place to confirm): an alternative only helps when the
  // first choice understood no place at all, and only if it names both ends exactly (no guessed stations)
  const main = parseLocal(text, today());
  if (main.from || main.to || main.confirmStation || main.unknownPlace || main.noStation) return text;
  for (const a of alternatives) {
    const p = parseLocal(a, today());
    if (p.from && p.to && !p.confirmStation && !p.highlights.some((h) => h.fix)) {
      debugNote(`used recognizer alternative: "${a}"`);
      return a;
    }
  }
  return text;
}

/** Route and date already complete: the end-of-speech pause can be shorter. */
function completeTrip(text: string): boolean {
  // a yes/no to "Varanasi?" is a complete answer: the shorter pause applies
  if (getState().pending?.slot === "station-confirm" && /^(haan|haa|ha|han|yes|ji|nahi|nahin|no|हाँ|हां|जी|नहीं|ना)(?![\p{L}\p{M}])/iu.test(text.trim())) return true;
  if (completeKey(text) !== null) return true;
  // route heard and only the date missing: the question comes after the shorter pause too
  const t = tripAfter(getState().trip, parseLocal(text, today()), Boolean(getState().pending));
  return Boolean(t.from && t.to && t.from !== t.to);
}

function completeKey(text: string): string | null {
  const t = tripAfter(getState().trip, parseLocal(text, today()), Boolean(getState().pending));
  return t.from && t.to && t.date && t.from !== t.to ? `${t.from}|${t.to}|${t.date}|${t.classCode ?? ""}` : null;
}

let lastCompleteKey: string | null = null;

const LOW = 0.5;

/** hi-IN by default (it also captures English words inside Hindi sentences); en-IN when the toggle is English.
 *  If the first result is empty or low-confidence, listen once more in the other language before recovery. */
function beginListening(nav: Nav, lang: "hi-IN" | "en-IN" = recLang(), retried = false) {
  setState({ voice: "listening", transcript: "", interim: "", recovery: null, listenNote: retried ? (lang === "en-IN" ? "Listening again in English…" : "Hindi mein phir se sun rahi hoon…") : null });
  nav("/assistant/listening");
  showSoundHintOnce(); // once per session, on the first mic tap
  debugSet("recognizer", lang);
  const ok = startListening(lang, {
    isComplete: completeTrip,
    // 0.4 s without new words: show "processing" now; new words switch back to listening
    onQuiet: (quiet) => { if (getState().voice === "listening" || getState().voice === "processing") setState({ voice: quiet ? "processing" : "listening" }); },
    onInterim: (finalText, interim) => {
      setState({ transcript: finalText, interim });
      // results can be ready by the time the pause ends. Only once the route and date have held for two updates
      // in a row (a half-heard word is not searched), so the daily Rail Core quota is not spent on guesses.
      const heard = `${finalText} ${interim}`.trim();
      const key = completeKey(heard);
      if (key && key === lastCompleteKey) prefetchFor(heard);
      lastCompleteKey = key;
    },
    onLevel: (level) => setState({ micLevel: level }),
    onFinal: (heardText, confidence, alternatives) => {
      lastListenEnd = Date.now();
      const text = bestAlternative(heardText, alternatives);
      setState({ transcript: text, interim: "", micLevel: 0, listenNote: null });
      if (isEcho(text)) {
        // the app's own voice came back through the microphone: never used as the traveller's words
        debugNote("ignored an echo of the app's own voice");
        setState({ transcript: "" });
        if (!retried) return beginListening(nav, lang, true);
        void handleTurn({ text: "", via: "voice", confidence: null });
        return;
      }
      // nothing heard at all (8 s): straight to recovery. Words heard but unclear: listen once more in the other language.
      const weak = Boolean(text.trim()) && confidence != null && confidence < LOW;
      if (weak && !retried) {
        void requestMic().then((perm) => (perm === "granted" ? beginListening(nav, lang === "hi-IN" ? "en-IN" : "hi-IN", true) : handleTurn({ text, via: "voice", confidence })));
        return;
      }
      void handleTurn({ text, via: "voice", confidence });
    },
    onError: (kind) => {
      if (kind === "denied") {
        cancelListening();
        setState({ micPermission: "denied", voice: "mic-denied", mode: "chat" });
        void micUnavailable(nav, false);
      } else if (kind === "network") {
        cancelListening();
        const captured = `${getState().transcript} ${getState().interim}`.trim();
        setState({ recovery: { reason: "network", captured, confidence: null, at: new Date().toISOString() }, voice: "error" });
        nav("/assistant/recovery");
        // "Network dheema hai" only when the device is really offline; otherwise the speech service just missed it
        void say(isOffline() ? "network_error" : "not_understood", {}, { via: "voice", lang: replyLangFor(detectLang(captured || "a")), message: false });
      }
      // no-speech: onend follows and delivers an empty transcript → recovery screen
    },
  });
  if (!ok) setState({ voice: "idle" });
}

/** Microphone denied or not available: text input in the same conversation. */
async function micUnavailable(nav: Nav, unsupported: boolean) {
  const lang = replyLangFor(getState().lastLang);
  logEvent("fallback_to_manual", { reason: unsupported ? "unsupported" : "mic_denied" });
  nav("/assistant/recovery");
  setState({ recovery: { reason: "mic-denied", captured: getState().transcript, confidence: null, at: new Date().toISOString() } });
  addMessage({ role: "assistant", text: unsupported ? "Voice input isn't supported in this browser. You can type instead." : "Microphone is off. You can type instead.", via: "chat" });
  await speakPhrase("mic_denied", {}, lang).catch(() => undefined);
}

export function togglePause() {
  stopSpeaking("pause");
  if (isPaused()) {
    setState({ voice: "listening" });
    resumeListening(recLang());
  } else {
    pauseListening();
    setState({ voice: "listening", micLevel: 0 });
  }
}

export function finishListening() {
  stopSpeaking("done");
  setState({ voice: "processing" });
  doneListening();
}

export function clearWords() {
  clearTranscript();
  setState({ transcript: "", interim: "" });
}

export function leaveListening() {
  cancelListening();
  stopSpeaking("navigate");
  setState({ voice: "idle", micLevel: 0 });
}

/** Retry Microphone (Screen 7): re-check permission and recreate the recogniser. */
export async function retryMic(nav: Nav) {
  cancelListening();
  setState({ micPermission: "unknown" });
  await tapMic(nav);
}

export { isPaused };

/** Listen again in the same turn (after a one-question follow-up, or Speak Again on Screen 7). */
export async function listenAgain(nav: Nav) {
  unlockAudio();
  stopSpeaking("mic");
  if (!recognitionSupported()) return micUnavailable(nav, true);
  if (getState().micPermission !== "granted") {
    const perm = await requestMic();
    if (perm !== "granted") {
      setState({ micPermission: perm === "denied" ? "denied" : "unsupported", voice: "mic-denied" });
      return micUnavailable(nav, perm === "unsupported");
    }
    setState({ micPermission: "granted" });
  } else {
    const perm = await requestMic();
    if (perm !== "granted") return micUnavailable(nav, perm === "unsupported");
  }
  beginListening(nav);
}

/** Listen on the current screen for a short answer (Screen 5: "haan, book karo"), without opening Screen 3. */
export async function listenHere(nav: Nav) {
  if (!recognitionSupported() || getState().micPermission !== "granted") return;
  const perm = await requestMic();
  if (perm !== "granted") return;
  setState({ voice: "listening", transcript: "", interim: "" });
  startListening(recLang(), {
    onInterim: (finalText, interim) => setState({ transcript: finalText, interim }),
    onLevel: (level) => setState({ micLevel: level }),
    onFinal: (text, confidence) => {
      setState({ transcript: text, interim: "", micLevel: 0, voice: "idle" });
      if (text.trim()) void handleTurn({ text, via: "voice", confidence });
    },
    onError: (kind) => {
      setState({ voice: "idle", micLevel: 0 });
      if (kind === "denied") void micUnavailable(nav, false);
    },
  });
}

export function stopHere() {
  cancelListening();
  setState({ voice: "idle", micLevel: 0 });
}

/** Home: Voice Idle, keeping the current conversation (mic and speech stop). */
export function goHome(nav: Nav) {
  cancelListening(); // the microphone stops at once
  haltActivity(); // speech, queued speech and any turn still finishing stop too
  nav("/assistant");
}

/** Start over: asks first when a selected train is not booked yet (in-app sheet), then clears everything. */
export function requestStartOver(nav: Nav) {
  if (hasUnfinishedBooking()) {
    setState({ sheet: "startover" });
    return;
  }
  startOver(nav);
}

/** Clears the conversation, transcript, chips and selected train; stops mic and speech; fresh Voice Idle.
 *  Saved demo bookings stay. The next mic tap behaves like a first use. */
let startingOver = false;
/** True for a moment while Start over navigates home (screens skip their own redirects). */
export function isStartingOver() {
  return startingOver;
}

export function startOver(nav: Nav) {
  startingOver = true;
  setTimeout(() => { startingOver = false; }, 1500);
  cancelListening();
  stopSpeaking("navigate");
  lastCompleteKey = null;
  resetConversation();
  setState({ sheet: null, micLevel: 0, recovery: null });
  nav("/assistant");
}
