import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { synthesize, TTS_MODEL, TTS_STYLE, TTS_VOICE } from "@/lib/server/gemini";
import { supabaseAdmin } from "@/lib/server/supabase";
import { PHRASES, type PhraseId } from "@/lib/voice/phrases";

export const dynamic = "force-dynamic";

// Free tier: after a 429 (daily limit), stop asking Gemini for a while so the browser voice takes over at once.
let quotaPausedUntil = 0;

const LANGS = ["hinglish", "hindi", "english"];

/**
 * Text, language and an optional phrase id → audio/wav from Gemini text-to-speech (one fixed voice and style).
 * Rejects text over 300 characters. Fixed phrase lines (1, 3, 9, 10, 13–18) are cached in Supabase Storage on first use.
 * Stores no transcript text: cache keys are hashes.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { text?: string; language?: string; phraseId?: string; cacheOnly?: boolean } | null;
  const text = String(body?.text ?? "").trim();
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });
  if (text.length > 300) return NextResponse.json({ error: "text over 300 characters" }, { status: 413 });
  if (body?.language && !LANGS.includes(body.language)) return NextResponse.json({ error: "bad language" }, { status: 400 });
  // payment identifiers are never spoken
  if (/\b\d{6,}\b|@[a-z]{2,}\b|\b(cvv|otp)\s*\d/i.test(text)) return NextResponse.json({ error: "refused" }, { status: 422 });

  const phrase = body?.phraseId && body.phraseId in PHRASES ? PHRASES[body.phraseId as PhraseId] : null;
  const cacheable = Boolean(phrase?.fixed);
  // Gemini speech is only for the fixed phrase lines; trip-specific lines use the browser voice (free-tier quota)
  if (!cacheable) return NextResponse.json({ error: "browser voice" }, { status: 404 });
  const keyHash = createHash("sha256").update([TTS_MODEL(), TTS_VOICE(), TTS_STYLE, text].join("\u0000")).digest("hex");
  const path = `${keyHash}.wav`;

  if (cacheable) {
    try {
      const { data } = await supabaseAdmin().storage.from("tts-cache").download(path);
      if (data) {
        return new NextResponse(await data.arrayBuffer(), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=86400", "x-tts-cache": "hit" } });
      }
    } catch {
      /* cache miss or storage unavailable: generate */
    }
  }

  if (body?.cacheOnly) return new NextResponse(null, { status: 204, headers: { "x-tts-cache": "miss" } });
  if (Date.now() < quotaPausedUntil) return NextResponse.json({ error: "Speech service unavailable" }, { status: 503 });
  let wav: ArrayBuffer;
  try {
    wav = await synthesize(text);
  } catch (e) {
    if (String((e as Error).message).includes("429")) quotaPausedUntil = Date.now() + 60 * 60 * 1000;
    return NextResponse.json({ error: "Speech service unavailable" }, { status: 503 });
  }
  if (cacheable) {
    try {
      await supabaseAdmin().storage.from("tts-cache").upload(path, new Blob([wav], { type: "audio/wav" }), { contentType: "audio/wav", upsert: true });
    } catch {
      /* caching is best effort */
    }
  }
  return new NextResponse(wav, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store", "x-tts-cache": "miss" } });
}
