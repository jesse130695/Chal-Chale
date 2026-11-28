import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin, validSessionId } from "@/lib/server/supabase";
import { sampleTrains, trainsFor } from "@/lib/server/train-source";
import { rowToBooking, type BookingRow } from "@/lib/server/bookings";
import { classOf, fareFor, runsOnDate } from "@/lib/trains";
import { todayIST } from "@/lib/format";
import type { ClassCode, Train, Traveller } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Writes the demo booking and returns it with the next CC-DEMO reference. No external booking call, no payment.
 * The fare is recomputed here with the same fare calculation, so the saved record matches every screen.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as {
    sessionId?: string; trainNumber?: string; source?: string; train?: Train; date?: string; classCode?: ClassCode; seatId?: string;
    passengers?: number; traveller?: Traveller; expectedTotal?: number;
  } | null;
  if (!b || !validSessionId(b.sessionId) || req.headers.get("x-session-id") !== b.sessionId) return NextResponse.json({ error: "bad session" }, { status: 400 });
  if (!b.date || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date < todayIST()) return NextResponse.json({ error: "date must be today or later" }, { status: 400 });

  try {
    let train: Train | undefined;
    if (b.source === "Rail Core" && b.train) {
      // re-check with Rail Core: the fare and class come from the provider, not from the browser
      const fresh = await trainsFor({ from: b.train.from, to: b.train.to, date: b.date, passengers: 1, quota: "GN" });
      train = fresh.trains.find((t) => t.number === b.trainNumber && t.source === "Rail Core");
      if (!train) return NextResponse.json({ error: "train no longer listed by Rail Core" }, { status: 409 });
    } else {
      train = (await sampleTrains()).find((t) => t.number === b.trainNumber);
    }
    if (!train || !b.classCode || !train.classes.some((c) => c.code === b.classCode)) return NextResponse.json({ error: "unknown train or class" }, { status: 400 });
    if (train.source === "Sample data" && !runsOnDate(train, b.date)) return NextResponse.json({ error: "train does not run that day" }, { status: 400 });
    const cls = classOf(train, b.classCode);
    const seat = cls.seats.find((s) => s.id === b.seatId) ?? cls.seats[0];
    const passengers = Math.max(1, Math.min(6, Number(b.passengers) || 1));
    const fare = fareFor(train, b.classCode, passengers);
    if (typeof b.expectedTotal === "number" && b.expectedTotal !== fare.total) return NextResponse.json({ error: "fare mismatch" }, { status: 409 });
    const t = b.traveller;
    const traveller: Traveller = {
      firstName: String(t?.firstName ?? "Rajesh").slice(0, 30),
      lastName: String(t?.lastName ?? "Sharma").slice(0, 30),
      age: Math.max(1, Math.min(120, Number(t?.age) || 34)),
      gender: t?.gender === "Female" || t?.gender === "Other" ? t.gender : "Male",
      nationality: "Indian",
      meal: t?.meal === "Non-veg" || t?.meal === "No meal" ? t.meal : "Veg",
      autoUpgrade: t?.autoUpgrade !== false,
    };

    const db = supabaseAdmin();
    // make sure the session row exists (bookings reference it)
    await db.from("sessions").upsert({ id: b.sessionId }, { onConflict: "id", ignoreDuplicates: true });
    const { data, error } = await db
      .from("demo_bookings")
      .insert({
        session_id: b.sessionId,
        train: { number: train.number, name: train.name, spokenName: train.spokenName, from: train.from, to: train.to, departure: train.departure, arrival: train.arrival, arrivalDayOffset: train.arrivalDayOffset, platform: train.platform },
        route: `${train.from}-${train.to}`,
        journey_date: b.date,
        class_code: b.classCode,
        seat: seat.id,
        quota: "GN",
        passengers: { traveller, seat, classLabel: cls.longLabel },
        fare,
        total: fare.total,
        source: train.source,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "insert failed");
    return NextResponse.json({ booking: rowToBooking(data as BookingRow) });
  } catch {
    return NextResponse.json({ error: "Booking store unavailable" }, { status: 503 });
  }
}
