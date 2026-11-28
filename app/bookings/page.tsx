"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, CalendarDays, Armchair, ChevronLeft, EllipsisVertical, Ticket } from "lucide-react";
import { HeaderA, BackCircle, CircleButton } from "@/components/ui/Header";
import { BottomNav } from "@/components/ui/BottomNav";
import { PrimaryButton } from "@/components/ui/bits";
import { refreshBookings } from "@/lib/engine";
import { rupees, seatLabel, shortDate, time12 } from "@/lib/format";
import { setState, useApp } from "@/lib/store";
import { tapMic } from "@/lib/voice/controller";

export default function Bookings() {
  const router = useRouter();
  const bookings = useApp((s) => s.bookings);
  const hydrated = useApp((s) => s.hydrated);
  const saveError = useApp((s) => s.saveError);
  useEffect(() => {
    if (hydrated) void refreshBookings();
  }, [hydrated]);

  return (
    <main className="absolute inset-0 flex flex-col overflow-hidden bg-page">
      <HeaderA title="Bookings">
        <div className="flex h-[54px] items-start justify-between px-4 pt-[5px]">
          <BackCircle icon={<ChevronLeft size={24} strokeWidth={2} aria-hidden />} onClick={() => router.push("/assistant")} />
          <div className="flex flex-col items-center pt-[3px]">
            <p className="font-display text-[18.5px] font-semibold leading-6 tracking-[-0.02em] text-ink">My Bookings</p>
            <span className="mt-[2px] inline-flex h-[19px] items-center rounded-full bg-lav-100/80 px-3 text-[12.5px] font-medium text-ink-2">Demo bookings only</span>
          </div>
          <CircleButton label="Menu" onClick={() => setState({ sheet: "menu" })}>
            <EllipsisVertical size={21} strokeWidth={2.2} aria-hidden />
          </CircleButton>
        </div>
      </HeaderA>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-3">
        {!hydrated ? null : bookings.length === 0 ? (
          <div className="flex flex-col items-center pt-10 text-center">
            <EmptyTickets />
            <h2 className="font-display mt-5 text-[22px] font-semibold tracking-[-0.02em] text-ink">No demo bookings yet</h2>
            <p className="mt-1.5 max-w-[280px] text-[15px] leading-[22px] text-ink-2">
              {saveError ? "Bookings could not be loaded right now. Please try again in a moment." : "Your confirmed demo bookings will appear here. No real tickets are booked."}
            </p>
            <PrimaryButton className="mt-7 h-[56px] max-w-[300px] text-[16.5px] font-semibold" onClick={() => router.push("/assistant")}>
              Plan a trip
            </PrimaryButton>
          </div>
        ) : (
          <ul className="space-y-3">
            {bookings.map((b) => (
              <li key={b.reference}>
                <Link href={`/bookings/${b.reference}`} className="press block rounded-[24px] bg-white px-4 pb-4 pt-4" style={{ boxShadow: "0 12px 32px rgba(83,65,205,.07)" }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-[17px] font-semibold leading-[22px] tracking-[-0.02em] text-ink">{b.train.name}</p>
                      <p className="text-[13px] text-ink-2">#{b.train.number}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-pink-100 px-2.5 py-[3px] text-[12px] font-semibold text-ink">Demo booking</span>
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-[15px] font-semibold text-ink">
                    {b.train.from} {time12(b.train.departure)} <ArrowRight size={15} className="text-purple" aria-hidden /> {b.train.to} {time12(b.train.arrival)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} className="text-purple" aria-hidden />{shortDate(b.date)}</span>
                    <span className="inline-flex items-center gap-1.5"><Armchair size={14} className="text-purple" aria-hidden />{seatLabel(b.seat)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-lav-100 px-3 py-1 text-[13px] font-bold tracking-[0.03em] text-purple"><Ticket size={14} aria-hidden />{b.reference}</span>
                    <span className="font-display text-[20px] font-bold text-purple">₹{rupees(b.fare.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <BottomNav active="bookings" onCentre={() => void tapMic((p) => router.push(p))} />
    </main>
  );
}

function EmptyTickets() {
  return (
    <svg width="132" height="104" viewBox="0 0 132 104" aria-hidden>
      <rect x="18" y="22" width="96" height="62" rx="14" fill="#ECECFE" transform="rotate(-8 66 53)" />
      <g>
        <path d="M24 30a10 10 0 0 1 10-10h64a10 10 0 0 1 10 10v10a8 8 0 0 0 0 16v10a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10V56a8 8 0 0 0 0-16Z" fill="#fff" stroke="#E4DFFF" strokeWidth="2" />
        <path d="M80 26v52" stroke="#E4DFFF" strokeWidth="2" strokeDasharray="4 4" />
        <rect x="36" y="38" width="32" height="6" rx="3" fill="#C9C7FE" />
        <rect x="36" y="52" width="22" height="6" rx="3" fill="#E4DFFF" />
        <circle cx="94" cy="48" r="7" fill="#5341CD" opacity=".85" />
      </g>
    </svg>
  );
}
