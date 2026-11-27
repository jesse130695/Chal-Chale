"use client";

import { Pause, Play } from "lucide-react";
import { useState } from "react";
import { playBrief } from "@/lib/engine";
import { setState, useApp } from "@/lib/store";
import { isSpeaking, stopSpeaking, unlockAudio } from "@/lib/voice/player";
import { wordCount } from "@/lib/voice/phrases";

/** Dark voice-brief player: plays the real spoken brief (≤ 14 s). The title is the spoken line; tap it to read it all. */
export function VoiceBrief() {
  const brief = useApp((s) => s.brief);
  const voice = useApp((s) => s.voice);
  const outLevel = useApp((s) => s.outLevel);
  const speaker = useApp((s) => s.settings.speaker);
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  if (!brief) return null;
  const active = playing && voice === "responding";
  // estimate until the real clip length is known (calm pace ≈ 2.4 words a second)
  const secs = Math.min(14, Math.round(brief.durationSec ?? wordCount(brief.display) / 2.4));
  const bars = [0.35, 0.6, 0.85, 0.45, 0.7, 0.4, 0.95, 0.5, 0.75, 0.42, 0.8, 0.9, 0.55, 0.38];
  const played = active ? Math.round(((Date.now() / 1000) % Math.max(secs, 1)) / Math.max(secs, 1) * bars.length) : 0;

  const toggle = async () => {
    unlockAudio();
    if (active || isSpeaking()) {
      stopSpeaking("pause");
      setPlaying(false);
      setState({ voice: "idle" });
      return;
    }
    if (!speaker) {
      setState({ toast: "Spoken replies are off. Turn them on with the speaker or sliders." });
      return;
    }
    setPlaying(true);
    await playBrief();
    setPlaying(false);
  };

  return (
    <div className="rounded-[14px] bg-dark-card px-4 pb-[18px] pt-4" style={{ boxShadow: "0 14px 30px rgba(46,48,60,.22)" }}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => void toggle()} aria-label={active ? "Pause voice brief" : "Play voice brief"} className="press flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-ink">
          {active ? <Pause size={17} strokeWidth={2.4} aria-hidden /> : <Play size={17} strokeWidth={2.4} className="ml-0.5" aria-hidden />}
        </button>
        <button type="button" onClick={() => setExpanded((x) => !x)} className="min-w-0 flex-1 text-left" aria-expanded={expanded} aria-label="Show the full voice brief">
          <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-white">
            <span className="size-2 rounded-full bg-[#F4A9C3]" aria-hidden />
            AI Voice Brief
          </span>
          <span className={`mt-0.5 block text-[14px] leading-[19px] text-white/80 ${expanded ? "" : "truncate"}`}>{brief.display}</span>
        </button>
        <span className="shrink-0 self-start rounded-full bg-white/12 px-2.5 py-1 text-[13px] font-semibold text-white/80" style={{ background: "rgba(255,255,255,.12)" }}>
          0:{String(secs).padStart(2, "0")}
        </span>
      </div>
      <div className="mt-3 flex h-5 items-center justify-between px-1" aria-hidden>
        {bars.map((b, i) => {
          const pink = active ? i < played : i === 11;
          const h = active ? 6 + 14 * b * (0.4 + Math.min(1, outLevel * 1.6) * 0.6) : 6 + 12 * b;
          return <span key={i} className="w-[3px] rounded-full" style={{ height: Math.round(h), background: pink ? "#F4A9C3" : i % 3 === 0 ? "#C9C7FE" : "#fff", opacity: pink ? 1 : 0.85, transition: "height 80ms linear" }} />;
        })}
      </div>
    </div>
  );
}
