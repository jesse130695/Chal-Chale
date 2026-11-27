import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin, supabaseForSession, validSessionId } from "@/lib/server/supabase";
import { rowToBooking } from "@/lib/server/bookings";

export const dynamic = "force-dynamic";

/** Load the shared conversation, trip details and this session's demo bookings (reads go through row-level security). */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!validSessionId(id) || req.headers.get("x-session-id") !== id) return NextResponse.json({ error: "bad session" }, { status: 400 });
  try {
    const db = supabaseForSession(id);
    const [{ data: s, error: e1 }, { data: b, error: e2 }] = await Promise.all([
      db.from("sessions").select("messages,trip,mode,state,updated_at").eq("id", id).maybeSingle(),
      db.from("demo_bookings").select("*").eq("session_id", id).order("created_at", { ascending: false }).limit(50),
    ]);
    if (e1 || e2) throw new Error("read failed");
    const session = s ? { ...(s.state as object), messages: s.messages, trip: s.trip, mode: s.mode } : null;
    return NextResponse.json({ session, bookings: (b ?? []).map(rowToBooking) });
  } catch {
    return NextResponse.json({ error: "Session store unavailable" }, { status: 503 });
  }
}

/** Save the shared state so voice and chat stay in sync and the conversation survives a refresh. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = body?.id;
  if (!validSessionId(id) || req.headers.get("x-session-id") !== id) return NextResponse.json({ error: "bad session" }, { status: 400 });
  const raw = JSON.stringify(body);
  if (raw.length > 400_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  const { messages, trip, mode, ...rest } = body as { messages?: unknown[]; trip?: object; mode?: string } & Record<string, unknown>;
  delete rest.id;
  try {
    const { error } = await supabaseAdmin()
      .from("sessions")
      .upsert({ id, messages: Array.isArray(messages) ? messages.slice(-80) : [], trip: trip ?? {}, mode: mode === "chat" ? "chat" : "voice", state: rest, updated_at: new Date().toISOString() });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Session store unavailable" }, { status: 503 });
  }
}
