"use client";

import Image from "next/image";
import { Armchair, CalendarDays, ChevronRight, CircleCheck, DoorOpen, Grid2x2, Headset, Info, ReceiptText, SlidersHorizontal, Sunrise, TrainFront, ArrowUp, Utensils } from "lucide-react";
import { durationLabel, longDate, rupeesPaise, rupees, seatLabel, time12 } from "@/lib/format";
import { station } from "@/lib/sample-data";
import type { Fare, SeatOption, Traveller, Train } from "@/lib/types";
import { DemoNotice } from "@/components/ui/bits";
import { cityShort } from "@/lib/trains";

export interface SummaryModel {
  train: Pick<Train, "number" | "name" | "from" | "to" | "departure" | "arrival" | "arrivalDayOffset" | "platform" | "speedLabel" | "cateringMeals" | "source">;
  date: string;
  classCode: string;
  classLong: string;
  seat: SeatOption;
  traveller: Traveller;
  fare: Fare;
  durationMin: number;
}

/** Destination banner: photo of the ghats at sunrise with a dark gradient, title and duration pill. */
export function DestinationBanner({ to, durationMin }: { to: string; durationMin: number }) {
  const isVaranasi = to === "BSB";
  return (
    <div className="relative h-[110px] overflow-hidden rounded-[28px]" style={{ background: isVaranasi ? undefined : "linear-gradient(135deg,#C9C2F5,#F3C6D7 60%,#F8DCC4)" }}>
      {isVaranasi && <Image src="/images/varanasi-ghats.jpg" alt="Ghats of Varanasi at sunrise" fill sizes="358px" className="object-cover" priority />}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(20,14,30,0) 35%, rgba(20,14,30,.55) 100%)" }} />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 pb-[9px] pl-[13px] pr-[10px]">
        <p className="flex min-w-0 items-center gap-2 text-[12.6px] font-semibold text-white">
          <Sunrise size={17} strokeWidth={2} aria-hidden className="shrink-0" />
          <span className="truncate">{isVaranasi ? "Destination: Holy City of Varanasi" : `Destination: ${cityShort(to)}`}</span>
        </p>
        <span className="shrink-0 rounded-full px-[10px] py-[2px] text-[11.2px] font-semibold text-white" style={{ background: "rgba(255,255,255,.25)", backdropFilter: "blur(6px)" }}>
          {Math.round(durationMin / 60)}h Direct
        </span>
      </div>
    </div>
  );
}

