import { NextResponse, type NextRequest } from "next/server";
import { transcribeWithGemini } from "@/lib/server/gemini";

export const dynamic = "force-dynamic";

/** iPhone listening: 16 kHz WAV of what the traveller said → the words (Hindi in Devanagari, English in Latin).
 *  The audio is not stored. */
export async function POST(req: NextRequest) {
  const lang = req.nextUrl.searchParams.get("lang") === "en-IN" ? "en-IN" : "hi-IN";
  const buf = await req.arrayBuffer().catch(() => null);
  if (!buf || buf.byteLength < 1000) return NextResponse.json({ text: "" });
  if (buf.byteLength > 1_500_000) return NextResponse.json({ error: "too long" }, { status: 413 });
  try {
    const text = await transcribeWithGemini(Buffer.from(buf).toString("base64"), lang);
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
