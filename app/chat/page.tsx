"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowLeftRight, CalendarDays, Check, EllipsisVertical, Mic, Plus, RefreshCw, Route, Sofa, TrainFront, UtensilsCrossed } from "lucide-react";
import { HeaderA, BackCircle, CircleButton } from "@/components/ui/Header";
import { BottomNav } from "@/components/ui/BottomNav";
import { InfoChip, LoadingDots } from "@/components/ui/bits";
import { AssistantBubble, AssistantRow, UserBubble } from "@/components/chat/Bubbles";
import { VoiceBrief } from "@/components/chat/VoiceBrief";
import { TrainCard } from "@/components/chat/TrainCard";
import { compareFares, confirmBooking, ensureGreeting, foodOptions, handleTurn, offerNormalSearch, runSearch, saveSession, selectTrain, tatkalReply } from "@/lib/engine";
import { addDays, clockTime, durationLabel, rupees, shortDate, todayIST } from "@/lib/format";
import { station } from "@/lib/sample-data";
import { getState, setState, useApp } from "@/lib/store";
import { classOf, routeName, type TrainResult } from "@/lib/trains";
import { VoiceOffChip } from "@/components/app/SoundBits";
import { StartOverButton } from "@/components/app/StartOver";
import { stopSpeaking } from "@/lib/voice/player";
import { tapMic } from "@/lib/voice/controller";
import type { ChatMessage, ClassCode } from "@/lib/types";

