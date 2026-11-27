"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, EllipsisVertical, MapPinned, TrainFront } from "lucide-react";
import { HeaderA, BackCircle, CircleButton } from "@/components/ui/Header";
import { BottomNav } from "@/components/ui/BottomNav";
import { IconCircle } from "@/components/ui/bits";
import { handleTurn } from "@/lib/engine";
import { SAMPLE_ROUTES } from "@/lib/sample-data";
import { getState, setState } from "@/lib/store";
import { tapMic } from "@/lib/voice/controller";

const TONES = ["lav", "pink", "blue", "lav"] as const;

export default function Discover() {
  const router = useRouter();
  return (
    <main className="absolute inset-0 flex flex-col overflow-hidden bg-page">
      <HeaderA title="Discover">
        <div className="flex h-[54px] items-start justify-between px-4 pt-[5px]">
          <BackCircle icon={<ChevronLeft size={24} strokeWidth={2} aria-hidden />} onClick={() => router.push("/assistant")} />
          <div className="flex flex-col items-center pt-[3px]">
            <p className="font-display text-[18.5px] font-semibold leading-6 tracking-[-0.02em] text-ink">Discover Routes</p>
            <span className="mt-[2px] inline-flex h-[19px] items-center rounded-full bg-lav-100/80 px-3 text-[12.5px] font-medium text-ink-2">Sample data</span>
          </div>
          <CircleButton label="Menu" onClick={() => setState({ sheet: "menu" })}>
            <EllipsisVertical size={21} strokeWidth={2.2} aria-hidden />
          </CircleButton>
        </div>
      </HeaderA>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-[25px] pb-5 pt-6">
        <p className="flex items-center justify-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.08em] text-ink-2">
          <MapPinned size={15} strokeWidth={2} className="text-purple" aria-hidden />
          Sample routes
        </p>
        <ul className="mt-3 space-y-3">
          {SAMPLE_ROUTES.map((r, i) => (
            <li key={r.label}>
              <button
                type="button"
                onClick={() => {
                  if (getState().busy) return;
                  router.push("/chat");
                  void handleTurn({ text: r.label, via: "chat", structured: { from: r.from, to: r.to, routeOnly: true } });
                }}
                className="press flex h-[50px] w-full items-center gap-3 rounded-full bg-white pl-4 pr-4 text-left"
                style={{ boxShadow: "0 8px 24px rgba(83,65,205,.06)" }}
              >
                <IconCircle size={28} tone={TONES[i]}><TrainFront size={15} strokeWidth={2} className={i === 0 ? "text-purple" : "text-ink-2"} aria-hidden /></IconCircle>
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">“{r.label}”</span>
                <span className="text-[13px] font-semibold text-purple">Ask</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center text-[13px] leading-5 text-ink-2">Times, fares and seats on these routes are sample data, not live railway data.</p>
      </div>
      <BottomNav active="discover" onCentre={() => void tapMic((p) => router.push(p))} />
    </main>
  );
}
