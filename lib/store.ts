"use client";

import { useSyncExternalStore } from "react";
import { SAMPLE_TRAVELLER } from "./sample-data";
import type { TrainResult } from "./trains";
import type { ChatMessage, DemoBooking, ReplyLang, Traveller, Trip, VoiceState } from "./types";

export interface Settings {
  speaker: boolean;
  speed: 0.85 | 1 | 1.15;
  replyLang: "auto" | "hi" | "en"; // "अ / A" toggle; auto = reply in the traveller's language
}

export type PendingQuestion =
  | { slot: "date" | "from" | "to" | "passengers" }
  | { slot: "station"; options: string[]; role: "from" | "to" }
  | { slot: "station-confirm"; code: string; role: "from" | "to"; heard: string };

export interface RecoveryInfo {
  reason: "low-confidence" | "no-speech" | "network" | "mic-denied";
  captured: string; // words captured so far, kept on screen
  confidence: number | null; // real recognition confidence (0–1) when the engine gives one
  at: string;
}

export interface Brief {
  display: string;
  tts: string;
  lang: ReplyLang;
  phraseId: "results_brief";
  durationSec: number | null; // real audio duration once known
}

export interface AppState {
  sessionId: string | null;
  hydrated: boolean;
  messages: ChatMessage[];
  trip: Trip;
  results: TrainResult[] | null;
  resultsSource: string | null;
  resultsFor: string | null; // key of the trip the results belong to
  showMore: boolean;
  brief: Brief | null;
  voice: VoiceState;
  transcript: string; // final words of the current utterance
  interim: string;
  micLevel: number; // 0..1 from the real microphone (AnalyserNode)
  outLevel: number; // 0..1 from the real speech output
  lowConfidenceTurns: number;
  firstMicDone: boolean;
  lastLang: ReplyLang;
  settings: Settings;
  traveller: Traveller;
  bookings: DemoBooking[];
  lastConfirmed: DemoBooking | null;
  pending: PendingQuestion | null;
  recovery: RecoveryInfo | null;
  composer: string;
  loading: string | null; // "Checking availability for NDLS to BSB…"
  busy: boolean;
  soundHint: string | null; // first-use volume reminder near the mic bar (once per session)
  soundBanner: string | null; // "Couldn't play sound…" banner
  dateChips: boolean; // Screen 7 "Use a specific travel date" → Screen 4 date chips
  micPermission: "unknown" | "granted" | "denied" | "unsupported";
  mode: "voice" | "chat";
  saveError: boolean;
  sheet: SheetKind | null;
  toast: string | null;
  awaitingConfirm: boolean; // the summary was read back by voice; listen for "haan, book karo"
  stations: { code: string; name: string; city: string; hi?: string }[]; // stations learnt this session (saved)
  listenNote: string | null; // Screen 3 status while recognition retries in the other language
}

export type SheetKind = "startover" | "bell" | "profile" | "settings" | "menu" | "seat" | "modify" | "plus" | "help" | "catering";

export const initialTrip = (): Trip => ({ passengers: 1, quota: "GN" });

export const initialState = (): AppState => ({
  sessionId: null,
  hydrated: false,
  messages: [],
  trip: initialTrip(),
  results: null,
  resultsSource: null,
  resultsFor: null,
  showMore: false,
  brief: null,
  voice: "idle",
  transcript: "",
  interim: "",
  micLevel: 0,
  outLevel: 0,
  lowConfidenceTurns: 0,
  firstMicDone: false,
  lastLang: "hinglish",
  settings: { speaker: true, speed: 1, replyLang: "auto" },
  traveller: { ...SAMPLE_TRAVELLER },
  bookings: [],
  lastConfirmed: null,
  pending: null,
  recovery: null,
  composer: "",
  loading: null,
  busy: false,
  dateChips: false,
  soundHint: null,
  soundBanner: null,
  micPermission: "unknown",
  mode: "voice",
  saveError: false,
  sheet: null,
  toast: null,
  awaitingConfirm: false,
  stations: [],
  listenNote: null,
});

type Listener = () => void;
let state: AppState = initialState();
const listeners = new Set<Listener>();

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const next = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const serverSnapshot = initialState();
export function useApp<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(serverSnapshot),
  );
}
