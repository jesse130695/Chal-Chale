"use client";

// Timing marks for the hidden ?debug=1 panel (no transcript text, no keys). One turn at a time.

export type MarkKey = "speechEnd" | "submit" | "processing" | "understandStart" | "understandEnd" | "trainsStart" | "trainsEnd" | "resultsShown" | "questionShown" | "recoveryShown" | "spoke";

export interface DebugState {
  marks: Partial<Record<MarkKey, number>>;
  audioUnlocked: string;
  lastVoice: string; // "Gemini" | "Browser (name)"
  recognizer: string; // engine language
  notes: string[];
}

let state: DebugState = { marks: {}, audioUnlocked: "not yet (tap the mic)", lastVoice: "none yet", recognizer: "", notes: [] };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function debugMark(k: MarkKey, at: number = Date.now()) {
  if (k === "speechEnd") {
    // a new turn starts the timeline again; a train search started while still speaking is kept (negative time)
    const keep: DebugState["marks"] = {};
    for (const key of ["trainsStart", "trainsEnd"] as const) {
      const v = state.marks[key];
      if (v && at - v < 10_000) keep[key] = v;
    }
    state = { ...state, marks: keep };
  }
  if (state.marks[k] && k !== "spoke") return; // first occurrence per turn
  state = { ...state, marks: { ...state.marks, [k]: at } };
  emit();
}

export function debugTurnStart(at: number = Date.now()) {
  if (!state.marks.speechEnd || at - (state.marks.speechEnd ?? 0) > 5000) state = { ...state, marks: { submit: at } };
  else state = { ...state, marks: { ...state.marks, submit: state.marks.submit ?? at } };
  emit();
}

export function debugSet<K extends keyof Omit<DebugState, "marks" | "notes">>(k: K, v: DebugState[K]) {
  state = { ...state, [k]: v };
  emit();
}

export function debugNote(n: string) {
  try { ((window as unknown as { __ccNotes?: string[] }).__ccNotes ??= []).push(`${Math.round(performance.now())} ${n}`); } catch { /* ignore */ }
  state = { ...state, notes: [...state.notes.slice(-13), `${new Date().toLocaleTimeString("en-IN", { hour12: false })} ${n}`] };
  emit();
}

export function debugState() {
  return state;
}

export function debugSubscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

if (typeof window !== "undefined") {
  (window as unknown as { __ccMark: (k: MarkKey, at?: number) => void }).__ccMark = (k, at) => debugMark(k, at);
}
