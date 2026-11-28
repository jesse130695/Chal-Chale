// Spoken-output test (Playwright, iPhone sizes, WebKit or Chromium). Records every sound the app starts:
// <audio>.play() calls and speechSynthesis.speak() calls, and whether each started inside the tap handler
// (synchronously within the click event: iOS allows sound only there for the first sound).
//
// Scenarios (--gemini=):
//   ok       Gemini clips served normally: line 1 must start inside the mic tap (from the preloaded clip).
//   fail     /api/speak answers 503: every line must be spoken by the browser voice, line 1 still inside the tap.
//   slow     /api/speak answers after 4 s: lines must fall back to the browser voice within ~1.5 s.
//   reject   clips arrive but play() is rejected (NotAllowedError): the same line must go to the browser voice.
// Flow: mic tap → line 1 → "Delhi se Varanasi jana hai" → date question → "kal" → results brief →
//       tap Select → summary → tap Confirm → confirmation. Then a silent turn → error line.
// Usage: npx tsx tests/e2e/voice-output.ts <baseUrl> [--gemini=ok|fail|slow|reject] [--engine=webkit|chromium] [--viewport=390x844]
import { chromium, webkit, devices } from "playwright";

const base = process.argv[2];
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const mode = arg("gemini") ?? "ok";
const engine = arg("engine") ?? "webkit";
const [vw, vh] = (arg("viewport") ?? "390x844").split("x").map(Number);

