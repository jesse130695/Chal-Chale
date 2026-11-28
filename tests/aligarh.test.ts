import { describe, expect, it } from "vitest";
import { parseLocal } from "../lib/nlu-local";
import { addDays, todayIST } from "../lib/format";
import { STATIONS } from "../lib/sample-data";

const TODAY = "2026-11-28";
const TOMORROW = "2026-11-29";

describe("the bug report sentences reach the same trip", () => {
  const cases = [
    "mujhe kal Delhi se Aligarh jana hai, koi train ho to batao",
    "mujhe kal Delhi se Aligarh jana hai. koi train ho to batao",
    "मुझे कल दिल्ली से अलीगढ़ जाना है, कोई ट्रेन हो तो बताओ",
    "I want to go from Delhi to Aligarh tomorrow, show me trains",
  ];
  for (const c of cases) {
    it(c, () => {
      const p = parseLocal(c, TODAY);
      expect(p).toMatchObject({ from: "NDLS", to: "ALJN", date: TOMORROW, intent: "trip" });
      expect(p.classCode).toBeUndefined(); // no class asked: the default class rule applies, no question
    });
  }
  it("reply language follows the traveller", () => {
    expect(parseLocal(cases[0], TODAY).lang).toBe("hinglish");
    expect(parseLocal(cases[2], TODAY).lang).toBe("hindi");
    expect(parseLocal(cases[3], TODAY).lang).toBe("english");
  });
  it("अलीगढ़ in composed and decomposed Unicode both resolve", () => {
    expect(parseLocal("दिल्ली से अलीग\u0922\u093C जाना है कल", TODAY).to).toBe("ALJN"); // decomposed
    expect(parseLocal("दिल्ली से अलीग\u095D जाना है कल", TODAY).to).toBe("ALJN"); // precomposed
  });
  it("station codes resolve too", () => {
    expect(parseLocal("NDLS se ALJN kal", TODAY)).toMatchObject({ from: "NDLS", to: "ALJN" });
  });
});

describe("date words in IST", () => {
  const words: [string, number][] = [["aaj", 0], ["आज", 0], ["today", 0], ["kal", 1], ["कल", 1], ["tomorrow", 1], ["parso", 2], ["परसों", 2], ["day after tomorrow", 2]];
  for (const [w, d] of words) it(w, () => expect(parseLocal(`Delhi se Agra ${w}`, TODAY).date).toBe(addDays(TODAY, d)));
  it("today is computed in India time, not UTC", () => {
    // 23:30 UTC on 27 Nov is 05:00 IST on 28 Nov
    expect(todayIST(new Date("2026-11-27T23:30:00Z"))).toBe("2026-11-28");
  });
});

describe("other cities in Hindi, Hinglish and English", () => {
  const trips: [string, string, string][] = [
    ["Lucknow se Kanpur parso", "LKO", "CNB"],
    ["लखनऊ से कानपुर परसों", "LKO", "CNB"],
    ["from Lucknow to Kanpur day after tomorrow", "LKO", "CNB"],
    ["Mumbai se Pune kal", "CSMT", "PUNE"],
    ["मुंबई से पुणे कल", "CSMT", "PUNE"],
    ["Jaipur to Agra tomorrow", "JP", "AGC"],
    ["जयपुर से आगरा कल", "JP", "AGC"],
    ["Kolkata se Patna aaj", "HWH", "PNBE"],
    ["कोलकाता से पटना आज", "HWH", "PNBE"],
    ["Bangalore to Chennai today", "SBC", "MAS"],
  ];
  for (const [t, f, to] of trips) it(t, () => expect(parseLocal(t, TODAY)).toMatchObject({ from: f, to }));
  it("every lexicon city resolves by Roman name, Devanagari name and code", () => {
    for (const s of STATIONS) {
      const roman = s.aliases.find((a) => /^[a-z]/.test(a))!;
      for (const form of [roman, s.hi!, ...(s.code.length >= 3 ? [s.code] : [])]) {
        const p = parseLocal(`Delhi se ${form} kal`, TODAY);
        const got = s.code === "NDLS" ? p.from ?? p.to : p.to;
        expect(got, `${s.code} via "${form}"`).toBe(s.code);
      }
    }
  });
});
