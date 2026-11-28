import { describe, expect, it, beforeAll } from "vitest";

type V = { name: string; lang: string; localService: boolean };
const VOICES: V[] = [
  { name: "Microsoft Hemant - Hindi (India)", lang: "hi-IN", localService: true },
  { name: "Microsoft Kalpana - Hindi (India)", lang: "hi-IN", localService: true },
  { name: "Google हिन्दी", lang: "hi-IN", localService: false },
  { name: "Microsoft Ravi - English (India)", lang: "en-IN", localService: true },
  { name: "Microsoft Heera - English (India)", lang: "en-IN", localService: true },
  { name: "Google US English", lang: "en-US", localService: false },
];

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    speechSynthesis: { getVoices: () => VOICES, addEventListener: () => undefined },
  };
});

describe("browser voice", () => {
  it("picks a female Hindi voice, never a known male one", async () => {
    const { pickVoice } = await import("../lib/voice/player");
    const v = await pickVoice("hi-IN");
    expect(["Microsoft Kalpana - Hindi (India)", "Google हिन्दी"]).toContain(v?.name);
  });
  it("picks a female Indian English voice", async () => {
    const { pickVoice } = await import("../lib/voice/player");
    expect((await pickVoice("en-IN"))?.name).toBe("Microsoft Heera - English (India)");
  });
  it("uses Gemini only for fixed lines", async () => {
    const { PHRASES } = await import("../lib/voice/phrases");
    const fixed = Object.values(PHRASES).filter((p) => p.fixed).map((p) => p.line);
    expect([...new Set(fixed)].sort((a, b) => a - b)).toEqual([1, 3, 9, 10, 13, 14, 15, 16, 17, 18]);
    expect(PHRASES.results_brief.fixed).toBe(false);
    expect(PHRASES.summary.fixed).toBe(false);
  });
});
