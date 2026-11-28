import "server-only";
import { STATIONS } from "../sample-data";

// Gemini API, server only. Model names checked on ai.google.dev on 27 Nov 2026:
//   text:  gemini-3.5-flash-lite (latest stable Flash-Lite), generateContent with JSON output
//   TTS:   gemini-3.8-flash-tts via the Interactions API, prebuilt voice, style in annotations[].speech_metadata

const API = "https://generativelanguage.googleapis.com/v1beta";
export const TEXT_MODEL = () => process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
export const TTS_MODEL = () => process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
export const TTS_VOICE = () => process.env.GEMINI_TTS_VOICE || "Sulafat";
export const TTS_STYLE =
  "Soft, polite and warm female personal assistant. Calm, unhurried pace, gentle and respectful, clear diction, a light smile in the voice. Natural Indian English and Hindi pronunciation.";

function key(): string {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw new Error("GEMINI_API_KEY not set");
  return k;
}

export interface ModelUnderstanding {
  intent: string;
  from: string | null;
  to: string | null;
  from_place: string | null;
  to_place: string | null;
  date: string | null;
  class_code: string | null;
  passengers: number | null;
  timing: string | null;
  select_index: number | null;
  train_hint: string | null;
  ambiguous_station: string | null;
  confidence: number;
  language: "hinglish" | "hindi" | "english";
  reply: string;
  spoken_reply: string;
}

const SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["trip", "tatkal", "out_of_scope", "payment", "human", "repeat", "select", "confirm", "deny", "ask_train", "smalltalk", "unknown"] },
    from: { type: "string", nullable: true },
    to: { type: "string", nullable: true },
    from_place: { type: "string", nullable: true },
    to_place: { type: "string", nullable: true },
    date: { type: "string", nullable: true },
    class_code: { type: "string", nullable: true, enum: ["CC", "EC", "SL", "3A", "2A", "1A"] },
    passengers: { type: "integer", nullable: true },
    timing: { type: "string", nullable: true, enum: ["morning", "afternoon", "evening", "night"] },
    select_index: { type: "integer", nullable: true },
    train_hint: { type: "string", nullable: true },
    ambiguous_station: { type: "string", nullable: true },
    confidence: { type: "number" },
    language: { type: "string", enum: ["hinglish", "hindi", "english"] },
    reply: { type: "string" },
    spoken_reply: { type: "string" },
  },
  required: ["intent", "confidence", "language", "reply", "spoken_reply"],
};

function systemPrompt(today: string, weekday: string) {
  const stations = STATIONS.map((s) => `${s.code} = ${s.name} (${s.city}; also: ${s.aliases.filter((a) => !/[ऀ-ॿ]/.test(a)).join(", ")})`).join("\n");
  return `You are the understanding layer of Chal Chale, a voice-first Indian rail travel assistant prototype.
Turn the traveller's words (Hindi, Hinglish or English, possibly misheard by speech recognition) into structured trip details.
Today is ${today} (${weekday}) in India. Resolve relative dates ("kal" = tomorrow, "parso", "agle Shukrawar", "next Sunday") to YYYY-MM-DD, always today or later.
Known stations (use these codes when the place is one of them):
${stations}
For any other Indian city or station, leave the code null and give the place name in English in from_place / to_place
(for example "Aligarh" for "अलीगढ़"). Always fill from_place / to_place with the English place name when a place is said.
The words may be in Devanagari or Roman script; treat both the same ("कल" = "kal" = tomorrow, "परसों" = "parso",
"आज" = "aaj" = today, "ट्रेन" = train, "बताओ" / "batao" / "show me" = show trains).
Rules:
- Only fill a field the traveller actually said or clearly implied in this turn; otherwise null. Never guess. Never invent trains, fares, times or seats.
- intent: "trip" for any trip detail, including "koi train ho to batao" / "show me trains" (no class is needed: never ask for one); "tatkal" if Tatkal is mentioned; "out_of_scope" for cancel, refund or PNR; "payment" for questions about paying, UPI, cards, OTP; "human" if asked whether you are human; "repeat" for "same as last time"/"pichhli baar jaisa"; "select" when choosing a shown train ("pehla wala", "Vande Bharat wala"); "confirm" for yes/book it; "deny" for no; "ask_train" for a question about one shown train; "smalltalk" for greetings; "unknown" if nothing makes sense.
- select_index is 0-based. train_hint is a train name if one is mentioned.
- If a word sounds like a station but is unclear, put the heard word in ambiguous_station.
- class_code: chair car = CC, executive = EC, sleeper = SL, third AC = 3A, second AC = 2A, first AC = 1A.
- confidence: 0 to 1, how sure you are about the extracted details.
- language: the traveller's language.
- reply: one short on-screen sentence in the traveller's language (polite "aap"; no exclamation marks; no filler openers).
- spoken_reply: 15 words or fewer, same language, the key fact and the next step. Never mention payment details, OTPs, ages or phone numbers. Never claim to be human; if asked say you are Chal Chale's AI assistant.
Return JSON only.`;
}