/** The main booking card (Screen 5 and the Bookings detail). Square inner boxes, as in the reference. */
export function SummaryCard({ m, onSeat, onCatering }: { m: SummaryModel; onSeat?: () => void; onCatering?: () => void }) {
  const t = m.train;
  const from = station(t.from);
  const to = station(t.to);
  const fromLabel = from.code === "NDLS" ? "New Delhi" : from.name;
  const railCore = t.source === "Rail Core";
  return (
    <section className="rounded-[28px] bg-white px-5 pb-5 pt-[20px]" style={{ boxShadow: "0 14px 36px rgba(83,65,205,.07)" }}>
      <div className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-lav-200 text-purple"><TrainFront size={17} strokeWidth={2} aria-hidden /></span>
        <h2 className="font-display min-w-0 flex-1 text-[17.3px] font-medium leading-[22px] tracking-[-0.025em] text-ink">{t.name}</h2>
        <span className="shrink-0 rounded-full bg-lav-100 px-2.5 py-[2px] text-[11.3px] font-bold text-purple">#{t.number}</span>
      </div>
      <div className="mt-[7px] flex items-center justify-between gap-2">
        <span className="inline-flex h-[20px] items-center gap-1 rounded-full bg-pink-100 px-2.5 text-[11.3px] font-semibold text-ink">
          <CircleCheck size={12} strokeWidth={2} aria-hidden />
          {railCore ? "Rail Core • Demo" : "Sample Data • Demo"}
        </span>
        {t.speedLabel && <span className="text-[11.3px] text-ink-2">Speed: {t.speedLabel}</span>}
      </div>

      <div className="mt-[17px] bg-lav-50 px-[14px] pb-[14px] pt-[12px]">
        <div className="flex items-start justify-between">
          <div className="pt-[15px]">
            <p className="font-display text-[18.5px] font-semibold leading-6 tracking-[-0.02em] text-ink">{time12(t.departure)}</p>
            <p className="text-[11.7px] leading-[17px] text-ink-2">{fromLabel} ({from.code})</p>
          </div>
          <div className="flex flex-col items-center">
            <p className="text-[11px] font-medium leading-4 text-purple">{durationLabel(m.durationMin)}</p>
            <div className="mt-[3px] flex items-center gap-[3px]" aria-hidden>
              <span className="size-[9px] rounded-full bg-purple" />
              <span className="size-[3px] rounded-full bg-purple/60" />
              <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1.5 10.5 6 2 10.5Z" fill="none" stroke="#5341CD" strokeWidth="1.4" strokeLinejoin="round" /></svg>
              <span className="size-[3px] rounded-full bg-[#4A4E5A]/60" />
              <span className="size-[9px] rounded-full bg-[#4A4E5A]" />
            </div>
            <p className="mt-[3px] text-[11.7px] leading-[17px] text-ink-2">{railCore ? "Direct" : "Non-stop"}</p>
          </div>
          <div className="pt-[15px] text-right">
            <p className="font-display text-[18.5px] font-semibold leading-6 tracking-[-0.02em] text-ink">{time12(t.arrival)}</p>
            <p className="text-[11.7px] leading-[17px] text-ink-2">{to.name} ({to.code})</p>
          </div>
        </div>
        <p className="mt-[20px] flex items-center justify-center gap-2 text-[14px] text-ink">
          <CalendarDays size={15} strokeWidth={1.9} className="text-purple" aria-hidden />
          {longDate(m.date)}
          {t.arrivalDayOffset > 0 && <span className="text-[12px] text-ink-2">(arrives next day)</span>}
        </p>
      </div>

      <div className="mt-[16px] grid grid-cols-2 gap-[10px]">
        <Cell label="Boarding Station" icon={<DoorOpen size={14} strokeWidth={1.8} aria-hidden />} value={t.platform ? `Platform ${t.platform} (${from.code})` : `${from.name} (${from.code})`} />
        <Cell label="Travel Class" icon={<Armchair size={14} strokeWidth={1.8} aria-hidden />} value={`${m.classLong} (${m.classCode})`} />
        <Cell label="Quota Applied" icon={<SlidersHorizontal size={14} strokeWidth={1.8} aria-hidden />} value="General Quota (GN)" />
        <Cell label="Allocated Seat" icon={<Grid2x2 size={14} strokeWidth={1.8} aria-hidden />} value={seatLabel(m.seat)} accent onClick={onSeat} />
      </div>

      <div className="mt-[18px] bg-lav-50 px-[14px] pb-[14px] pt-[14px]">
        <div className="flex items-start gap-2">
          <span className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-white text-[13px] font-semibold text-purple">{m.traveller.firstName[0]}{m.traveller.lastName[0] ?? ""}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold leading-5 text-ink">{m.traveller.firstName} {m.traveller.lastName}</p>
            <p className="text-[11.5px] leading-[16px] text-ink-2">{m.traveller.age} yrs • {m.traveller.gender} • {m.traveller.nationality}</p>
          </div>
          <span className="mt-[2px] shrink-0 rounded-full bg-white px-2.5 py-[1px] text-[11.2px] font-medium text-purple">Primary Traveler</span>
        </div>
        <div className="mt-[11px] flex flex-col items-start gap-[8px]">
          <span className="inline-flex h-[23px] items-center gap-1.5 rounded-full bg-white px-3 text-[11.5px] text-ink"><Utensils size={12} strokeWidth={1.9} aria-hidden />{m.traveller.meal === "No meal" ? "No Meal" : `${m.traveller.meal} Meal Included`}</span>
          <span className="inline-flex h-[23px] items-center gap-1.5 rounded-full bg-white px-3 text-[11.5px] text-ink"><ArrowUp size={12} strokeWidth={2} className="text-purple" aria-hidden />Auto-Upgradation: {m.traveller.autoUpgrade ? "Yes" : "No"}</span>
        </div>
      </div>

      <h3 className="mt-[16px] flex items-center gap-2 text-[14px] font-semibold text-ink">
        <ReceiptText size={17} strokeWidth={1.8} className="text-purple" aria-hidden />
        Fare Summary
      </h3>
      <dl className="mt-[8px] space-y-[6px] text-[13.4px] leading-[20px]">
        {railCore ? (
          <Row label="Fare (from Rail Core)" value={rupeesPaise(m.fare.base)} />
        ) : (
          <>
            <Row label="Base Passenger Fare" value={rupeesPaise(m.fare.base)} />
            {m.fare.catering > 0 && (
              <Row
                label={`Catering Charges (${t.cateringMeals ?? "Meals"})`}
                value={
                  <span className="inline-flex items-center gap-1">
                    <button type="button" onClick={onCatering} aria-label="About catering charges" className="press -m-3 p-3 text-ink-2"><Info size={14} aria-hidden /></button>
                    {rupeesPaise(m.fare.catering)}
                  </span>
                }
              />
            )}
            <Row label="Superfast & Reservation Surcharge" value={rupeesPaise(m.fare.surcharge)} />
          </>
        )}
        <Row label="IRCTC Convenience Fee (Simulated Waiver)" value={<span className="text-purple">FREE</span>} />
        {m.fare.passengers > 1 && <Row label={`Passengers`} value={`× ${m.fare.passengers}`} />}
      </dl>

      <div className="-mx-5 mt-[14px] flex items-center justify-between bg-lav-50 px-5 pb-[12px] pt-[12px]">
        <div className="pt-[12px]">
          <p className="text-[14px] font-semibold leading-5 text-ink">Total Amount</p>
          <p className="text-[11px] leading-4 tracking-[0.01em] text-ink-2">Inclusive of all demo taxes</p>
        </div>
        <p className="font-display text-[37px] font-bold leading-10 tracking-[-0.03em] text-purple">₹{rupees(m.fare.total)}</p>
      </div>

      <DemoNotice heading="Prototype demonstration mode" square compact className="mt-[18px] -mb-[2px]">
        This is a simulated booking interface for demonstration purposes. No real payment, bank debit, or IRCTC ticket booking is processed.
      </DemoNotice>
    </section>
  );
}

