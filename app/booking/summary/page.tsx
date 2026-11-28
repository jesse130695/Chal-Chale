"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Lock, PencilLine } from "lucide-react";
import { HeaderB } from "@/components/ui/Header";
import { PrimaryButton } from "@/components/ui/bits";
import { CompanionRow, DestinationBanner, SummaryCard } from "@/components/booking/SummaryCard";
import { bookingView, confirmBooking } from "@/lib/engine";
import { setState, useApp } from "@/lib/store";
import { stopSpeaking } from "@/lib/voice/player";
import { listenHere, stopHere , isStartingOver } from "@/lib/voice/controller";
import { StatusPill } from "@/components/ui/bits";

export default function BookingSummary() {
  const router = useRouter();
  const s = useApp((x) => x);
  const v = bookingView(s);

  useEffect(() => {
    if (s.hydrated && !v && !isStartingOver()) router.replace("/chat");
  }, [s.hydrated, v, router]);

  // after a spoken read-back, listen for the answer here ("haan, book karo")
  useEffect(() => {
    if (s.awaitingConfirm && s.voice === "idle") {
      setState({ awaitingConfirm: false });
      void listenHere((p) => router.push(p));
    }
  }, [s.awaitingConfirm, s.voice, router]);
  useEffect(() => () => stopHere(), []);

  if (!v) return <main className="absolute inset-0 bg-page" aria-busy="true" />;

  return (
    <main className="absolute inset-0 flex flex-col bg-page">
      <HeaderB title="Booking Summary" onBack={() => { stopSpeaking("navigate"); router.push("/chat"); }} />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-[10px]">
        <div className="mt-[6px] flex items-center justify-between">
          <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-purple">
            <span className="size-2 rounded-full bg-purple" aria-hidden />
            Step 3 of 3 • Review
          </p>
          <p className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
            <Lock size={14} strokeWidth={2} className="text-purple" aria-hidden />
            Demo Session
          </p>
        </div>
        <div className="mt-[7px]">
          <DestinationBanner to={v.train.to} durationMin={v.durationMin} />
        </div>
        <div className="mt-4">
          <SummaryCard
            m={{ train: v.train, date: v.date, classCode: v.classCode, classLong: v.cls.longLabel, seat: v.seat, traveller: v.traveller, fare: v.fare, durationMin: v.durationMin }}
            onSeat={v.cls.seats.length > 1 ? () => setState({ sheet: "seat" }) : undefined}
            onCatering={() => setState({ sheet: "catering" })}
          />
        </div>
        <div className="mt-[17px]">
          <CompanionRow onClick={() => { stopSpeaking("navigate"); router.push("/assistant"); }} />
        </div>
      </div>
      {s.voice === "listening" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[118px] z-10 flex justify-center">
          <StatusPill className="h-9 px-4 text-[14px] font-medium text-ink" style={{ boxShadow: "0 10px 26px rgba(83,65,205,.16)" }}>Listening… say “haan, book karo”</StatusPill>
        </div>
      )}
      <footer className="shrink-0 bg-page/95 px-4 pt-[14px] backdrop-blur" style={{ paddingBottom: "calc(12px + var(--safe-bottom))", boxShadow: "0 -8px 24px rgba(83,65,205,.05)" }}>
        <PrimaryButton square className="h-[50px] text-[14.5px] font-semibold tracking-[0.01em]" disabled={s.busy} onClick={() => void confirmBooking("chat").catch(() => setState({ toast: "Could not save the demo booking. Please try again." }))}>
          {s.busy ? "Saving demo booking…" : "Confirm Demo Booking"}
        </PrimaryButton>
        <button type="button" onClick={() => setState({ sheet: "modify" })} className="press mx-auto mt-[2px] flex min-h-11 items-center gap-1.5 px-3 text-[12px] font-medium tracking-[0.01em] text-ink-2">
          <PencilLine size={13} strokeWidth={2} aria-hidden />
          Modify Passenger or Train Details
        </button>
      </footer>
    </main>
  );
}
