import { describe, expect, it } from "vitest";
import { parseLocal } from "../lib/nlu-local";

const TODAY = "2026-11-27";
describe("parseLocal", () => {
  it("Journey A sentence", () => {
    const p = parseLocal("Delhi se Varanasi, 20 December ko, AC chair car chahiye", TODAY);
    expect(p).toMatchObject({ from: "NDLS", to: "BSB", date: "2026-12-20", classCode: "CC", intent: "trip", lang: "hinglish" });
  });
  it("Journey C typed", () => {
    expect(parseLocal("Delhi se Varanasi, 20 December ko.", TODAY)).toMatchObject({ from: "NDLS", to: "BSB", date: "2026-12-20" });
  });
  it("Journey B repeat", () => {
    expect(parseLocal("Delhi–Varanasi, same as last time, 27 December", TODAY)).toMatchObject({ intent: "repeat", date: "2026-12-27", from: "NDLS", to: "BSB" });
  });
  it("relative date and timing", () => {
    expect(parseLocal("Delhi se Varanasi kal subah", TODAY)).toMatchObject({ date: "2026-11-28", timing: "morning" });
  });
  it("banaras alias and ke liye", () => {
    expect(parseLocal("Kal subah Banaras ke liye Vande Bharat", TODAY)).toMatchObject({ to: "BSB", date: "2026-11-28" });
  });
  it("tatkal", () => {
    expect(parseLocal("Check Tatkal seats for Bangalore", TODAY).intent).toBe("tatkal");
  });
  it("select ordinal", () => {
    expect(parseLocal("Haan, pehla wala.", TODAY)).toMatchObject({ intent: "select", selectIndex: 0 });
  });
  it("confirm", () => {
    expect(parseLocal("Haan, book karo.", TODAY).intent).toBe("confirm");
  });
  it("english route", () => {
    expect(parseLocal("Mumbai to Goa Vande Bharat on Sunday", TODAY)).toMatchObject({ from: "CSMT", to: "MAO", date: "2026-11-29", lang: "english" });
  });
  it("Devanagari", () => {
    expect(parseLocal("दिल्ली से वाराणसी 20 दिसंबर", TODAY)).toMatchObject({ from: "NDLS", to: "BSB", date: "2026-12-20", lang: "hindi" });
  });
  it("agle shukrawar", () => {
    expect(parseLocal("Delhi se Varanasi agle Shukrawar", TODAY).date).toBe("2026-12-04");
  });
  it("misheard station gives a fix", () => {
    const p = parseLocal("Delhi se Varansi", TODAY);
    expect(p.to ?? p.stationOptions?.[0]).toBe("BSB");
  });
});
describe("Devanagari relative", () => {
  it("kal subah", () => {
    expect(parseLocal("दिल्ली से वाराणसी कल सुबह", "2026-11-27")).toMatchObject({ date: "2026-11-28", timing: "morning", from: "NDLS", to: "BSB" });
  });
  it("tatkal hindi", () => {
    expect(parseLocal("तत्काल टिकट", "2026-11-27").intent).toBe("tatkal");
  });
});
