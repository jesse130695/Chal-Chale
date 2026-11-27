// Analytics events (PRD key logic). Events carry counts and characters only: never audio, transcript text or payment data.

export type EventName =
  | "voice_entry_shown" | "voice_entry_tapped" | "mic_permission_result" | "clarifying_question_asked" | "options_shown"
  | "option_chosen" | "readback_shown" | "readback_accepted" | "readback_edited" | "booking_completed" | "fallback_to_manual"
  | "user_returned" | "traveller_actions_to_ticket" | "tts_requested" | "tts_played" | "tts_cache_hit" | "tts_fallback"
  | "speech_interrupted";

export interface LoggedEvent {
  name: EventName;
  at: string;
  props: Record<string, string | number | boolean | null>;
}

const log: LoggedEvent[] = [];

export function logEvent(name: EventName, props: LoggedEvent["props"] = {}) {
  log.push({ name, at: new Date().toISOString(), props });
  if (log.length > 300) log.shift();
}

export function eventLog(): LoggedEvent[] {
  return log.slice();
}

export function eventCounts(): Record<string, number> {
  const c: Record<string, number> = {};
  for (const e of log) c[e.name] = (c[e.name] ?? 0) + 1;
  return c;
}
