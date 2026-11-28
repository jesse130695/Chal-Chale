"use client";

import { useRouter } from "next/navigation";
import { Armchair, Keyboard, Languages, Lightbulb, Mic, SlidersHorizontal, TrainFront, Volume2, VolumeX } from "lucide-react";
import { HeaderA, BackCircle, CircleButton } from "@/components/ui/Header";
import { BottomNav } from "@/components/ui/BottomNav";
import { Orb, orbStateFor } from "@/components/ui/Orb";
import { MicButton, RoundButton } from "@/components/ui/controls";
import { IconCircle } from "@/components/ui/bits";
import { fit, fitDown } from "@/lib/fit";
import { VoiceOffChip } from "@/components/app/SoundBits";
import { handleTurn, saveSession } from "@/lib/engine";
import { getState, setState, useApp } from "@/lib/store";
import { stopSpeaking, unlockAudio } from "@/lib/voice/player";
import { tapMic } from "@/lib/voice/controller";
import { voiceTitle } from "@/components/app/titles";

const REF_H = 994; // reference render height for Screen 2 (image 02 at 390 px)

const TRY_SAYING = [
  { tone: "lav" as const, icon: <Mic size={15} strokeWidth={2.1} className="text-purple" aria-hidden />, text: "Delhi se Varanasi kal subah" },
  { tone: "pink" as const, icon: <TrainFront size={15} strokeWidth={2} className="text-ink-2" aria-hidden />, text: "Mumbai to Goa Vande Bharat on Sunday" },
  { tone: "blue" as const, icon: <Armchair size={15} strokeWidth={2} className="text-ink-2" aria-hidden />, text: "Check Tatkal seats for Bangalore" },
];

