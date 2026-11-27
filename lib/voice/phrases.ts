// Every spoken line (PRD "Voice persona and tone", section 4). Placeholders are filled from the single trip object.
// `hinglish` is Roman script, `hindi` is Devanagari, `english` is English. `ttsScript` records which Hindi script is
// sent to text-to-speech; the PRD asks for a listening test of both, so Roman is the default until that test is done.

import type { ReplyLang } from "../types";

export type PhraseId =
  | "first_mic" | "understood" | "ask_passengers" | "ask_date" | "ask_from" | "ask_to" | "results_brief"
  | "other_train" | "summary" | "confirmed" | "repeat_trip" | "not_understood" | "second_low_confidence"
  | "station_unclear" | "no_trains" | "tatkal" | "out_of_scope" | "mic_denied" | "network_error"
  | "payment" | "human";

export interface Phrase {
  id: PhraseId;
  line: number; // row number in the PRD table
  moment: string;
  hinglish: string;
  hindi: string;
  english: string;
  fixed: boolean; // no placeholders: cached as audio
  ttsScript: "roman" | "devanagari";
  optional?: string[]; // placeholders that may be left out together with their leading ", "
}

export const PHRASES: Record<PhraseId, Phrase> = {
  first_mic: { id: "first_mic", line: 1, moment: "First mic tap in a session (2 to 3)", hinglish: "Kahan chalna hai?", hindi: "कहाँ चलना है?", english: "Where to?", fixed: true, ttsScript: "roman" },
  understood: { id: "understood", line: 2, moment: "Details understood, one-second loading (3)", hinglish: "{from} se {to}, {weekday} {date}, {class}. Ek second.", hindi: "{from} से {to}, {weekday} {date}, {class}. एक सेकंड.", english: "{from} to {to}, {weekday} {date}, {class}. One moment.", fixed: false, ttsScript: "roman", optional: ["class"] },
  ask_passengers: { id: "ask_passengers", line: 3, moment: "One detail missing (3 or 4)", hinglish: "Kitne log jaa rahe hain?", hindi: "कितने लोग जा रहे हैं?", english: "How many travellers?", fixed: true, ttsScript: "roman" },
  ask_date: { id: "ask_date", line: 3, moment: "One detail missing (3 or 4)", hinglish: "Kaunsi date?", hindi: "कौन सी तारीख?", english: "Which date?", fixed: true, ttsScript: "roman" },
  // Lines 3a/3b cover a missing station with the same "one question" rule; they reuse line 1's wording style.
  ask_from: { id: "ask_from", line: 3, moment: "One detail missing: boarding station (3 or 4)", hinglish: "Kahan se chalna hai?", hindi: "कहाँ से चलना है?", english: "Where from?", fixed: true, ttsScript: "roman" },
  ask_to: { id: "ask_to", line: 3, moment: "One detail missing: destination (3 or 4)", hinglish: "Kahan chalna hai?", hindi: "कहाँ चलना है?", english: "Where to?", fixed: true, ttsScript: "roman" },
  results_brief: { id: "results_brief", line: 4, moment: "Results voice brief (4)", hinglish: "{n} trains mili. Sabse tez {train} hai, {time}, {fare} rupaye. Yahi book karun?", hindi: "{n} ट्रेनें मिलीं. सबसे तेज़ {train} है, {time}, {fare} रुपये. यही बुक करूँ?", english: "I found {n} trains. The fastest is {train} at {time}, {fare} rupees. Shall I book it?", fixed: false, ttsScript: "roman" },
  other_train: { id: "other_train", line: 5, moment: "Asks about another train (4)", hinglish: "{train} {time} par nikalti hai, {arrival} pahunchti hai, {fare} rupaye.", hindi: "{train} {time} पर निकलती है, {arrival} पहुँचती है, {fare} रुपये.", english: "{train} leaves at {time} and arrives {arrival}, {fare} rupees.", fixed: false, ttsScript: "roman" },
  summary: { id: "summary", line: 6, moment: "Booking summary (5)", hinglish: "{train}, {weekday} {date}, seat {seat}, {fare} rupaye. Confirm karun?", hindi: "{train}, {weekday} {date}, सीट {seat}, {fare} रुपये. कन्फ़र्म करूँ?", english: "{train}, {weekday} {date}, seat {seat}, {fare} rupees. Shall I confirm?", fixed: false, ttsScript: "roman" },
  confirmed: { id: "confirmed", line: 7, moment: "Booking confirmed (6)", hinglish: "Ho gaya. Demo booking {ref}. Asli ticket nahi bana.", hindi: "हो गया. डेमो बुकिंग {ref}. असली टिकट नहीं बना.", english: "Done. Demo booking {ref}. No real ticket was booked.", fixed: false, ttsScript: "roman" },
  repeat_trip: { id: "repeat_trip", line: 8, moment: "Repeat trip, Journey B (5)", hinglish: "Pichhli baar jaisa: {train}, {class}, {first_name}, {weekday} {date}. Confirm karun?", hindi: "पिछली बार जैसा: {train}, {class}, {first_name}, {weekday} {date}. कन्फ़र्म करूँ?", english: "Same as last time: {train}, {class}, {first_name}, {weekday} {date}. Shall I confirm?", fixed: false, ttsScript: "roman" },
  not_understood: { id: "not_understood", line: 9, moment: "Not understood (7)", hinglish: "Sorry, samajh nahi aaya. Ek baar phir boliye?", hindi: "सॉरी, समझ नहीं आया. एक बार फिर बोलिए?", english: "Sorry, I didn't catch that. Could you say it again?", fixed: true, ttsScript: "roman" },
  second_low_confidence: { id: "second_low_confidence", line: 10, moment: "Second low-confidence turn (7 to 4)", hinglish: "Chaliye, type kar dijiye. Jo suna, woh likh diya hai.", hindi: "चलिए, टाइप कर दीजिए. जो सुना, वो लिख दिया है.", english: "Let's type it instead. I've kept what I heard.", fixed: true, ttsScript: "roman" },
  station_unclear: { id: "station_unclear", line: 11, moment: "Station unclear (3)", hinglish: "{option_1} ya {option_2}?", hindi: "{option_1} या {option_2}?", english: "{option_1} or {option_2}?", fixed: false, ttsScript: "roman" },
  no_trains: { id: "no_trains", line: 12, moment: "No trains match (4)", hinglish: "{date} ko {class} nahi hai. {alt_date} chalega?", hindi: "{date} को {class} नहीं है. {alt_date} चलेगा?", english: "There's no {class} on {date}. Does {alt_date} work?", fixed: false, ttsScript: "roman" },
  tatkal: { id: "tatkal", line: 13, moment: "Tatkal asked (2 or 4)", hinglish: "Tatkal abhi nahi hota. Normal train dhoondhun?", hindi: "तत्काल अभी नहीं होता. नॉर्मल ट्रेन ढूँढूँ?", english: "Tatkal isn't available yet. Shall I find a regular train?", fixed: true, ttsScript: "roman" },
  out_of_scope: { id: "out_of_scope", line: 14, moment: "Out of scope: cancel, refund, PNR", hinglish: "Yeh abhi nahi ho sakta. Bookings tab mein dekhiye.", hindi: "यह अभी नहीं हो सकता. बुकिंग्स टैब में देखिए.", english: "That isn't available yet. Your bookings are under Bookings.", fixed: true, ttsScript: "roman" },
  mic_denied: { id: "mic_denied", line: 15, moment: "Microphone denied", hinglish: "Mic band hai. Type kar dijiye.", hindi: "माइक बंद है. टाइप कर दीजिए.", english: "The mic is off. You can type instead.", fixed: true, ttsScript: "roman" },
  network_error: { id: "network_error", line: 16, moment: "Network or service error", hinglish: "Network dheema hai. Ek baar phir try karte hain.", hindi: "नेटवर्क धीमा है. एक बार फिर ट्राई करते हैं.", english: "The connection is slow. Let's try again.", fixed: true, ttsScript: "roman" },
  payment: { id: "payment", line: 17, moment: "Asks about payment (real product)", hinglish: "Payment app mein PIN se hoti hai. Mujhe kuch batane ki zaroorat nahin.", hindi: "पेमेंट ऐप में पिन से होती है. मुझे कुछ बताने की ज़रूरत नहीं.", english: "Payment happens in the app with your PIN. You never need to tell me anything.", fixed: true, ttsScript: "roman" },
  human: { id: "human", line: 18, moment: "\"Are you a human?\"", hinglish: "Main Chal Chale ka AI assistant hoon.", hindi: "मैं चल चले का एआई असिस्टेंट हूँ.", english: "I'm Chal Chale's AI assistant.", fixed: true, ttsScript: "roman" },
};

