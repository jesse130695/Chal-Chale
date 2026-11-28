"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Armchair, CalendarDays, Check, Delete, Pause, RefreshCw, Speech, TrainFront } from "lucide-react";
import { HeaderB } from "@/components/ui/Header";
import { Orb } from "@/components/ui/Orb";
import { MicButton, RoundButton } from "@/components/ui/controls";
import { InfoChip, StatusPill } from "@/components/ui/bits";
import { Sheet, SheetRow } from "@/components/ui/Sheet";
import { fit } from "@/lib/fit";
import { mergeTrip, parseLocal, type Highlight } from "@/lib/nlu-local";
import { shortDate, todayIST } from "@/lib/format";
import { STATIONS, station } from "@/lib/sample-data";
import { getState, setState, useApp } from "@/lib/store";
import { routeCode } from "@/lib/trains";
import { SoundHint, VoiceOffChip } from "@/components/app/SoundBits";
import { dismissSoundHint } from "@/lib/sound-help";
import { handleTurn } from "@/lib/engine";
import { clearWords, finishListening, isPaused, leaveListening, listenAgain, togglePause } from "@/lib/voice/controller";
import { voiceTitle } from "@/components/app/titles";
import { classChipLabel } from "@/components/app/labels";
import type { ClassCode } from "@/lib/types";

const REF_H = 884; // reference render height for Screen 3 (image 03 at 390 px)

