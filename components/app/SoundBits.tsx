"use client";

import { useEffect } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cx } from "@/components/ui/bits";
import { saveSession } from "@/lib/engine";
import { dismissSoundHint } from "@/lib/sound-help";
import { getState, setState, useApp } from "@/lib/store";
import { unlockAudio } from "@/lib/voice/player";

/** First-use volume reminder (in the flow above the mic bar; gone after 5 s or a tap). */
export function SoundHint({ className = "" }: { className?: string }) {
  const text = useApp((s) => s.soundHint);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(dismissSoundHint, 5000);
    return () => clearTimeout(t);
  }, [text]);
  if (!text) return null;
  return (
    <button
      type="button"
      data-sound="hint"
      onClick={dismissSoundHint}
      aria-label={`${text} Tap to close.`}
      className={cx("flex w-full items-start gap-2 rounded-[14px] bg-lav-100 px-3 py-[7px] text-left", className)}
      style={{ animation: "fade-in 160ms ease-out" }}
    >
      <Volume2 size={15} strokeWidth={2.2} className="mt-[1px] shrink-0 text-purple" aria-hidden />
      <span className="min-w-0 flex-1 text-[11.5px] font-medium leading-[15px] text-ink" role="status">{text}</span>
    </button>
  );
}

/** "Voice off" near the mic bar while spoken replies are off; a tap turns them back on. */
export function VoiceOffChip({ className = "" }: { className?: string }) {
  const speaker = useApp((s) => s.settings.speaker);
  if (speaker) return null;
  return (
    <button
      type="button"
      data-sound="voice-off"
      onClick={() => {
        unlockAudio();
        setState({ settings: { ...getState().settings, speaker: true } });
        saveSession();
      }}
      aria-label="Voice off. Tap to turn spoken replies on."
      className={cx("press inline-flex h-[26px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-pink-50 px-2.5 text-[11.5px] font-semibold text-ink", className)}
    >
      <VolumeX size={14} strokeWidth={2.2} className="text-purple" aria-hidden />
      Voice off <span className="font-medium text-purple">· Turn on</span>
    </button>
  );
}