export default function VoiceIdle() {
  const router = useRouter();
  const voice = useApp((s) => s.voice);
  const speaker = useApp((s) => s.settings.speaker);
  const outLevel = useApp((s) => s.outLevel);
  const loading = useApp((s) => s.loading);
  const busy = useApp((s) => s.busy);
  const g = (min: number, max: number) => fit(min, max, REF_H);
  // below 844 px the layout keeps shrinking (small phones, debug panel open) so the mic bar always shows
  const d = (low: number, min: number, max: number) => fitDown(low, min, max, REF_H);
  const orbSize = d(112, 180, 220);

  const sendChip = (text: string) => {
    if (getState().busy) return;
    unlockAudio();
    void handleTurn({ text, via: "voice" });
  };

  return (
    <main className="absolute inset-0 flex flex-col overflow-hidden bg-page">
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-20 h-[560px] w-[520px]" style={{ background: "radial-gradient(closest-side, var(--glow-blush) 0%, rgba(252,236,246,.75) 45%, rgba(252,236,246,0) 100%)" }} />
      <HeaderA title={voiceTitle(voice)}>
        <div className="flex h-[54px] items-start justify-between px-4 pt-[5px]">
          <BackCircle onClick={() => { stopSpeaking("navigate"); router.push("/"); }} />
          <div className="flex flex-col items-center">
            <p className="font-display flex items-center gap-1.5 text-[18.5px] font-semibold leading-[22px] tracking-[-0.02em] text-ink">
              <span className="size-2 rounded-full" style={{ background: "#8C80E6" }} aria-hidden />
              Voice Assistant
            </p>
            <span className="mt-[4px] inline-flex h-[19px] items-center gap-1.5 rounded-full bg-lav-100/80 px-3 text-[12.5px] font-medium tracking-[0.01em] text-ink-2">
              <Languages size={13} strokeWidth={2} className="text-purple" aria-hidden />
              English &amp; Hindi Enabled
            </span>
          </div>
          <CircleButton label="Language and voice settings" onClick={() => setState({ sheet: "settings" })}>
            <SlidersHorizontal size={21} strokeWidth={2.1} aria-hidden />
          </CircleButton>
        </div>
      </HeaderA>

      <section className={`debug-scroll no-scrollbar relative z-10 flex min-h-0 shrink flex-col items-center px-[25px] ${speaker ? "" : "overflow-y-auto"}`}>
        <div className="flex shrink-0 justify-center" style={{ marginTop: d(2, 8, 25), width: orbSize, height: orbSize }}>
          <Orb size={orbSize} state={orbStateFor(voice)} level={outLevel} />
        </div>

        <h2 className="font-display mt-0 text-center text-[26px] font-semibold leading-[34px] tracking-[-0.035em] text-ink" style={{ marginTop: d(4, 10, 22) }}>
          Where would you like to
          <br />
          travel today?
        </h2>
        <p className="text-center text-[16px] leading-[26px] text-ink-2" style={{ marginTop: g(3, 5) }}>
          Just speak naturally. I&apos;ll help you find your train, check quotas, and seat availability.
        </p>

        <p className="flex items-center gap-1.5 text-[12px] font-medium uppercase leading-4 tracking-[0.08em] text-ink-2" style={{ marginTop: d(4, 10, 22) }}>
          <Lightbulb size={15} strokeWidth={2} className="text-purple" aria-hidden />
          Try saying
        </p>

        <ul className="w-full" style={{ marginTop: d(4, 8, 12) }}>
          {TRY_SAYING.map((c, i) => (
            <li key={c.text} style={{ marginTop: i ? d(4, 8, 12) : 0 }}>
              <button
                type="button"
                onClick={() => sendChip(c.text)}
                disabled={busy}
                className="press flex w-full items-center gap-2 rounded-full bg-white pl-4 pr-4 text-left disabled:opacity-70"
                style={{ height: d(44, 46, 50), boxShadow: "0 8px 24px rgba(83,65,205,.06)" }}
              >
                <IconCircle size={28} tone={c.tone}>{c.icon}</IconCircle>
                <span className="line-clamp-2 min-w-0 flex-1 text-[14.5px] font-semibold leading-[18px] tracking-[-0.018em] text-ink">“{c.text}”</span>
                <span className="ml-[3px] shrink-0 text-[13px] font-semibold text-purple">Ask</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* the mic bar stays on screen on every phone; on short phones only the part above scrolls */}
      <div className={`relative z-10 flex shrink-0 flex-col items-center px-[25px] ${speaker ? "" : "pb-3"}`}>
        {/* spoken replies off: a small label just above the mic bar, a tap turns them back on */}
        <VoiceOffChip className="mt-[10px]" />
        <div className="flex shrink-0 items-center justify-center gap-[14px]" style={{ marginTop: d(2, 4, 22) }}>
          <RoundButton
            label={speaker ? "Turn spoken replies off" : "Turn spoken replies on"}
            pressed={speaker}
            onClick={() => {
              if (speaker) stopSpeaking("pause");
              setState({ settings: { ...getState().settings, speaker: !speaker } });
              saveSession();
            }}
          >
            {speaker ? <Volume2 size={22} strokeWidth={2} aria-hidden /> : <VolumeX size={22} strokeWidth={2} aria-hidden />}
          </RoundButton>
          <MicButton onClick={() => void tapMic((p) => router.push(p))} label="Tap mic to speak" active={voice === "processing"} level={voice === "responding" ? outLevel : 0} />
          <RoundButton label="Open Smart Chat" onClick={() => { stopSpeaking("navigate"); setState({ mode: "chat" }); router.push("/chat"); }}>
            <Keyboard size={22} strokeWidth={2} aria-hidden />
          </RoundButton>
        </div>
        <p className="text-center text-[13px] leading-[18px] text-ink-2" style={{ marginTop: g(2, 9) }} aria-live="polite">
          {loading ?? "Tap mic to speak or tap keyboard for smart chat"}
        </p>
      </div>
      <div className="min-h-0 flex-1" aria-hidden />

      <BottomNav active="assistant" onCentre={() => void tapMic((p) => router.push(p))} />
    </main>
  );
}