export default function VoiceListening() {
  const router = useRouter();
  const nav = (p: string) => router.push(p);
  const voice = useApp((s) => s.voice);
  const transcript = useApp((s) => s.transcript);
  const interim = useApp((s) => s.interim);
  const micLevel = useApp((s) => s.micLevel);
  const trip = useApp((s) => s.trip);
  const pending = useApp((s) => s.pending);
  const loading = useApp((s) => s.loading);
  const messages = useApp((s) => s.messages);
  const [paused, setPaused] = useState(false);
  const [correct, setCorrect] = useState<Highlight | null>(null);
  const g = (min: number, max: number) => fit(min, max, REF_H);
  // shorter phones (667 px, e.g. iPhone SE): `a` px at 667 growing to the 844 value, then the tall-phone value
  // (the same line continues below 667 px, down to about 560 px: the frame is that short while the debug panel is open)
  const sh = (a: number, b: number, max = b) => {
    const k = (b - a) / 177;
    const floor = Math.max(0, Math.round(a - k * 107));
    return `calc(clamp(${floor}px, calc(${a}px + (var(--frame-h) - 667px) * ${k.toFixed(5)}), ${b}px) + ${g(b, max)} - ${b}px)`;
  };
  const today = todayIST();

  const text = `${transcript}${interim ? `${transcript ? " " : ""}${interim}` : ""}`;
  const live = useMemo(() => parseLocal(text, today), [text, today]);
  // chips appear as each detail is understood: what was already said plus what is being said now
  // a new route being said starts a new trip: the last search's date is not shown (it will be asked)
  const fresh = !pending && Boolean(live.from || live.to) && (live.from !== trip.from || live.to !== trip.to || Boolean(live.from && live.to));
  const heardNow = Boolean(`${transcript} ${interim}`.trim());
  // nothing heard yet in this session: no chips from the last search
  const chipsTrip = !heardNow && !pending ? ({ passengers: 1, quota: "GN" } as typeof trip) : mergeTrip(fresh ? { passengers: 1, quota: trip.quota ?? "GN" } : trip, live);

  // After a one-question follow-up is spoken, listen again in the same screen
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (pending && voice === "idle" && getState().mode === "voice") {
      const key = JSON.stringify(pending) + messages.length;
      if (asked.current !== key) {
        asked.current = key;
        void listenAgain(nav);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, voice, messages.length]);

  const lastAssistant = messages.at(-1)?.role === "assistant" ? messages.at(-1)!.text : null;
  // a question, or the "understood … Ek second" line while the search runs
  const lastQuestion = pending || voice === "processing" || voice === "responding" ? lastAssistant : null;
  const listenNote = useApp((s) => s.listenNote);
  // the first-use volume hint uses the chip row above the mic bar while no detail chips are showing yet
  const soundHint = useApp((s) => s.soundHint);
  const hasChips = pending?.slot === "station" || Boolean(chipsTrip.from || chipsTrip.to || chipsTrip.date || chipsTrip.classCode);
  const showHint = Boolean(soundHint) && !hasChips;
  useEffect(() => { if (soundHint && hasChips) dismissSoundHint(); }, [soundHint, hasChips]);
  const statusText = voice === "processing" ? "Understanding your journey…" : paused ? "Paused. Tap the mic to keep speaking or tap done." : listenNote ?? "Listening to you… Keep speaking or tap done.";

  const onMic = () => {
    if ((voice === "listening" || (voice === "processing" && !getState().busy)) && !isPaused()) return finishListening();
    if (isPaused()) { togglePause(); setPaused(false); return; }
    void listenAgain(nav);
  };

  return (
    <main className="absolute inset-0 flex flex-col overflow-y-auto overflow-x-hidden bg-page no-scrollbar">
      <HeaderB title={voiceTitle(voice === "idle" ? "listening" : voice)} onBack={() => { leaveListening(); router.push("/assistant"); }} />

      <div className="flex shrink-0 items-center justify-between px-4" style={{ marginTop: sh(6, 10) }}>
        <StatusPill className="h-7 px-3 text-[13px] font-semibold text-ink" dot={voice === "processing" ? "#8C80E6" : "var(--purple)"}>
          {voice === "processing" ? "Processing…" : paused ? "Paused" : "Listening…"}
        </StatusPill>
        <StatusPill className="h-7 px-3 text-[12.9px] font-medium text-ink-2" dot={false}>
          <IndiaFlag />
          Hindi / English Mix
        </StatusPill>
      </div>

      <div className="flex shrink-0 justify-center" style={{ marginTop: sh(8, 30, 48) }}>
        <Orb state={voice === "processing" ? "processing" : "listening"} size={sh(150, 235, 255)} level={micLevel} />
      </div>

      <div className="mx-auto flex h-[38px] w-[135px] shrink-0 items-center justify-center gap-[7px] rounded-full bg-white" style={{ marginTop: sh(8, 16, 32), boxShadow: "0 8px 22px rgba(83,65,205,.06)" }} aria-hidden>
        <Waveform level={paused ? 0 : micLevel} />
      </div>

      <section className="mx-4 shrink-0 rounded-[22px] bg-white px-4 pb-3 pt-[16px]" style={{ marginTop: sh(10, 20, 25), minHeight: sh(118, 161), boxShadow: "0 12px 32px rgba(83,65,205,.08)" }}>
        <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-ink-2">
          <Speech size={16} strokeWidth={2} className="text-purple" aria-hidden />
          Live speech transcription
        </p>
        <div className="mt-2 overflow-y-auto" style={{ maxHeight: sh(54, 80) }}>
          <Transcript text={text} highlights={live.highlights} onToken={setCorrect} />
        </div>
        <div className="mt-2 flex items-start gap-3">
          <span className="mt-[7px] size-2 shrink-0 rounded-full bg-purple" aria-hidden />
          <p className="flex-1 text-[13px] leading-[19px] text-ink-2" aria-live="polite">{lastQuestion ?? statusText}</p>
          <button type="button" aria-label="Clear transcript" onClick={clearWords} className="press -mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center text-ink">
            <Delete size={22} strokeWidth={1.9} aria-hidden />
          </button>
        </div>
      </section>

      <div className="no-scrollbar flex shrink-0 gap-[7px] overflow-x-auto px-4" style={{ marginTop: 11 }}>
        {showHint ? <SoundHint /> : <VoiceOffChip />}
        {showHint ? null : pending?.slot === "station-confirm" ? (
          <>
            <InfoChip className="h-9 px-4 text-[13px] font-semibold text-purple" icon={<Check size={15} aria-hidden />} onClick={() => void handleTurn({ text: "Haan", via: "voice" })}>
              Haan, {station(pending.code).city}
            </InfoChip>
            <InfoChip className="h-9 px-4 text-[13px] font-semibold text-ink" onClick={() => void handleTurn({ text: "Nahi", via: "voice" })}>
              Nahi
            </InfoChip>
          </>
        ) : pending?.slot === "station" ? (
          pending.options.map((code) => (
            <InfoChip key={code} className="h-9 px-3.5 text-[13px] font-semibold text-purple" icon={<TrainFront size={15} aria-hidden />} onClick={() => void handleTurn({ text: station(code).name, via: "voice", structured: { [pending.role]: code } })}>
              {station(code).name} ({code})
            </InfoChip>
          ))
        ) : (
          <>
            {(chipsTrip.from || chipsTrip.to) && (
              <InfoChip className="h-[26px] px-2.5 text-[11.5px] font-medium text-ink" icon={<TrainFront size={14} strokeWidth={2} className="text-purple" aria-hidden />}>
                {chipsTrip.from ? (live.corrected?.from !== undefined ? `${station(chipsTrip.from).city} (${chipsTrip.from})` : routeCode(chipsTrip.from)) : "…"} → {chipsTrip.to ? (live.corrected?.to !== undefined ? `${station(chipsTrip.to).city} (${chipsTrip.to})` : routeCode(chipsTrip.to)) : "…"}
              </InfoChip>
            )}
            {chipsTrip.date && (
              <InfoChip className="h-[26px] px-2.5 text-[11.5px] font-medium text-ink" icon={<CalendarDays size={14} strokeWidth={2} className="text-purple" aria-hidden />}>
                {shortDate(chipsTrip.date)}
              </InfoChip>
            )}
            {chipsTrip.classCode && (
              <InfoChip className="h-[26px] px-2.5 text-[11.5px] font-medium text-ink" icon={<Armchair size={14} strokeWidth={2} className="text-purple" aria-hidden />}>
                {classChipLabel(chipsTrip.classCode)}
              </InfoChip>
            )}
          </>
        )}
        <span className="w-1 shrink-0" aria-hidden />
      </div>

      <div className="mx-4 flex shrink-0 items-center justify-between rounded-[46px] bg-white px-4" style={{ height: sh(84, 92), marginTop: sh(8, 18, 28), boxShadow: "0 12px 32px rgba(83,65,205,.08)" }}>
        <RoundButton size={48} tone="lav" label={paused ? "Resume listening" : "Pause listening"} pressed={paused} onClick={() => { togglePause(); setPaused(isPaused()); }}>
          <Pause size={24} strokeWidth={2.2} aria-hidden />
        </RoundButton>
        <MicButton onClick={onMic} label={voice === "listening" ? "Done speaking" : "Tap to speak"} level={micLevel} />
        <RoundButton size={48} tone="lav2" label="Done" onClick={() => { setPaused(false); finishListening(); }}>
          <Check size={24} strokeWidth={2.4} className="text-purple" aria-hidden />
        </RoundButton>
      </div>

      <p className="flex shrink-0 items-center justify-center gap-2 pb-4 text-[11.7px] font-medium text-ink-2" style={{ marginTop: sh(4, 8), paddingBottom: `calc(${sh(8, 16)} + var(--safe-bottom))` }} aria-live="polite">
        <RefreshCw size={15} strokeWidth={2.2} className="text-purple" style={{ animation: voice === "processing" ? "orb-spin 1.2s linear infinite" : undefined }} aria-hidden />
        {loading ?? "AI is processing your journey parameters…"}
      </p>

      {correct && <CorrectSheet token={correct} text={text} onClose={() => setCorrect(null)} />}
    </main>
  );
}