/** Lines cached as audio (PRD voice section 6, step 4): 1, 3, 9, 10, 13 to 18. */
export const CACHED_LINES = [1, 3, 9, 10, 13, 14, 15, 16, 17, 18];

export type PhraseValues = Partial<Record<
  "from" | "to" | "weekday" | "date" | "class" | "n" | "train" | "time" | "fare" | "arrival" | "seat" | "ref" | "first_name" | "option_1" | "option_2" | "alt_date",
  string | number
>>;

const PAUSE_BEFORE = new Set(["fare", "ref"]);

/** Fill a phrase. `display` is what is written on screen; `tts` adds the model's inline pause tag before fare and reference. */
export function renderPhrase(id: PhraseId, lang: ReplyLang, values: PhraseValues = {}): { display: string; tts: string } {
  const p = PHRASES[id];
  let template = lang === "english" ? p.english : lang === "hindi" ? p.hindi : p.hinglish;
  for (const key of p.optional ?? []) {
    const v = values[key as keyof PhraseValues];
    if (v === undefined || v === "") template = template.replace(`, {${key}}`, "");
  }
  const fill = (withPauses: boolean) =>
    template.replace(/\{(\w+)\}/g, (_, key: string) => {
      const v = values[key as keyof PhraseValues];
      if (v === undefined || v === null || v === "") throw new Error(`Phrase ${id} is missing {${key}}`);
      return withPauses && PAUSE_BEFORE.has(key) ? `<short pause> ${v}` : String(v);
    });
  return { display: fill(false), tts: fill(true) };
}

/** Script sent to text-to-speech for a reply language (Hindi uses the script chosen in the listening test). */
export function ttsLangFor(id: PhraseId, lang: ReplyLang): ReplyLang {
  return lang === "hindi" && PHRASES[id].ttsScript === "roman" ? "hinglish" : lang;
}

/** Words as a listener hears them (pause tags removed). */
export function wordCount(text: string): number {
  return text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
}

export const MAX_SPOKEN_WORDS = 25;