export default function SmartChat() {
  const router = useRouter();
  const messages = useApp((s) => s.messages);
  const results = useApp((s) => s.results);
  const trip = useApp((s) => s.trip);
  const busy = useApp((s) => s.busy);
  const loading = useApp((s) => s.loading);
  const showMore = useApp((s) => s.showMore);
  const replyLang = useApp((s) => s.settings.replyLang);
  const hydrated = useApp((s) => s.hydrated);
  const composer = useApp((s) => s.composer);
  const dateChips = useApp((s) => s.dateChips);
  const scroller = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  useEffect(() => {
    if (hydrated) ensureGreeting();
  }, [hydrated]);

  // smooth scroll: new results scroll to their intro; other messages to the bottom
  useEffect(() => {
    const el = scroller.current;
    if (!el || messages.length === lastCount.current) return;
    const first = lastCount.current === 0;
    lastCount.current = messages.length;
    if (first && messages.length <= 4) return;
    const last = messages.at(-1);
    if (last?.kind === "results") {
      document.getElementById(`m-${last.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const lastResultsId = [...messages].reverse().find((m) => m.kind === "results")?.id;
  const lastDateAsk = [...messages].reverse().find((m) => m.kind === "date-chips")?.id;
  const send = (text: string) => {
    const t = text.trim();
    if (!t || getState().busy) return;
    stopSpeaking("mic");
    setState({ composer: "" });
    void handleTurn({ text: t, via: "chat" });
  };
  const langLabel = replyLang === "en" ? "A" : "अ";

  return (
    <main className="absolute inset-0 flex flex-col overflow-hidden bg-page">
      <HeaderA title="Smart Chat" menu={false}>
        <div className="flex h-[48px] items-center gap-1 pl-4 pr-4">
          <BackCircle icon={<ArrowLeft size={22} strokeWidth={2} aria-hidden />} onClick={() => router.push("/assistant")} />
          <div className="ml-1 min-w-0 flex-1">
            <p className="flex items-center gap-2">
              <span className="font-display text-[18.5px] font-semibold leading-6 tracking-[-0.02em] text-ink">Smart Chat</span>
              <span className="inline-flex h-[22px] items-center rounded-full bg-lav-100 px-2.5 text-[12px] font-semibold text-purple">Live</span>
            </p>
            <p className="flex items-center gap-1.5 truncate text-[11.5px] font-medium leading-4 text-ink-2">
              <span className="size-[5px] rounded-full bg-purple" aria-hidden />
              AI Train Concierge • Hindi &amp; English
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setState({ settings: { ...getState().settings, replyLang: replyLang === "en" ? "hi" : "en" } }); saveSession(); }}
            className="press flex h-11 items-center"
            aria-label={`Reply language: ${replyLang === "en" ? "English" : "Hindi or Hinglish"}. Tap to switch.`}
          >
            <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-lav-100 px-2.5 text-[13px] text-purple">
              <span className={langLabel === "अ" ? "font-bold" : "opacity-70"}>अ</span> / <span className={langLabel === "A" ? "font-bold" : "opacity-70"}>A</span>
            </span>
          </button>
          <CircleButton label="Menu" onClick={() => setState({ sheet: "menu" })}>
            <EllipsisVertical size={21} strokeWidth={2.2} aria-hidden />
          </CircleButton>
        </div>
      </HeaderA>

      <div ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-3 pt-[2px]" aria-live="polite">
        <div className="space-y-[14px]">
          {messages.map((m) => (
            <Message
              key={m.id}
              m={m}
              isLatestResults={m.id === lastResultsId}
              showDateChips={(m.id === lastDateAsk && trip.date === undefined) || false}
              results={results}
              selected={trip.trainNumber}
              showMore={showMore}
              onSelect={(n) => void selectTrain(n, "chat")}
              onRetry={send}
            />
          ))}
          {dateChips && <DateChipsRow />}
          {(busy || loading) && getState().mode === "chat" && (
            <AssistantRow>
              <div className="inline-flex items-center gap-2.5 rounded-[20px] bg-white px-4 py-3 text-[14px] text-ink-2" style={{ boxShadow: "0 10px 30px rgba(83,65,205,.06)" }}>
                <LoadingDots />
                {loading ?? "Thinking…"}
              </div>
            </AssistantRow>
          )}
        </div>
      </div>

      <div className="relative z-10 shrink-0" style={{ paddingBottom: "clamp(8px, calc((var(--frame-h) - 844px) * 0.05 + 8px), 42px)" }}>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3 pt-1">
          <VoiceOffChip className="h-[30px]" />
          <QuickChip icon={<UtensilsCrossed size={14} strokeWidth={2} aria-hidden />} label="Food Options" onClick={() => (results?.length ? foodOptions() : setState({ toast: "Search a route first to see food options." }))} />
          <QuickChip icon={<ArrowLeftRight size={14} strokeWidth={2} aria-hidden />} label="Compare Fares" onClick={() => (results?.length ? compareFares() : setState({ toast: "Search a route first to compare fares." }))} />
          <QuickChip icon={<Sofa size={14} strokeWidth={2} aria-hidden />} label="Tatkal Availability" onClick={() => void tatkalReply("chat")} />
          <span className="w-1 shrink-0" aria-hidden />
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); send(composer); }}
          className="mx-4 flex h-[52px] items-center gap-2 rounded-full bg-white pl-2.5 pr-1.5"
          style={{ boxShadow: "0 10px 30px rgba(83,65,205,.08)" }}
        >
          <button type="button" aria-label="Add date or change class" onClick={() => setState({ sheet: "plus" })} className="press flex size-10 shrink-0 items-center justify-center rounded-full bg-lav-100 text-ink">
            <Plus size={20} strokeWidth={2} aria-hidden />
          </button>
          <input
            value={composer}
            onChange={(e) => setState({ composer: e.target.value })}
            placeholder="Type train, city, or date…"
            aria-label="Type your request"
            enterKeyHint="send"
            className="h-11 min-w-0 flex-1 bg-transparent pl-1.5 text-[16.5px] text-ink outline-none placeholder:text-muted"
            maxLength={300}
          />
          <button
            type={composer.trim() ? "submit" : "button"}
            aria-label={composer.trim() ? "Send" : "Speak"}
            onClick={composer.trim() ? undefined : () => void tapMic((p) => router.push(p))}
            className="press flex size-11 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: "var(--purple-soft)", boxShadow: "0 8px 18px rgba(108,92,231,.3)" }}
          >
            {composer.trim() ? <SendIcon /> : <Mic size={20} strokeWidth={2.1} aria-hidden />}
          </button>
        </form>
      </div>

      <BottomNav active="chat" onCentre={() => void tapMic((p) => router.push(p))} />
    </main>
  );
}

function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h13M12 5l7 7-7 7" />
    </svg>
  );
}

function QuickChip({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[12px] font-medium text-ink" style={{ boxShadow: "0 6px 16px rgba(83,65,205,.06)" }}>
      <span className="text-purple">{icon}</span>
      {label}
    </button>
  );
}

function DateChipsRow() {
  const t = todayIST();
  const nextFriday = (() => { for (let i = 1; i <= 7; i++) { const d = addDays(t, i); if (new Date(`${d}T00:00:00Z`).getUTCDay() === 5) return d; } return addDays(t, 7); })();
  const twentieth = (() => { const y = Number(t.slice(0, 4)); const cand = `${y}-12-20`; return cand >= t ? cand : `${y + 1}-12-20`; })();
  const chips: { label: string; patch: { date: string; timing?: "evening" } }[] = [
    { label: "Tomorrow", patch: { date: addDays(t, 1) } },
    { label: "Friday evening", patch: { date: nextFriday, timing: "evening" } },
    { label: "20 December", patch: { date: twentieth } },
  ];
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pl-[55px] pr-4">
      {chips.map((c) => (
        <InfoChip key={c.label} tone="white" className="h-10 px-4 text-[14px] font-semibold text-purple" icon={<CalendarDays size={16} aria-hidden />} onClick={() => { setState({ dateChips: false }); void handleTurn({ text: c.label, via: "chat", structured: c.patch }); }}>
          {c.label}
        </InfoChip>
      ))}
    </div>
  );
}
function Message({ m, isLatestResults, showDateChips, results, selected, showMore, onSelect, onRetry }: {
  m: ChatMessage; isLatestResults: boolean; showDateChips: boolean; results: TrainResult[] | null; selected?: string; showMore: boolean; onSelect: (n: string) => void; onRetry: (t: string) => void;
}) {
  if (m.role === "user") return <UserBubble text={m.text} time={m.at} />;
  const d = (m.data ?? {}) as Record<string, unknown>;
  switch (m.kind) {
    case "results": {
      const from = d.from as string;
      const to = d.to as string;
      const n = d.n as number;
      const [pre, post] = splitIntro(m.text, n);
      const list = isLatestResults && results ? results : null;
      const shown = list ? (showMore ? list : list.slice(0, 2)) : [];
      return (
        <div id={`m-${m.id}`} className="scroll-mt-2 space-y-[14px]">
          <AssistantRow>
            <AssistantBubble wide>
              <p>
                {pre}
                <span className="font-medium text-purple">{n} direct {n === 1 ? "train" : "trains"}</span>
                {post}
              </p>
              <InfoChip className="mt-3 h-[32px] w-full px-[14px] text-[11.6px] font-medium text-ink" icon={<Route size={16} strokeWidth={2} className="text-purple" aria-hidden />}>
                {routeName(from, list?.[0]?.train.source ?? "Rail Core")} → {routeName(to, list?.[0]?.train.source ?? "Rail Core")}
              </InfoChip>
            </AssistantBubble>
          </AssistantRow>
          {list && (
            <>
              <AssistantRow avatar={false}><VoiceBrief /></AssistantRow>
              {shown.map((r, i) => (
                <AssistantRow key={r.train.number} avatar={false}>
                  <TrainCard r={r} primary={i === 0} selected={selected === r.train.number} onSelect={() => onSelect(r.train.number)} />
                </AssistantRow>
              ))}
              {list.length > 2 && (
                <AssistantRow avatar={false}>
                  <button type="button" onClick={() => setState({ showMore: !showMore })} className="press flex h-11 w-full items-center justify-center rounded-full bg-lav-50 text-[15px] font-semibold text-purple">
                    {showMore ? "Show fewer trains" : `Show more trains (${list.length - 2})`}
                  </button>
                </AssistantRow>
              )}
              <AssistantRow avatar={false}>
                <p className="px-1 text-[12px] leading-4 text-muted">
                  {list[0].train.source === "Rail Core"
                    ? `Source: Rail Core${list[0].train.updatedAt ? `, updated ${clockTime(list[0].train.updatedAt)}` : ""}. Availability and fares can change. Booking here is a demo only.`
                    : "Source: Sample data. Times, fares and seats are illustrative, not live railway data."}
                </p>
              </AssistantRow>
            </>
          )}
        </div>
      );
    }
    case "food": {
      const nums = (d.numbers as string[]) ?? [];
      const rs = (results ?? []).filter((r) => nums.includes(r.train.number));
      return (
        <AssistantRow>
          <AssistantBubble wide time={m.at}>
            <p>{m.text}</p>
            <ul className="mt-2 space-y-2">
              {rs.map((r) => {
                const c = classOf(r.train, r.classCode);
                return (
                  <li key={r.train.number} className="rounded-2xl bg-lav-50 px-3 py-2.5 text-[14px] leading-5">
                    <span className="font-semibold">{r.train.name} ({r.train.number})</span>
                    <br />
                    <span className="text-ink-2">{c.catering > 0 ? `${r.train.cateringMeals ?? "Meals"} included in the fare, ₹${rupees(c.catering)} catering charge.` : "No catering charge in the sample data; carry food or buy on board."}</span>
                  </li>
                );
              })}
            </ul>
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "compare": {
      const nums = (d.numbers as string[]) ?? [];
      const rs = (results ?? []).filter((r) => nums.includes(r.train.number));
      return (
        <AssistantRow>
          <AssistantBubble wide time={m.at}>
            <p>{m.text}</p>
            <div className="mt-2 overflow-hidden rounded-2xl bg-lav-50">
              {rs.map((r, i) => (
                <div key={r.train.number} className={`flex items-center justify-between gap-2 px-3 py-2.5 text-[14px] ${i ? "border-t border-white" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.train.name}</p>
                    <p className="text-[12px] text-ink-2">{r.train.departure} → {r.train.arrival} · {durationLabel(r.durationMin)} · {r.classCode}</p>
                  </div>
                  <p className="font-display shrink-0 text-[17px] font-bold text-purple">₹{rupees(r.fare.perPassenger)}</p>
                </div>
              ))}
            </div>
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "tatkal":
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            <button type="button" onClick={() => void offerNormalSearch("chat")} className="press mt-2.5 inline-flex h-11 items-center gap-2 rounded-full bg-lav-50 px-4 text-[14px] font-semibold text-purple">
              <TrainFront size={16} aria-hidden /> Search normal trains
            </button>
          </AssistantBubble>
        </AssistantRow>
      );
    case "station-choice": {
      const opts = (d.options as string[]) ?? [];
      const role = (d.role as "from" | "to") ?? "to";
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {opts.map((c) => (
                <InfoChip key={c} className="h-10 px-3.5 text-[14px] font-semibold text-purple" icon={<TrainFront size={15} aria-hidden />} onClick={() => void handleTurn({ text: station(c).name, via: getState().mode, structured: { [role]: c } })}>
                  {station(c).name} ({c})
                </InfoChip>
              ))}
            </div>
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "no-trains": {
      const alt = d.alternative as { kind: "date"; date: string } | { kind: "class"; classCode: ClassCode } | null;
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            {alt && (
              <button
                type="button"
                onClick={() => {
                  const patch = alt.kind === "date" ? { date: alt.date } : { classCode: alt.classCode };
                  setState({ trip: { ...getState().trip, ...patch, trainNumber: undefined } });
                  void runSearch("chat");
                }}
                className="press mt-2.5 inline-flex h-11 items-center gap-2 rounded-full bg-lav-50 px-4 text-[14px] font-semibold text-purple"
              >
                {alt.kind === "date" ? <CalendarDays size={16} aria-hidden /> : <TrainFront size={16} aria-hidden />}
                {alt.kind === "date" ? `Try ${shortDate(alt.date)}` : `Try ${alt.classCode}`}
              </button>
            )}
            <div><StartOverButton className="mt-2" /></div>
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "station-confirm": {
      const code = d.code as string;
      const pending = getState().pending;
      const open = pending?.slot === "station-confirm" && pending.code === code;
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            {open && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                <InfoChip className="h-11 px-4 text-[14px] font-semibold text-purple" icon={<Check size={15} aria-hidden />} onClick={() => void handleTurn({ text: "Haan", via: getState().mode })}>
                  Haan, {station(code).city}
                </InfoChip>
                <InfoChip className="h-11 px-4 text-[14px] font-semibold text-ink" onClick={() => void handleTurn({ text: "Nahi", via: getState().mode })}>
                  Nahi
                </InfoChip>
              </div>
            )}
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "no-data": {
      const routes = (d.routes as { from: string; to: string; label: string }[]) ?? [];
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {routes.map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => void handleTurn({ text: r.label.replace(" → ", " to "), via: "chat", structured: { from: r.from, to: r.to, date: getState().trip.date } })}
                  className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-lav-50 px-3.5 text-[13.5px] font-semibold text-purple"
                >
                  <TrainFront size={15} aria-hidden />
                  {r.label}
                </button>
              ))}
            </div>
            <div><StartOverButton className="mt-2" /></div>
          </AssistantBubble>
        </AssistantRow>
      );
    }
    case "error":
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
            <button
              type="button"
              onClick={() => {
                if (typeof d.retryText === "string") onRetry(d.retryText);
                else if (d.retrySearch) void runSearch("chat");
                else if (d.retryConfirm) void confirmBooking("chat").catch(() => undefined);
              }}
              className="press mt-2.5 inline-flex h-11 items-center gap-2 rounded-full bg-lav-50 px-4 text-[14px] font-semibold text-purple"
            >
              <RefreshCw size={16} aria-hidden /> Try again
            </button>
          </AssistantBubble>
        </AssistantRow>
      );
    default:
      return (
        <AssistantRow>
          <AssistantBubble time={m.at}>
            <p>{m.text}</p>
          </AssistantBubble>
          {showDateChips && <div className="mt-2.5 -ml-[39px]"><DateChipsRow /></div>}
        </AssistantRow>
      );
  }
}

function splitIntro(text: string, n: number): [string, string] {
  const key = `${n} direct ${n === 1 ? "train" : "trains"}`;
  const i = text.indexOf(key);
  if (i < 0) return [text, ""];
  return [text.slice(0, i), text.slice(i + key.length)];
}