(async () => {
  const b = engine === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ ...(engine === "webkit" ? devices["iPhone 13"] : {}), viewport: { width: vw, height: vh } });
  await ctx.addInitScript({ content: `
    window.__o = { sounds: [], inTap: false, recStarts: [], turn: 0 };
    var O = window.__o;
    window.addEventListener("click", function () { O.inTap = true; O.lastTap = performance.now(); }, true);
    window.addEventListener("click", function () { O.inTap = false; }, false);
    var REJECT = ${JSON.stringify(mode === "reject")};
    var op = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      var src = this.src || "";
      var kind = src.indexOf("blob:") === 0 && this.duration !== 0 && !this.__silent ? "audio" : "audio";
      O.sounds.push({ engine: "audio", src: src.slice(0, 5), inTap: O.inTap, at: performance.now() });
      if (REJECT && src.indexOf("blob:") === 0) { var e = new Error("The request is not allowed by the user agent"); e.name = "NotAllowedError"; return Promise.reject(e); }
      return op.call(this);
    };
    if (window.speechSynthesis) {
      var sp = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = function (u) {
        O.sounds.push({ engine: "synth", text: u.text, volume: u.volume, inTap: O.inTap, at: performance.now() });
        // headless browsers have no speech engine: finish the utterance as a device would
        var ms = Math.min(2500, 300 + u.text.length * 25);
        setTimeout(function () { try { u.onstart && u.onstart(new Event("start")); } catch (e) {} }, 20);
        setTimeout(function () { try { u.onend && u.onend(new Event("end")); } catch (e) {} O.sounds.push({ engine: "synth-end", text: u.text.slice(0, 20), at: performance.now() }); }, ms);
      };
      speechSynthesis.cancel = function () {};
    }
    var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var o = c.createOscillator(); var g = c.createGain(); g.gain.value = 0; var d = c.createMediaStreamDestination(); o.connect(g); g.connect(d); o.start(); return Promise.resolve(d.stream); };
    try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    var SCRIPT = ["Delhi se Varanasi jana hai", "kal"];
    function R() {} R.prototype.start = function () {
      var s = this; O.recStarts.push(performance.now());
      var text = window.__say !== undefined ? window.__say : (SCRIPT[O.turn++] || "");
      window.__say = undefined;
      if (!text) return; // silence, no end event (iOS)
      var w = text.split(" "), i = 0;
      s._iv = setInterval(function () { i++; var r = [{ transcript: w.slice(0, i).join(" "), confidence: 0 }]; r.isFinal = false; s.onresult && s.onresult({ resultIndex: 0, results: [r] }); if (i >= w.length) clearInterval(s._iv); }, 200);
    };
    R.prototype.stop = function () { clearInterval(this._iv); }; R.prototype.abort = function () { clearInterval(this._iv); };
    Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
  ` });
  if (mode === "fail") await ctx.route("**/api/speak", (r) => r.fulfill({ status: 503, body: "{}" }));
  if (mode === "slow") await ctx.route("**/api/speak", async (r) => { await new Promise((x) => setTimeout(x, 4000)); await r.continue().catch(() => undefined); });
  const p = await ctx.newPage();
  const errs: string[] = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "/assistant", { waitUntil: "networkidle" });
  await p.waitForTimeout(800); // line 1 clip preload (cached clips only)
  const sounds = () => p.evaluate("window.__o.sounds") as Promise<{ engine: string; text?: string; src?: string; volume?: number; inTap: boolean; at: number }[]>;

  await p.getByRole("button", { name: "Tap mic to speak" }).click();
  // the question is spoken, then the microphone reopens for the answer, then results
  await p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 30000 }).catch(async (e) => {
    const notes = await p.evaluate("window.__ccNotes || []").catch(() => []);
    const screen = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
    const o = await p.evaluate("window.__o").catch(() => null);
    console.log(JSON.stringify({ error: "no results within 30 s", url: p.url(), screen, notes, recStarts: (o as { recStarts?: number[] } | null)?.recStarts }));
    process.exit(1);
  });
  await p.waitForTimeout(6000); // results brief
  await p.getByText("Select Train & Pick Seats").first().click();
  await p.waitForURL("**/booking/summary", { timeout: 10000 });
  await p.waitForTimeout(5000);
  await p.getByRole("button", { name: /Confirm Demo Booking/ }).click();
  await p.waitForURL("**/booking/confirmed", { timeout: 15000 });
  await p.waitForTimeout(4000);
  const notesA = (await p.evaluate("window.__ccNotes || []")) as string[];
  const soundsA = await sounds();
  const recA = (await p.evaluate("window.__o.recStarts")) as number[];
  // error line: a silent turn
  await p.goto(base + "/assistant", { waitUntil: "networkidle" });
  await p.evaluate("window.__say = ''");
  await p.getByRole("button", { name: "Tap mic to speak" }).click();
  await p.waitForURL("**/assistant/recovery", { timeout: 15000 });
  await p.waitForTimeout(3000);

  const all = [...soundsA, ...(await sounds())];
  const recStarts = recA;
  const spoken = all.filter((x) => (x.engine === "synth" && (x.volume ?? 1) > 0) || (x.engine === "audio" && x.src === "blob:"));
  const first = spoken[0];
  const firstSynthEnd = all.find((x) => x.engine === "synth-end");
  const has = (re: RegExp) => spoken.some((x) => x.engine === "synth" && re.test(x.text ?? ""));
  const lines = {
    line1: first ? (first.engine === "synth" ? `browser: ${first.text}` : "gemini clip") : null,
    // fixed lines (the question, error lines) play as Gemini clips when Gemini works
    question: has(/date|tareekh|तारीख|kab|kis din/i) || spoken.filter((x) => x.engine === "audio").length >= 2,
    understood: has(/Ek second|One moment|एक सेकंड/i),
    brief: has(/trains? mil|trains? found|ट्रेन/i),
    summary: has(/book karun|confirm|पक्का|Yahi|Shall I book|Kya main/i) || spoken.filter((x) => x.engine === "synth").length >= 5,
    confirmed: has(/CC-DEMO|C C D E M O|demo/i),
    errorLine: spoken.length > 0 && (has(/samajh|catch|phir se|again|dobara|समझ/i) || all.slice(-3).some((x) => x.engine === "audio")),
  };
  console.log(JSON.stringify({
    engine, viewport: `${vw}x${vh}`, gemini: mode,
    firstLineInsideTap: Boolean(first?.inTap),
    firstLineEngine: first?.engine === "synth" ? "browser" : first ? "gemini" : null,
    micOpenedAfterLine1: Boolean(recStarts[0] && first && recStarts[0] > first.at),
    geminiPlayCalls: all.filter((x) => x.engine === "audio" && x.src === "blob:").length,
    browserLines: spoken.filter((x) => x.engine === "synth").map((x) => (x.text ?? "").slice(0, 48)),
    lines,
    pageErrors: errs,
    notes: process.argv.includes("--notes") ? [...notesA, "--- reload ---", ...((await p.evaluate("window.__ccNotes || []")) as string[])] : undefined,
  }));
  void firstSynthEnd;
  await b.close();
})().catch((e) => { console.log(JSON.stringify({ error: String(e.message).split("\n")[0] })); process.exit(1); });
