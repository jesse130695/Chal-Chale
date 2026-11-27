import { describe, expect, it } from "vitest";
import { SAMPLE_TRAINS } from "../lib/sample-data";
import { fareFor, searchTrains, trainDuration, classOf, nearestAlternative } from "../lib/trains";
import { durationLabel, longDate, shortDate, time12, weekdayOf, spokenTime, rupees } from "../lib/format";
import { MAX_SPOKEN_WORDS, PHRASES, renderPhrase, wordCount, type PhraseId } from "../lib/voice/phrases";
import { tripValues } from "../lib/voice/values";
import type { ReplyLang, Trip } from "../lib/types";

const TODAY = "2026-11-27";
const tripA: Trip = { from: "NDLS", to: "BSB", date: "2026-12-20", passengers: 1, quota: "GN" };

describe("one trip object, one fare calculation", () => {
  it("20 December 2026 is a Sunday; 27 December too", () => {
    expect(weekdayOf("2026-12-20")).toBe(0);
    expect(weekdayOf("2026-12-27")).toBe(0);
    expect(shortDate("2026-12-20")).toBe("Sun, 20 Dec");
    expect(longDate("2026-12-20")).toBe("Sunday, 20 Dec 2026");
  });
  it("Vande Bharat CC fare adds up to ₹1,815 (1,420 + 330 + 65, fee waived)", () => {
    const vb = SAMPLE_TRAINS.find((t) => t.number === "22436")!;
    const f = fareFor(vb, "CC", 1);
    expect(f).toMatchObject({ base: 1420, catering: 330, surcharge: 65, convenience: 0, perPassenger: 1815, total: 1815 });
  });
  it("Kashi 3A fare is ₹1,210", () => {
    const k = SAMPLE_TRAINS.find((t) => t.number === "14258")!;
    expect(fareFor(k, "3A").total).toBe(1210);
  });
  it("durations are computed from times", () => {
    const vb = SAMPLE_TRAINS.find((t) => t.number === "22436")!;
    const k = SAMPLE_TRAINS.find((t) => t.number === "14258")!;
    expect(durationLabel(trainDuration(vb))).toBe("8h 00m");
    expect(durationLabel(trainDuration(k))).toBe("13h 40m");
    expect(time12("14:00")).toBe("02:00 PM");
  });
});

describe("search", () => {
  it("at least three Delhi to Varanasi trains; Found {n} equals matching rows", () => {
    const r = searchTrains(SAMPLE_TRAINS, tripA);
    expect(r.length).toBeGreaterThanOrEqual(3);
    expect(r.length).toBe(SAMPLE_TRAINS.filter((t) => t.from === "NDLS" && t.to === "BSB" && t.runsOn.includes(0)).length);
  });
  it("ranking matches the reference: fastest Vande Bharat, then the overnight Kashi", () => {
    const r = searchTrains(SAMPLE_TRAINS, tripA);
    expect(r[0].train.number).toBe("22436");
    expect(r[0].classCode).toBe("CC");
    expect(r[0].reason.text).toBe("Recommended: Fastest of the trains shown, and breakfast is included.");
    expect(r[0].badge.label).toBe("Fastest • 8h 00m");
    expect(r[1].train.number).toBe("14258");
    expect(r[1].badge.label).toBe("Overnight • 13h 40m");
    expect(classOf(r[1].train, r[1].classCode).status).toEqual({ kind: "RAC", count: 12 });
  });
  it("class is a hard filter (Journey A asks for chair car)", () => {
    const r = searchTrains(SAMPLE_TRAINS, { ...tripA, classCode: "CC" });
    expect(r.every((x) => x.train.classes.some((c) => c.code === "CC"))).toBe(true);
    expect(r[0].fare.total).toBe(1815);
  });
  it("no trains on a Thursday in EC offers the nearest date", () => {
    // 24 Dec 2026 is a Thursday: 22436 does not run, 22416 has no EC
    const alt = nearestAlternative(SAMPLE_TRAINS, { ...tripA, date: "2026-12-24", classCode: "EC" });
    expect(searchTrains(SAMPLE_TRAINS, { ...tripA, date: "2026-12-24", classCode: "EC" })).toHaveLength(0);
    expect(alt?.kind).toBe("date");
  });
});

describe("voice: phrase file", () => {
  it("has all 18 PRD lines", () => {
    const lines = new Set(Object.values(PHRASES).map((p) => p.line));
    for (let i = 1; i <= 18; i++) expect(lines.has(i)).toBe(true);
  });
  it("every spoken line is 25 words or fewer in every language, with Journey A values", () => {
    const vb = SAMPLE_TRAINS.find((t) => t.number === "22436")!;
    const seat = classOf(vb, "CC").seats[0];
    for (const lang of ["hinglish", "hindi", "english"] as ReplyLang[]) {
      const v = tripValues({ lang, today: TODAY }, { from: "NDLS", to: "BSB", date: "2026-12-20", classCode: "CC", train: vb, fare: 1815, seat, n: 4, ref: "CC-DEMO-0001", firstName: "Rajesh" });
      for (const id of Object.keys(PHRASES) as PhraseId[]) {
        const { display, tts } = renderPhrase(id, lang, { ...v, option_1: "New Delhi", option_2: "Delhi Jn", alt_date: "21 December" });
        expect(wordCount(display), `${id} ${lang}: ${display}`).toBeLessThanOrEqual(MAX_SPOKEN_WORDS);
        expect(wordCount(tts)).toBeLessThanOrEqual(MAX_SPOKEN_WORDS);
        expect(display).not.toMatch(/!/); // no exclamation marks
      }
    }
  });
  it("Journey A spoken values match the screen", () => {
    const vb = SAMPLE_TRAINS.find((t) => t.number === "22436")!;
    const seat = classOf(vb, "CC").seats[0];
    const v = tripValues({ lang: "hinglish", today: TODAY }, { train: vb, date: "2026-12-20", seat, fare: fareFor(vb, "CC").total, n: 4 });
    expect(renderPhrase("results_brief", "hinglish", v).display).toBe("4 trains mili. Sabse tez Vande Bharat hai, subah 6 baje, 1,815 rupaye. Yahi book karun?");
    expect(renderPhrase("summary", "hinglish", v).display).toBe("Vande Bharat, Sunday 20 December, seat C4, 42 window, 1,815 rupaye. Confirm karun?");
    expect(renderPhrase("confirmed", "hinglish", { ref: "CC-DEMO-0001" }).display).toBe("Ho gaya. Demo booking CC-DEMO-0001. Asli ticket nahi bana.");
    expect(spokenTime("06:00", "english")).toBe("6 a.m.");
    expect(rupees(1815)).toBe("1,815");
    // the screen shows the same fare and date
    expect(`₹${rupees(fareFor(vb, "CC").total)}`).toBe("₹1,815");
  });
  it("pause tags go before fare and reference in the text sent to speech only", () => {
    const { display, tts } = renderPhrase("confirmed", "english", { ref: "CC-DEMO-0001" });
    expect(display).not.toContain("<");
    expect(tts).toContain("<short pause> CC-DEMO-0001");
  });
  it("no phrase asks for or speaks payment details", () => {
    for (const p of Object.values(PHRASES)) {
      for (const t of [p.hinglish, p.english]) expect(t).not.toMatch(/\b(upi id|card number|cvv|otp|account number)\b/i);
    }
  });
});
