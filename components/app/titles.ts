import type { VoiceState } from "@/lib/types";

/** App bar title follows the voice state (PRD UI 5.1). */
export function voiceTitle(v: VoiceState): string {
  switch (v) {
    case "listening": return "Voice Listening";
    case "processing": return "Voice Processing";
    case "responding": return "Voice Responding";
    case "error": case "mic-denied": return "Voice Error";
    default: return "Voice Idle";
  }
}