export async function understandWithGemini(input: { transcript: string; today: string; weekday: string; trip: unknown; history: { role: string; text: string }[]; pending: unknown }): Promise<ModelUnderstanding> {
  const user = `Current trip details: ${JSON.stringify(input.trip)}
Pending question: ${JSON.stringify(input.pending)}
Recent conversation: ${JSON.stringify(input.history.slice(-6))}
Traveller said: ${JSON.stringify(input.transcript)}`;
  const base = {
    systemInstruction: { parts: [{ text: systemPrompt(input.today, input.weekday) }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
  };
  const attempts = [
    // minimal thinking (this model rejects a thinking budget of 0) and a small JSON answer: the fastest call
    { ...base, generationConfig: { temperature: 0.1, maxOutputTokens: 400, thinkingConfig: { thinkingLevel: "minimal" }, responseFormat: { text: { mimeType: "application/json", schema: SCHEMA } } } },
    { ...base, generationConfig: { temperature: 0.1, maxOutputTokens: 400, thinkingConfig: { thinkingLevel: "minimal" }, responseMimeType: "application/json", responseSchema: SCHEMA } },
    { ...base, generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: SCHEMA } },
  ];
  let lastErr = "";
  for (const body of attempts) {
    const res = await fetch(`${API}/models/${TEXT_MODEL()}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3500), // the app then carries on with the fast parser
      cache: "no-store",
    });
    if (res.status === 400) {
      lastErr = `400 ${(await res.text()).slice(0, 120)}`;
      continue; // try the other structured-output field name
    }
    if (!res.ok) throw new Error(`gemini ${res.status}`);
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const json = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
    return JSON.parse(json) as ModelUnderstanding;
  }
  throw new Error(`gemini structured output rejected: ${lastErr}`);
}

/** Gemini text-to-speech: returns WAV bytes (24 kHz mono, the API default). */
export async function synthesize(text: string): Promise<ArrayBuffer> {
  let res = await ttsRequest(text);
  if (res.status >= 500) {
    console.warn(`tts upstream ${res.status}, retrying once`);
    await new Promise((r) => setTimeout(r, 600));
    res = await ttsRequest(text);
  }
  if (!res.ok) {
    console.warn(`tts upstream ${res.status}`);
    throw new Error(`tts ${res.status}`);
  }
  const data = (await res.json()) as { steps?: { type?: string; content?: { type?: string; data?: string }[] }[] };
  const audio = (data.steps ?? [])
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === "audio" && c.data)
    .at(-1)?.data;
  if (!audio) throw new Error("tts: no audio in response");
  const bytes = Buffer.from(audio, "base64");
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function ttsRequest(text: string) {
  return fetch(`${API}/interactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
    body: JSON.stringify({
      model: TTS_MODEL(),
      input: [
        {
          type: "user_input",
          content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: TTS_STYLE }] }],
        },
      ],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: TTS_VOICE() }] },
    }),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
}

/** iPhone listening: transcribe a short WAV clip. Hindi words in Devanagari, English words in Latin, nothing else. */
export async function transcribeWithGemini(wavBase64: string, lang: "hi-IN" | "en-IN"): Promise<string> {
  const prompt = `Transcribe exactly what the speaker says in this short clip (an Indian traveller talking to a train app; ${lang === "hi-IN" ? "usually Hindi or Hinglish" : "usually Indian English"}). Write Hindi words in Devanagari and English words in Latin letters, as spoken. Indian city and station names must be spelled correctly. Short answers are common: कल, परसों, आज, हाँ, नहीं, weekdays (सोमवार… / Monday…), times (सुबह, शाम) and city names — prefer these readings over unrelated English words. Output only the words said, no quotes or notes. If there is no speech, output nothing.`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType: "audio/wav", data: wavBase64 } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 120, thinkingConfig: { thinkingLevel: "minimal" } },
  };
  const res = await fetch(`${API}/models/${TEXT_MODEL()}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "").replace(/^["'“]|["'”]$/g, "").trim();
}
