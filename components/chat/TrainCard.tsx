"use client";

import { ArrowRight, BedDouble, Check, ChevronRight, Clock, Info, Moon, Star, Zap } from "lucide-react";
import { durationShort, rupees } from "@/lib/format";
import { station } from "@/lib/sample-data";
import { classOf, type TrainResult } from "@/lib/trains";
import { cx } from "@/components/ui/bits";

function StatusChip({ r }: { r: TrainResult }) {
  const st = classOf(r.train, r.classCode).status;
  const sample = r.train.source === "Sample data";
  if (st.kind === "AVL") {
    return (
      <span className="inline-flex h-[23px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-lav-100 px-2.5 text-[12px] font-semibold text-[#1F7A4C]">
        <span className="size-[7px] rounded-full bg-success" aria-hidden />
        Confirmed • AVL {st.count}
      </span>
    );
  }
  return (
    <span className={cx("inline-flex h-[23px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium text-ink-2", st.kind === "RAC" ? "bg-pink-50" : "bg-lav-100")}>
      <span className="size-[7px] rounded-full bg-warning" aria-hidden />
      {st.kind} {st.count} • {sample ? "Sample" : "Rail Core"}
    </span>
  );
}

/** Train card (Screen 4): name, number, runs, badge, timeline, class and fare, seat status, reason, select. */
export function TrainCard({ r, selected, primary, onSelect }: { r: TrainResult; selected: boolean; primary: boolean; onSelect: () => void }) {
  const t = r.train;
  const cls = classOf(t, r.classCode);
  const nameParts = t.shortName.split(" ");
  const lastWord = nameParts.length > 1 ? nameParts.pop() : "";
  const night = r.badge.kind === "overnight";
  return (
    <article
      className={cx("relative rounded-[22px] bg-white px-4 pb-[16px] pt-[17px]", selected && "ring-2 ring-purple")}
      style={{ boxShadow: "0 12px 32px rgba(83,65,205,.07)" }}
      aria-label={`${t.name} ${t.number}`}
    >
      {selected && (
        <span className="absolute -right-1.5 -top-1.5 flex size-7 items-center justify-center rounded-full bg-purple text-white shadow" aria-label="Selected">
          <Check size={16} strokeWidth={3} aria-hidden />
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-[16.7px] font-semibold uppercase leading-[24px] tracking-[-0.015em] text-ink">
            {nameParts.join(" ")}
            {lastWord && <><br />{lastWord}</>}
          </h3>
          <p className="mt-[5px] text-[12px] leading-4 tracking-[0.03em] text-ink-2">({t.number})</p>
          <p className="mt-[4px] text-[12.4px] leading-4 text-ink">
            Runs: {t.runsLabel}
          </p>
        </div>
        <span className={cx("inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-lav-100 px-2.5 text-[11.5px] font-medium", r.badge.kind === "fastest" ? "text-purple" : "text-ink-2")}>
          {r.badge.kind === "fastest" ? <Zap size={12} strokeWidth={2.2} aria-hidden /> : night ? <Moon size={12} strokeWidth={2} aria-hidden /> : <Clock size={12} strokeWidth={2} aria-hidden />}
          {r.badge.label}
        </span>
      </div>

      <div className="mt-[17px] rounded-2xl bg-lav-50 px-[8px] pb-[7px] pt-[8px]">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="font-display text-[23px] font-semibold leading-[26px] tracking-[-0.02em] text-ink">{t.departure}</p>
            <p className="mt-[1px] text-[11.5px] font-semibold leading-[15px] text-ink">{t.from}</p>
            <p className="text-[12px] leading-[15px] text-muted">{station(t.from).name}</p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center px-1 pt-[1px]">
            <p className="whitespace-nowrap text-[11.5px] leading-[15px] text-ink-2">{night ? "Overnight Sleep" : `${durationShort(r.durationMin)} ${t.source === "Rail Core" ? "direct" : "nonstop"}`}</p>
            <div className="mt-[4px] flex w-full max-w-[112px] items-center" aria-hidden>
              <span className={cx("size-[8px] shrink-0 rounded-full", night ? "bg-[#6B6E7A]" : "bg-purple")} />
              <span className="mx-[5px] h-[1.5px] flex-1" style={{ background: night ? "#D4D4DD" : "#C9C7FE" }} />
              <ArrowRight size={14} strokeWidth={2} className={night ? "text-[#6B6E7A]" : "text-purple"} />
              <span className="mx-[5px] h-[1.5px] flex-1" style={{ background: night ? "#D4D4DD" : "#C9C7FE" }} />
              <span className={cx("size-[8px] shrink-0 rounded-full", night ? "bg-[#6B6E7A]" : "bg-purple")} />
            </div>
            {t.platform && <p className="mt-[3px] text-[11.5px] leading-[15px] text-[#5C4C66]">Plat {t.platform}</p>}
          </div>
          <div className="min-w-0 text-right">
            <p className="font-display text-[23px] font-semibold leading-[26px] tracking-[-0.02em] text-ink">{t.arrival}</p>
            <p className="mt-[1px] text-[11.5px] font-semibold leading-[15px] text-ink">{t.to}</p>
            <p className="whitespace-nowrap text-[12px] leading-[15px] text-muted">{t.arrivalDayOffset ? "Next day arrival" : station(t.to).name}</p>
          </div>
        </div>
      </div>

      <div className="mt-[15px] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[16px] font-semibold leading-[20px] text-ink">{cls.label}</p>
          <p className="text-[12px] leading-4 text-ink-2">₹{rupees(r.fare.perPassenger)} per passenger</p>
        </div>
        <StatusChip r={r} />
      </div>

      {r.reason.kind === "recommended" ? (
        <p className="mt-[12px] flex items-center gap-2.5 rounded-[14px] bg-pink-25 px-[14px] py-[7px] text-[11.5px] leading-[15px] tracking-[0.01em] text-ink">
          <Star size={17} className="shrink-0 fill-[#F7C948] text-[#F2B92C]" aria-hidden />
          <span>{r.reason.text}</span>
        </p>
      ) : (
        <p className="mt-[12px] flex items-center gap-2.5 rounded-2xl bg-lav-50 px-[14px] py-[7px] text-[11.5px] leading-[15px] tracking-[0.01em] text-ink-2">
          {r.reason.kind === "overnight" ? <BedDouble size={17} strokeWidth={1.8} className="shrink-0 text-ink-2" aria-hidden /> : <Info size={15} className="shrink-0" aria-hidden />}
          <span>{r.reason.text}</span>
        </p>
      )}

      {primary ? (
        <button type="button" onClick={onSelect} className="press mt-[17px] flex h-[44px] w-full items-center justify-center gap-2.5 rounded-full text-[14.5px] font-semibold text-white" style={{ background: "linear-gradient(90deg, #5644D0 0%, #6C5CE7 100%)", boxShadow: "0 10px 22px rgba(86,68,208,.28)" }}>
          Select Train &amp; Pick Seats
          <ArrowRight size={19} strokeWidth={2.2} aria-hidden />
        </button>
      ) : (
        <button type="button" onClick={onSelect} className="press mt-[17px] flex h-[44px] w-full items-center justify-center gap-2.5 rounded-full bg-lav-50 text-[14.5px] font-semibold text-purple">
          Select {t.selectName ?? t.name}
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
        </button>
      )}
    </article>
  );
}