function Transcript({ text, highlights, onToken }: { text: string; highlights: Highlight[]; onToken: (h: Highlight) => void }) {
  if (!text) return <p className="font-display text-[17.5px] font-medium leading-[27px] tracking-[-0.02em] text-muted">“…”</p>;
  const parts: React.ReactNode[] = [];
  let i = 0;
  highlights.forEach((h, k) => {
    if (h.start < i) return;
    if (h.start > i) parts.push(<span key={`t${k}`}>{text.slice(i, h.start)}</span>);
    const word = text.slice(h.start, h.end);
    const cls =
      h.kind === "station"
        ? "text-purple font-semibold"
        : h.kind === "date"
          ? "rounded-md bg-pink-100 px-1.5 py-[2px]"
          : "rounded-md bg-lav-200 px-1.5 py-[2px]";
    parts.push(
      <button key={`h${k}`} type="button" onClick={() => onToken(h)} className={`${cls} inline cursor-pointer`} title="Tap to correct">
        {word}
        {h.fix && <span className="ml-1 rounded-md bg-lav-100 px-1.5 text-[13px] font-semibold text-purple" data-fix>→ {h.fix}</span>}
      </button>,
    );
    i = h.end;
  });
  if (i < text.length) parts.push(<span key="end">{text.slice(i)}</span>);
  return <p className="font-display text-[17.5px] font-medium leading-[27px] tracking-[-0.025em] text-ink">“{parts}”</p>;
}

