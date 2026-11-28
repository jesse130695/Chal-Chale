"use client";

import { addMessage, handleTurn, replyLangFor, say, speakPhrase } from "../engine";
import { logEvent } from "../events";
import { detectLang } from "../nlu-local";
import { getState, setState } from "../store";
import { stopSpeaking, unlockAudio } from "./player";
import {
  cancelListening, clearTranscript, doneListening, isListening, isPaused, pauseListening, recognitionSupported, requestMic, resumeListening, startListening,
} from "./recognizer";

type Nav = (p: string) => void;

function recLang(): "hi-IN" | "en-IN" {
  return getState().settings.replyLang === "en" ? "en-IN" : "hi-IN";
}

/** Mic tap from any screen. Asks for permission only now; stops any speech at once. */
export async function tapMic(nav: Nav) {
  unlockAudio();
  if (isListening()) {
    stopSpeaking("mic");
    return finishListening();
  }
  stopSpeaking("mic");
  logEvent("voice_entry_tapped", {});
  if (!recognitionSupported()) {
    setState({ micPermission: "unsupported", voice: "mic-denied", mode: "chat" });
    return micUnavailable(nav, true);
  }
  const perm = await requestMic();
  logEvent("mic_permission_result", { result: perm });
  if (perm !== "granted") {
    setState({ micPermission: perm === "denied" ? "denied" : "unsupported", voice: "mic-denied", mode: "chat" });
    return micUnavailable(nav, perm === "unsupported");
  }
  setState({ micPermission: "granted", mode: "voice" });
  const s = getState();
  if (!s.firstMicDone) {
    setState({ firstMicDone: true, voice: "responding", transcript: "", interim: "" });
    // Screen 3 opens at once; phrase 1 is spoken before listening starts (never while listening)
    nav("/assistant/listening");
    await say("first_mic", {}, { via: "voice", lang: replyLangFor(s.lastLang) });
  }
  beginListening(nav);
}

const LOW = 0.5;

/** hi-IN by default (it also captures English words inside Hindi sentences); en-IN when the toggle is English.
 *  If the first result is empty or low-confidence, listen once more in the other language before recovery. */
function beginListening(nav: Nav, lang: "hi-IN" | "en-IN" = recLang(), retried = false) {
  setState({ voice: "listening", transcript: "", interim: "", recovery: null, listenNote: retried ? (lang === "en-IN" ? "Listening again in English…" : "Hindi mein phir se sun rahi hoon…") : null });
  nav("/assistant/listening");
  const ok = startListening(lang, {
    onInterim: (finalText, interim) => setState({ transcript: finalText, interim }),
    onLevel: (level) => setState({ micLevel: level }),
    onFinal: (text, confidence) => {
      setState({ transcript: text, interim: "", micLevel: 0, listenNote: null });
      const weak = !text.trim() || (confidence != null && confidence < LOW);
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
        void say("network_error", {}, { via: "voice", lang: replyLangFor(detectLang(captured || "a")), message: false });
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
