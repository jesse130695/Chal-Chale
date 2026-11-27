"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CalendarDays, Copy, TrainFront, Armchair, UserRound, Ticket, ArrowRight } from "lucide-react";
import { HeaderB } from "@/components/ui/Header";
import { DemoNotice, PrimaryButton } from "@/components/ui/bits";
import { resetConversation } from "@/lib/engine";
import { durationLabel, durationMinutes, longDate, rupees, seatLabel, time12 } from "@/lib/format";
import { setState, useApp } from "@/lib/store";

export default function BookingConfirmed() {
  const router = useRouter();
  const b = useApp((s) => s.lastConfirmed);
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => {
    if (hydrated && !b) router.replace("/bookings");
  }, [hydrated, b, router]);
  if (!b) return <main className="absolute inset-0 bg-page" aria-busy="true" />;
  const dur = durationMinutes(b.train.departure, b.train.arrival, b.train.arrivalDayOffset);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(b.reference);
      setState({ toast: `${b.reference} copied` });
    } catch {
      setState({ toast: "Copy is not available in this browser" });
    }
  };

  return (
    <main className="absolute inset-0 flex flex-col bg-page">
      <HeaderB title="Booking Confirmed" hideBack />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="mt-2 flex justify-center">
          <SuccessBadge />
        </div>
        <h2 className="font-display mt-2 text-center text-[26px] font-semibold leading-[34px] tracking-[-0.03em] text-ink">Booking Confirmed!</h2>
        <p className="mt-1 text-center text-[16px] leading-6 text-ink-2">Your demo booking is successful.</p>

        <section className="mt-4 overflow-hidden rounded-[24px] bg-white px-5 pt-4" style={{ boxShadow: "0 14px 36px rgba(83,65,205,.07)" }}>
          <button type="button" onClick={() => void copy()} className="press mx-auto flex h-10 items-center gap-2 rounded-full bg-purple px-4 text-[15px] font-bold tracking-[0.04em] text-white" aria-label={`Demo reference ${b.reference}. Tap to copy`}>
            {b.reference}
            <Copy size={16} strokeWidth={2.2} aria-hidden />
          </button>
          <ul className="mt-2 divide-y divide-lav-100 text-[14px]">
            <Li icon={<TrainFront size={17} aria-hidden />}>{b.train.name} <span className="text-ink-2">#{b.train.number}</span></Li>
            <Li icon={<ArrowRight size={17} aria-hidden />}>{b.train.from} {time12(b.train.departure)} → {b.train.to} {time12(b.train.arrival)} · {durationLabel(dur)}</Li>
            <Li icon={<CalendarDays size={17} aria-hidden />}>{longDate(b.date)}</Li>
            <Li icon={<Ticket size={17} aria-hidden />}>{b.classLabel} ({b.classCode})</Li>
            <Li icon={<Armchair size={17} aria-hidden />}>Seat {seatLabel(b.seat)}</Li>
            <Li icon={<UserRound size={17} aria-hidden />}>{b.traveller.firstName} {b.traveller.lastName}</Li>
          </ul>
          <div className="-mx-5 mt-1 flex items-center justify-between bg-lav-50 px-5 py-[12px]">
            <p className="text-[16px] font-semibold text-ink">Total Amount</p>
            <p className="font-display text-[34px] font-bold leading-10 tracking-[-0.03em] text-purple">₹{rupees(b.fare.total)}</p>
          </div>
        </section>

        <DemoNotice square compact className="mt-3">Demo booking only. No actual railway ticket has been booked or issued.</DemoNotice>
      </div>
      <footer className="shrink-0 bg-page/95 px-4 pt-3" style={{ paddingBottom: "calc(12px + var(--safe-bottom))", boxShadow: "0 -8px 24px rgba(83,65,205,.05)" }}>
        <PrimaryButton square arrow={false} className="h-[50px] text-[14.5px] font-semibold tracking-[0.01em]" onClick={() => { resetConversation(); router.push("/assistant"); }}>
          Done
        </PrimaryButton>
        <Link href={`/bookings`} className="press mx-auto mt-1 flex min-h-11 w-fit items-center px-3 text-[14px] font-medium text-purple">
          View in Bookings
        </Link>
      </footer>
    </main>
  );
}

function Li({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-[7px] text-ink">
      <span className="shrink-0 text-purple">{icon}</span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** White badge with a soft green check that draws in once, a faint ring echoing the orb, and one sparkle. */
function SuccessBadge() {
  return (
    <div className="relative size-[120px]">
      <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(closest-side, rgba(239,216,239,.0) 70%, rgba(239,216,239,.75) 86%, rgba(246,239,252,0) 100%)" }} aria-hidden />
      <span className="absolute inset-[12px] flex items-center justify-center rounded-full bg-white" style={{ boxShadow: "0 14px 34px rgba(83,65,205,.14)" }}>
        <svg width="54" height="54" viewBox="0 0 54 54" aria-label="Success">
          <circle cx="27" cy="27" r="25" fill="#E7F6EE" />
          <path d="M16 27.5 23.5 35 38 20" fill="none" stroke="#1E9E62" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="48" style={{ animation: "check-draw 600ms 150ms ease-out both" }} />
        </svg>
      </span>
      <svg className="absolute right-3 top-2" width="22" height="22" viewBox="0 0 22 22" aria-hidden style={{ animation: "sparkle-once 900ms 500ms ease-out both" }}>
        <path d="M11 1 13 9 21 11 13 13 11 21 9 13 1 11 9 9Z" fill="#C9C7FE" />
      </svg>
    </div>
  );
}
