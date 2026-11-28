import { dateParts, parseISODate, rupees, spokenSeat, spokenTime } from "../format";
import { station } from "../sample-data";
import type { ClassCode, ReplyLang, SeatOption, Train } from "../types";
import type { PhraseValues } from "./phrases";

const CLASS_SPOKEN: Record<ClassCode, { hinglish: string; hindi: string; english: string }> = {
  CC: { hinglish: "chair car", hindi: "चेयर कार", english: "chair car" },
  EC: { hinglish: "executive chair car", hindi: "एग्ज़िक्यूटिव चेयर कार", english: "executive chair car" },
  "3A": { hinglish: "third AC", hindi: "थर्ड एसी", english: "third AC" },
  "2A": { hinglish: "second AC", hindi: "सेकंड एसी", english: "second AC" },
  "1A": { hinglish: "first AC", hindi: "फ़र्स्ट एसी", english: "first AC" },
  SL: { hinglish: "sleeper", hindi: "स्लीपर", english: "sleeper" },
};
const CITY_HI: Record<string, string> = { Delhi: "दिल्ली", Varanasi: "वाराणसी", Mumbai: "मुंबई", Pune: "पुणे", Goa: "गोवा", Bangalore: "बेंगलुरु", Chennai: "चेन्नई" };
const WEEKDAY_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const MONTH_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const TRAIN_HI: Record<string, string> = { "Vande Bharat": "वंदे भारत", "Kashi Vishwanath Express": "काशी विश्वनाथ एक्सप्रेस", "Shiv Ganga Express": "शिव गंगा एक्सप्रेस" };

export function spokenClass(code: ClassCode, lang: ReplyLang): string {
  return CLASS_SPOKEN[code][lang];
}

export function spokenCity(code: string, lang: ReplyLang): string {
  const st = station(code);
  return lang === "hindi" ? st.hi ?? CITY_HI[st.city] ?? st.city : st.city;
}

export function spokenWeekday(iso: string, lang: ReplyLang): string {
  const { weekday } = parseISODate(iso);
  return lang === "hindi" ? WEEKDAY_HI[weekday] : dateParts(iso).weekdayLong;
}

/** "20 December" (year added when it is not this year) */
export function spokenDay(iso: string, today: string, lang: ReplyLang): string {
  const { y, m, d } = parseISODate(iso);
  const month = lang === "hindi" ? MONTH_HI[m - 1] : dateParts(iso).monthLong;
  return `${d} ${month}${y !== parseISODate(today).y ? ` ${y}` : ""}`;
}

export function spokenTrain(train: Train, lang: ReplyLang): string {
  return lang === "hindi" ? TRAIN_HI[train.spokenName] ?? train.spokenName : train.spokenName;
}

export interface SpeechContext {
  lang: ReplyLang;
  today: string;
}

export function tripValues(
  ctx: SpeechContext,
  p: { from?: string; to?: string; date?: string; classCode?: ClassCode; train?: Train; fare?: number; seat?: SeatOption; n?: number; ref?: string; firstName?: string },
): PhraseValues {
  const v: PhraseValues = {};
  if (p.from) v.from = spokenCity(p.from, ctx.lang);
  if (p.to) v.to = spokenCity(p.to, ctx.lang);
  if (p.date) {
    v.weekday = spokenWeekday(p.date, ctx.lang);
    v.date = spokenDay(p.date, ctx.today, ctx.lang);
  }
  if (p.classCode) v.class = spokenClass(p.classCode, ctx.lang);
  if (p.train) {
    v.train = spokenTrain(p.train, ctx.lang);
    v.time = spokenTime(p.train.departure, ctx.lang);
    v.arrival = spokenTime(p.train.arrival, ctx.lang);
  }
  if (p.fare !== undefined) v.fare = rupees(p.fare);
  if (p.seat) v.seat = spokenSeat(p.seat);
  if (p.n !== undefined) v.n = p.n;
  if (p.ref) v.ref = p.ref;
  if (p.firstName) v.first_name = p.firstName;
  return v;
}