function Cell({ label, value, icon, accent = false, onClick }: { label: string; value: string; icon: React.ReactNode; accent?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <p className="text-[11px] leading-4 tracking-[0.01em] text-ink-2">{label}</p>
      <p className={`mt-[3px] flex items-start gap-1.5 text-[13.8px] font-semibold leading-[20px] ${accent ? "text-purple" : "text-ink"}`}>
        <span className={`mt-[2px] shrink-0 ${accent ? "text-purple" : "text-purple"}`}>{icon}</span>
        <span>{value}</span>
      </p>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="press min-h-[78px] bg-lav-50 px-[12px] pb-2.5 pt-[12px] text-left" aria-label={`${label}: ${value}. Tap to change seat`}>
      {inner}
    </button>
  ) : (
    <div className="min-h-[78px] bg-lav-50 px-[12px] pb-2.5 pt-[12px]">{inner}</div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-ink-2">{label}</dt>
      <dd className="shrink-0 text-right text-ink">{value}</dd>
    </div>
  );
}

export function CompanionRow({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-14 w-full items-center gap-3 bg-white px-[14px] py-2 text-left" style={{ boxShadow: "0 8px 24px rgba(83,65,205,.05)" }}>
      <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-blue-100 text-ink"><Headset size={15} strokeWidth={1.9} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11.6px] font-semibold leading-[16px] text-ink">24x7 AI Travel Companion</span>
        <span className="block text-[11.6px] leading-[16px] tracking-[0.01em] text-ink-2">Ask about your trip by voice (demo)</span>
      </span>
      <ChevronRight size={18} strokeWidth={2.2} className="text-ink" aria-hidden />
    </button>
  );
}