/** Tap a highlighted word to correct it. */
function CorrectSheet({ token, text, onClose }: { token: Highlight; text: string; onClose: () => void }) {
  const word = text.slice(token.start, token.end);
  const [date, setDate] = useState(getState().trip.date ?? "");
  const replace = (newWord: string, patch: Partial<ReturnType<typeof getState>["trip"]>) => {
    const s = getState();
    const fixed = s.transcript.replace(word, newWord);
    setState({ transcript: fixed, trip: { ...s.trip, ...patch } });
    onClose();
  };
  const role = (() => {
    const p = parseLocal(text, todayIST());
    const code = STATIONS.find((st) => st.aliases.includes(word.toLowerCase()))?.code;
    return code && p.from === code ? "from" : "to";
  })();
  return (
    <Sheet title={`Correct “${word}”`} onClose={onClose}>
      {token.kind === "station" &&
        STATIONS.map((st) => (
          <SheetRow key={st.code} icon={<TrainFront size={18} aria-hidden />} title={`${st.name} (${st.code})`} subtitle={st.city} onClick={() => replace(st.city, { [role]: st.code })} />
        ))}
      {token.kind === "class" &&
        (["CC", "EC", "3A", "2A", "SL"] as ClassCode[]).map((c) => (
          <SheetRow key={c} icon={<Armchair size={18} aria-hidden />} title={classChipLabel(c)} onClick={() => replace(classChipLabel(c).split(" • ")[1], { classCode: c })} />
        ))}
      {token.kind === "date" && (
        <div className="flex gap-2">
          <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl bg-lav-50 px-3"><CalendarDays size={18} className="text-purple" aria-hidden />
            <input type="date" aria-label="Travel date" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent text-[15px] outline-none" />
          </label>
          <button type="button" disabled={!date} className="press btn-gradient h-12 rounded-2xl px-5 text-[15px] font-semibold text-white disabled:opacity-50" onClick={() => replace(shortDate(date).split(", ")[1], { date })}>Use</button>
        </div>
      )}
    </Sheet>
  );
}

/** 11 bars in purple, mauve and charcoal; heights follow the live microphone level. */
function Waveform({ level }: { level: number }) {
  const base = [0.45, 0.62, 0.95, 0.5, 0.72, 1, 0.55, 0.78, 0.48, 0.66, 0.38];
  const colours = ["#5341CD", "#5341CD", "#7B5A6E", "#5341CD", "#4A4E5A", "#5341CD", "#7B5A6E", "#5341CD", "#4A4E5A", "#5341CD", "#7B5A6E"];
  const [t, setT] = useState(0);
  useEffect(() => {
    if (level <= 0.01) return;
    const id = requestAnimationFrame(() => setT((x) => x + 1));
    return () => cancelAnimationFrame(id);
  }, [level, t]);
  return (
    <>
      {base.map((b, i) => {
        const wobble = level > 0.01 ? 0.8 + 0.2 * Math.sin(t / 3 + i * 1.7) : 1;
        const h = level > 0.01 ? 10 + 26 * Math.min(1, level * 2.8) * b * wobble : 6 + 12 * b; // calm when silent
        return <span key={i} className="w-[3px] rounded-full" style={{ height: Math.round(h), background: colours[i], transition: "height 70ms linear" }} />;
      })}
    </>
  );
}

function IndiaFlag() {
  return (
    <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden className="shrink-0 overflow-hidden rounded-[2px]">
      <rect width="20" height="4.67" fill="#FF9933" />
      <rect y="4.67" width="20" height="4.67" fill="#fff" />
      <rect y="9.33" width="20" height="4.67" fill="#138808" />
      <circle cx="10" cy="7" r="1.6" fill="none" stroke="#000080" strokeWidth=".5" />
    </svg>
  );
}
