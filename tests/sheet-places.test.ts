import { describe, expect, it } from "vitest";
import { parseLocal } from "../lib/nlu-local";
import { SHEET_CITIES, SHEET_STATIONS } from "../lib/sheet-places";
import { NO_STATION } from "../lib/sheet-codes";

const T = "2026-11-28";
const delhi = (c: string) => /Dilli|Delhi|Nizamuddin|Narela|Rohini|Noida/.test(c);

describe("India location & railway master reference: every city by its Hindi name", () => {
  for (const c of SHEET_CITIES) {
    if (delhi(c.en)) continue;
    it(`${c.en} / ${c.hi}`, () => {
      const p = parseLocal(`दिल्ली से ${c.hi} जाना है`, T);
      if (c.en in NO_STATION) expect(p.noStation?.city ?? p.to).toBeTruthy();
      else expect(p.to, c.hi).toBeTruthy();
    });
  }
});

describe("every station in the sheet by its Hindi and English name", () => {
  for (const s of SHEET_STATIONS) {
    if (delhi(s.cityEn)) continue;
    it(`${s.code} ${s.nameEn}`, () => {
      expect(parseLocal(`Delhi se ${s.nameEn} kal`, T).to, s.nameEn).toBeTruthy();
      expect(parseLocal(`दिल्ली से ${s.nameHi} कल`, T).to, s.nameHi).toBeTruthy();
    });
  }
});
