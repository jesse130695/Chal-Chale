"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { HeaderB } from "@/components/ui/Header";
import { DestinationBanner, SummaryCard } from "@/components/booking/SummaryCard";
import { refreshBookings } from "@/lib/engine";
import { durationMinutes } from "@/lib/format";
import { useApp } from "@/lib/store";

/** A saved demo booking, shown with the Screen 5 summary layout (read only). */
export default function BookingDetail() {
  const { ref } = useParams<{ ref: string }>();
  const router = useRouter();
  const bookings = useApp((s) => s.bookings);
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => {
    if (hydrated) void refreshBookings();
  }, [hydrated]);
  const b = bookings.find((x) => x.reference === ref);

  return (
    <main className="absolute inset-0 flex flex-col bg-page">
      <HeaderB title={b?.reference ?? "Demo booking"} onBack={() => router.push("/bookings")} />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-8">
        {!b ? (
          <p className="mt-10 text-center text-[15px] text-ink-2">{hydrated ? "This demo booking is not in this session." : ""}</p>
        ) : (
          <>
            <p className="mt-[6px] flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-purple">
              <span className="size-2 rounded-full bg-purple" aria-hidden />
              Demo booking • {b.reference}
            </p>
            <div className="mt-[9px]">
              <DestinationBanner to={b.train.to} durationMin={durationMinutes(b.train.departure, b.train.arrival, b.train.arrivalDayOffset)} />
            </div>
            <div className="mt-4">
              <SummaryCard
                m={{
                  train: { ...b.train, source: b.source as "Sample data" | "Rail Core", speedLabel: undefined, cateringMeals: b.fare.catering > 0 ? "Meals" : undefined },
                  date: b.date,
                  classCode: b.classCode,
                  classLong: b.classLabel,
                  seat: b.seat,
                  traveller: b.traveller,
                  fare: b.fare,
                  durationMin: durationMinutes(b.train.departure, b.train.arrival, b.train.arrivalDayOffset),
                }}
              />
            </div>
            <p className="mt-4 text-center text-[13px] text-ink-2">Demo booking only. No actual railway ticket has been booked or issued.</p>
            <Link href="/bookings" className="press mx-auto mt-2 flex min-h-11 w-fit items-center px-3 text-[14px] font-medium text-purple">Back to Bookings</Link>
          </>
        )}
      </div>
    </main>
  );
}
