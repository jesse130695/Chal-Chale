"use client";

import { useRouter } from "next/navigation";
import { AudioLines, Bot, CalendarDays, Keyboard, Lightbulb, Mic, MicOff, Navigation2, TrainFront, VolumeX, WandSparkles } from "lucide-react";
import { HeaderB } from "@/components/ui/Header";
import { IconCircle, StatusPill } from "@/components/ui/bits";
import { MicButton } from "@/components/ui/controls";
import { handleTurn, replyLangFor } from "@/lib/engine";
import { detectLang } from "@/lib/nlu-local";
import { SAMPLE_ROUTES } from "@/lib/sample-data";
import { getState, setState, useApp } from "@/lib/store";
import { renderPhrase } from "@/lib/voice/phrases";
import { stopSpeaking } from "@/lib/voice/player";
import { leaveListening, listenAgain, retryMic } from "@/lib/voice/controller";
import { StartOverButton } from "@/components/app/StartOver";

export default function VoiceRecovery() {
  const router = useRouter();
  const nav = (p: string) => router.push(p);
  const rec = useApp((s) => s.recovery);
  const perm = useApp((s) => s.micPermission);
  const lastLang = useApp((s) => s.lastLang);
  const denied = rec?.reason === "mic-denied" || perm === "denied" || perm === "unsupported";
  const network = rec?.reason === "network";
  const captured = rec?.captured?.trim() ?? "";
  const lang = replyLangFor(captured ? detectLang(captured) : lastLang);
  const heading = network ? renderPhrase("network_error", lang).display : "Apologies! I couldn't catch that.";
  const conf = rec?.confidence != null ? Math.round(rec.confidence * 100) : null;

  const typeInstead = () => {
    stopSpeaking("navigate");
    setState({ composer: captured, mode: "chat" });
    router.push("/chat");
  };
  const speakAgain = () => void listenAgain(nav);
  const specificDate = () => {
    stopSpeaking("navigate");
    setState({ dateChips: true, mode: "chat" });
    router.push("/chat");
  };

  return (
    <main className="no-scrollbar absolute inset-0 overflow-y-auto bg-page">
      <HeaderB title="Voice Error" onBack={() => { leaveListening(); router.push("/assistant"); }} />

      <div className="flex items-stretch gap-1.5 px-4" style={{ marginTop: 8 }}>
        <StatusPill className="min-h-[38px] flex-1 px-3 py-1.5" dot="#7B5A6E">
          <span className="text-[10.2px] font-semibold uppercase leading-[14px] tracking-[0.09em] text-ink-2">Voice assistance • Live recovery</span>
        </StatusPill>
        <span className="inline-flex min-h-[38px] w-[134px] shrink-0 items-center gap-2 rounded-full bg-lav-100 px-3 text-[11.5px] font-medium leading-[14px] text-ink-2">
          <AudioLines size={15} strokeWidth={2} aria-hidden className="shrink-0" />
          Station Ambient Mode
        </span>
      </div>

      {!denied && (<>
      <p className="mt-[12px] px-4 text-right text-[11px] text-muted">
        <span className="font-semibold text-ink-2">You spoke</span> Just now
      </p>

      <div className="ml-20 mr-4 mt-[5px] rounded-[24px] px-[17px] pb-[17px] pt-[18px]" style={{ background: "#E8E4FF" }}>
        <p className="text-[16.4px] leading-[28px] text-[#2E2A6B]">
          “{captured ? `${network ? "" : "…"}${captured}${network ? "" : "…"} ` : ""}
          {!network && (
            <span className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 align-baseline" style={{ background: "#FFDEEA" }}>
              <VolumeX size={14} strokeWidth={2} aria-hidden />[unclear audio]
            </span>
          )}
          {!network && " …"}”
        </p>
        {!network && (
          <div className="mt-[9px] flex items-center gap-3 rounded-full px-3.5 py-[3px]" style={{ background: "rgba(243,242,255,.85)" }}>
            <MicOff size={16} strokeWidth={2} className="shrink-0 text-purple" aria-hidden />
            <p className="flex-1 text-[11px] font-semibold leading-[14px] text-purple">
              {captured ? <>Low Confidence{conf != null ? <><br />({conf}%)</> : null}</> : "No speech detected"}
            </p>
            <DottedWave />
          </div>
        )}
      </div>
      </>)}

      <div className="mt-[24px] flex gap-2 pl-4 pr-4">
        <span className="relative mt-0 flex size-10 shrink-0 items-center justify-center rounded-full bg-purple text-white" aria-hidden>
          <Bot size={21} strokeWidth={2} />
          <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white" style={{ background: "#E8577E" }} />
        </span>
        <section className="min-w-0 flex-1 rounded-[24px] bg-white px-4 pb-4 pt-[16px]" style={{ boxShadow: "0 12px 32px rgba(83,65,205,.07)" }}>
          <h2 className="font-display text-[17.4px] font-semibold leading-[24px] tracking-[-0.03em] text-ink">{heading}</h2>
          <p className="mt-1 text-[14px] leading-[23px] text-ink-2">
            {network ? "Details captured so far are kept. Let's get your journey back on track:" : "Platform hum or background noise might have interrupted your sentence. Let's get your journey back on track:"}
          </p>
          <div className="mt-[14px] space-y-[6px]">
            <OptionRow tone="lav" icon={<Mic size={19} strokeWidth={2} className="text-purple" aria-hidden />} title="Try speaking again" badge="Recommended" sub="Hold your phone closer or shield the mic" onClick={speakAgain} />
            <OptionRow tone="pink" icon={<Keyboard size={19} strokeWidth={1.9} className="text-ink-2" aria-hidden />} title="Type in Hindi or English" sub="E.g., “Delhi to Varanasi kal sham”" onClick={typeInstead} />
            <OptionRow tone="blue" icon={<CalendarDays size={19} strokeWidth={1.9} className="text-ink-2" aria-hidden />} title="Use a specific travel date" sub="Say “Tomorrow” or “Friday evening”" onClick={specificDate} />
          </div>
          <StartOverButton className="mt-[10px]" />
          <p className="mt-[18px] flex gap-2 rounded-2xl bg-blue-50 px-3 py-3 text-[13.4px] leading-[20px] text-ink-2">
            <Lightbulb size={16} strokeWidth={1.9} className="mt-0.5 shrink-0 text-ink-2" aria-hidden />
            <span>Traveling through noisy junctions? You can switch languages anytime by saying “Hindi bolo”.</span>
          </p>
        </section>
      </div>

      <div className="mt-[30px] flex items-center justify-between px-4">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          <WandSparkles size={14} strokeWidth={2} className="text-purple" aria-hidden />
          Tap to autofill &amp; retry
        </p>
        <p className="text-[11px] font-medium text-ink-2">Popular routes</p>
      </div>
      <div className="no-scrollbar mt-[9px] flex gap-2 overflow-x-auto px-4 pb-1">
        {SAMPLE_ROUTES.map((r, i) => (
          <button
            key={r.label}
            type="button"
            onClick={() => {
              stopSpeaking("navigate");
              router.push("/chat");
              void handleTurn({ text: r.label, via: getState().micPermission === "granted" ? "voice" : "chat", structured: { from: r.from, to: r.to, routeOnly: true } });
            }}
            className="press inline-flex h-[36px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white px-[17px] text-[14px] font-semibold text-ink"
            style={{ boxShadow: "0 6px 18px rgba(83,65,205,.06)" }}
          >
            {i === 0 ? <TrainFront size={16} strokeWidth={2} className="text-purple" aria-hidden /> : <Navigation2 size={15} strokeWidth={2} className="text-[#7B5A6E]" aria-hidden />}
            {r.label}
          </button>
        ))}
        <span className="w-1 shrink-0" aria-hidden />
      </div>

      <div className="mt-[32px] flex gap-2.5 px-4">
        <button type="button" onClick={typeInstead} className="press flex h-14 flex-1 items-center justify-center gap-2.5 rounded-full bg-white text-[14.5px] font-semibold text-ink" style={{ boxShadow: "0 8px 22px rgba(83,65,205,.07)" }}>
          <Keyboard size={18} strokeWidth={1.9} className="text-purple" aria-hidden />
          Type Details
        </button>
        {(
          <button type="button" onClick={speakAgain} className="press flex h-14 flex-1 items-center justify-center gap-2.5 rounded-full text-[14.5px] font-semibold text-white" style={{ background: "var(--purple)", boxShadow: "0 12px 26px rgba(83,65,205,.32)" }}>
            <Mic size={17} strokeWidth={2.1} aria-hidden />
            Speak Again
          </button>
        )}
      </div>

      <div className="flex flex-col items-center" style={{ paddingBottom: "calc(16px + var(--safe-bottom))" }}>
        {denied ? (
          <p className="mt-6 rounded-full bg-lav-100 px-4 py-2.5 text-[14px] font-medium text-ink-2" role="status">Microphone is off. You can type instead.</p>
        ) : (
          <>
            <span className="relative z-10 mt-[1px] inline-flex items-center gap-1.5 rounded-full bg-dark-card px-3 py-1 text-[11px] font-medium text-white">
              <span className="size-1.5 rounded-full bg-[#F4A9C3]" aria-hidden />
              Tap to speak
            </span>
            <div className="-mt-1">
              <MicButton size={70} onClick={() => void retryMic(nav)} label="Retry microphone" />
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function OptionRow({ tone, icon, title, sub, badge, onClick }: { tone: "lav" | "pink" | "blue"; icon: React.ReactNode; title: string; sub: string; badge?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex w-full items-center gap-2.5 rounded-2xl bg-lav-50 px-2 py-[8px] text-left">
      <IconCircle size={40} tone={tone}>{icon}</IconCircle>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
          <span className="text-[14px] font-semibold leading-[19px] tracking-[-0.01em] text-ink">{title}</span>
          {badge && <span className="rounded-full bg-pink-100 px-1.5 text-[10.3px] font-semibold leading-[16px] text-ink-2">{badge}</span>}
        </span>
        <span className="block text-[13.2px] leading-[18px] text-ink-2">{sub}</span>
      </span>
    </button>
  );
}

function DottedWave() {
  const pattern = [2, 1, 4, 1, 1, 2, 1, 1, 4, 1, 1, 2, 1, 3, 1, 1];
  return (
    <span className="flex shrink-0 items-center gap-[3px]" aria-hidden>
      {pattern.map((h, i) => (
        <span key={i} className="w-[2.5px] rounded-full bg-purple" style={{ height: h * 4, opacity: h > 1 ? 0.9 : 0.55 }} />
      ))}
    </span>
  );
}
