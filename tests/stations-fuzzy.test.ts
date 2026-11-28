import { describe, expect, it } from "vitest";
import { parseLocal } from "../lib/nlu-local";
import { soundKey } from "../lib/phonetic";

const T = "2026-11-28";

describe("misheard Varanasi resolves to BSB (directly or after one confirmation)", () => {
  const cases: [string, "from" | "to"][] = [
    ["pranap se Delhi", "from"], ["Delhi se varnan", "to"], ["Delhi se Banaras", "to"], ["दिल्ली से वाराणसी", "to"],
    ["Delhi se BSB", "to"], ["Delhi to Varanasi", "to"], ["Delhi se pranasi", "to"], ["Delhi se बनारस", "to"],
    ["Delhi se Waranasee", "to"], ["Delhi se varunasi", "to"], ["Delhi se Benares jana hai", "to"],
  ];
  for (const [text, role] of cases) {
    it(text, () => {
      const p = parseLocal(text, T);
      expect(p[role] ?? p.confirmStation?.code).toBe("BSB");
    });
  }
});

describe("10+ other stations in mispronounced or misspelt forms", () => {
  const cases: [string, string][] = [
    ["Delhi se Lakhnow kal", "LKO"], ["Delhi se Prayagrag", "PRYJ"], ["Delhi se Alahabad", "PRYJ"], ["Delhi se Kanpoor", "CNB"],
    ["Delhi se Patana", "PNBE"], ["Delhi se Agara", "AGC"], ["Delhi se Jaipure", "JP"], ["Delhi se Ajmeer", "AII"],
    ["Mumbai se Poona", "PUNE"], ["Mumbai se Gova", "MAO"], ["Delhi se Amritser", "ASR"], ["Delhi se Chandigad", "CDG"],
    ["Delhi se Dehradoon", "DDN"], ["Delhi se Hardwar", "HW"], ["Delhi se Gorakpoor", "GKP"], ["Delhi se Haidrabad", "SC"],
    ["Delhi se Benglooru", "SBC"], ["Delhi se Kolkatta", "HWH"], ["Delhi se Sealda", "SDAH"], ["Delhi se Gaya ji", "GAYA"],
    ["Delhi se Bhopaal", "BPL"], ["Delhi se Indor", "INDB"], ["Delhi se Amdavad", "ADI"], ["Delhi se Soorat", "ST"],
    ["Delhi se Aligadh", "ALJN"], ["Delhi se Madras", "MAS"],
  ];
  for (const [text, code] of cases) it(text, () => expect(parseLocal(text, T).to).toBe(code));
});

describe("no match: ask which city with the 3 closest", () => {
  it("Delhi se zxqwv jana hai", () => {
    const p = parseLocal("Delhi se zxqwv jana hai", T);
    expect(p.to).toBeUndefined();
    expect(p.unknownPlace?.nearest.length).toBe(3);
    expect(p.unknownPlace?.role).toBe("to");
  });
});

describe("the four Delhi → Aligarh sentences", () => {
  for (const s of ["kal Delhi se Aligarh jana hai", "mujhe kal Delhi se Aligarh jana hai, koi train ho to batao", "मुझे दिल्ली से अलीगढ़ जाना है कल के लिए ट्रेन बताओ", "I want to go from Delhi to Aligarh tomorrow, show me trains"]) {
    it(s, () => {
      const p = parseLocal(s, T);
      expect([p.from, p.to, p.date]).toEqual(["NDLS", "ALJN", "2026-11-29"]);
    });
  }
});

describe("sound-alike key", () => {
  it("Roman and Devanagari share a key", () => expect(soundKey("वाराणसी")).toBe(soundKey("varanasi")));
});

describe("iPhone hi-IN mishearings from the screen recording", () => {
  for (const s of ["दिल्ली तो वसी", "दिल्ली तो वसी कल", "Delhi to varsi", "दिल्ली से वसी जाना है"]) {
    it(`${s} → Delhi, then "Varanasi?"`, () => {
      const p = parseLocal(s, T);
      expect(p.from).toBe("NDLS");
      expect(p.to ?? p.confirmStation?.code).toBe("BSB");
    });
  }
  it("never the same station at both ends", async () => {
    const { mergeTrip } = await import("../lib/nlu-local");
    const t = mergeTrip({ from: "NDLS", to: "BSB", passengers: 1, quota: "GN" }, parseLocal("दिल्ली", T));
    expect(t.from === t.to).toBe(false);
  });
});

describe("more cities by their Hindi names", () => {
  const cases: [string, string][] = [["दिल्ली से जबलपुर", "JBP"], ["दिल्ली से लुधियाना", "LDH"], ["दिल्ली से कोटा", "KOTA"], ["दिल्ली से उज्जैन", "UJN"], ["दिल्ली से ऋषिकेश", "YNRK"], ["दिल्ली से जमशेदपुर", "TATA"], ["दिल्ली से सिलीगुड़ी", "NJP"], ["दिल्ली से तिरुपति", "TPTY"], ["दिल्ली से शिर्डी", "SNSI"], ["दिल्ली से मुगलसराय", "DDU"]];
  for (const [s, code] of cases) it(s, () => expect(parseLocal(s, T).to).toBe(code));
});

describe("the 8:31 PM recording", () => {
  it("दिल्ली से वसी के लिए ट्रेन बताओ → Delhi, Varanasi? and no date", () => {
    const p = parseLocal("दिल्ली से वसी के लिए ट्रेन बताओ", T);
    expect(p.from).toBe("NDLS");
    expect(p.confirmStation?.code).toBe("BSB");
    expect(p.date).toBeUndefined();
  });
  it("a new route never keeps the old date", async () => {
    const { tripAfter } = await import("../lib/nlu-local");
    const t = tripAfter({ from: "NDLS", to: "AGC", date: "2026-11-29", passengers: 1, quota: "GN" }, parseLocal("Delhi se Varanasi jana hai", T), false);
    expect([t.from, t.to, t.date]).toEqual(["NDLS", "BSB", undefined]);
  });
});
