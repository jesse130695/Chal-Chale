import { NextResponse, type NextRequest } from "next/server";
import { supabaseForSession, validSessionId } from "@/lib/server/supabase";
import { rowToBooking, type BookingRow } from "@/lib/server/bookings";

export const dynamic = "force-dynamic";

/** Demo bookings for the Bookings tab. Read with the publishable key, so row-level security limits it to this session. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("session");
  if (!validSessionId(id) || req.headers.get("x-session-id") !== id) return NextResponse.json({ error: "bad session" }, { status: 400 });
  try {
    const { data, error } = await supabaseForSession(id).from("demo_bookings").select("*").eq("session_id", id).order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return NextResponse.json({ bookings: (data as BookingRow[]).map(rowToBooking) });
  } catch {
    return NextResponse.json({ error: "Booking store unavailable" }, { status: 503 });
  }
}
