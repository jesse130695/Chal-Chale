// iOS-style voice test (Playwright WebKit, iPhone viewport). The stand-in recognizer behaves like iOS WebKit:
// interim results word by word, then silence and NO end event. A second start() (listening again after a reply)
// returns an "echo" of the app's own voice, so self-transcription would be caught.
// Usage: npx tsx tests/e2e/ios-voice.ts <baseUrl> "<sentence>" [--tap-done-after=ms] [--engine=webkit|chromium] [--viewport=390x844]
import { chromium, webkit, devices } from "playwright";
const base = process.argv[2];
const sentence = process.argv[3];
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const tapDoneAfter = Number(arg("tap-done-after") ?? 0);
const engine = arg("engine") ?? "webkit";
const [vw, vh] = (arg("viewport") ?? "390x844").split("x").map(Number);
const answer = arg("answer") ?? ""; // reply to a follow-up question (second listening session)

(async () => {
  const b = engine === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ ...(engine === "webkit" ? devices["iPhone 13"] : {}), viewport: { width: vw, height: vh } });
  await ctx.addInitScript({ content: `
    window.__t = { starts: 0, lastWordAt: 0 };
    // when the processing state first shows (after the words end)
    new MutationObserver(function () {
      if (!window.__t.speechEndAt || window.__t.procAt) return;
      var txt = document.body ? document.body.innerText : "";
      if (/Processing…|Understanding your journey|Select Train & Pick Seats/.test(txt)) window.__t.procAt = Date.now();
    }).observe(document, { subtree: true, childList: true, characterData: true });
    // silent microphone stream (no hardware in the test browser)
    var fakeGum = function () {
      var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var o = c.createOscillator(); var g = c.createGain(); g.gain.value = 0;
      var d = c.createMediaStreamDestination(); o.connect(g); g.connect(d); o.start(); window.__t.gum = true; return Promise.resolve(d.stream);
    };
    try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    try { Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    var SENTENCE = ${JSON.stringify(sentence)}; var ANSWER = ${JSON.stringify(answer)};
    function IosRec() { this.lang = "hi-IN"; }
    IosRec.prototype.start = function () {
      var self = this; window.__t.starts++; window.__t.langs = (window.__t.langs || []).concat(this.lang);
      var n = window.__t.starts;
      var text = n === 1 ? SENTENCE : n === 2 && ANSWER ? ANSWER : SENTENCE ? "ECHO OF THE APP VOICE" : "";
      var isEcho = !(n === 1 || (n === 2 && ANSWER));
      if (!text) { window.__t.speechEndAt = Date.now(); return; } // silence: nothing is ever heard
      var words = text.split(" "); var i = 0;
      self._iv = setInterval(function () {
        i++;
        var partial = words.slice(0, i).join(" ");
        var r = [{ transcript: partial, confidence: 0 }]; r.isFinal = false; // iOS: interim only, confidence 0
        self.onresult && self.onresult({ resultIndex: 0, results: [r] });
        window.__t.lastWordAt = Date.now();
        if (i >= words.length) { clearInterval(self._iv); window.__t.speechEndAt = Date.now(); if (isEcho) window.__t.echoHeard = true; if (n === 2 && ANSWER) window.__t.answerEndAt = Date.now(); }
        // then silence, and no onend: iOS keeps the session open
      }, 220);
    };
    IosRec.prototype.stop = function () { var self = this; clearInterval(self._iv); window.__t.stoppedAt = Date.now(); setTimeout(function () { self.onend && self.onend(); }, 120); };
    IosRec.prototype.abort = function () { clearInterval(this._iv); window.__t.stoppedAt = Date.now(); };
    Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: IosRec, configurable: true, writable: true });
  ` });
  const p = await ctx.newPage();
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  const req: { at: number; what: string }[] = [];
  p.on("request", (r) => { const u = r.url(); if (/\/api\/(understand|trains)/.test(u)) req.push({ at: Date.now(), what: u.split("/api/")[1] }); });
  const debug = process.argv.includes("--debug");
  await p.goto(base + "/assistant" + (debug ? "?debug=1" : ""), { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Tap mic to speak" }).click();
  const tapAt = Date.now();
  await p.waitForURL("**/assistant/listening", { timeout: 5000 });
  await p.waitForFunction(() => (window as any).__t.starts >= 1, null, { timeout: 15000 });
  const listenStartMs = Date.now() - tapAt;
  // Screen 3 must fit: no page scroll, header and the pause/mic/done bar fully on screen, targets ≥ 44 px
  const layout = await p.evaluate(`(() => {
    var m = document.querySelector("main"); var H = window.innerHeight;
    function box(sel) { var e = document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }
    var header = box("header"), done = box('[aria-label="Done"]'), pause = box('[aria-label="Pause listening"]');
    var small = Array.prototype.slice.call(document.querySelectorAll("main button")).map(function (b) { return b.getBoundingClientRect(); })
      .filter(function (r) { return r.width > 0 && (r.width < 44 || r.height < 44); }).length;
    small = Array.prototype.slice.call(document.querySelectorAll("main button, header button")).filter(function (b) {
      var r = b.getBoundingClientRect(), a = getComputedStyle(b, "::after");
      var w = Math.max(r.width, parseFloat(a.width) || 0), h = Math.max(r.height, parseFloat(a.height) || 0);
      return r.width > 0 && (w < 44 || h < 44);
    }).length;
    return {
      noScroll: (m ? m.scrollHeight <= m.clientHeight + 1 : true) && document.documentElement.scrollHeight <= H + 1,
      headerVisible: !!(header && header.top >= 0 && header.bottom <= H),
      controlsVisible: !!(done && pause && done.bottom <= H && pause.bottom <= H && done.top >= 0),
      smallTargets: small
    };
  })()`) as { noScroll: boolean; headerVisible: boolean; controlsVisible: boolean; smallTargets: number };
  const fitsWithoutScroll = layout.noScroll && layout.headerVisible && layout.controlsVisible;
  // wait until the sentence has been "spoken"
  await p.waitForFunction("window.__t.speechEndAt", null, { timeout: 20000 });
  const speechEnd = await p.evaluate(() => (window as any).__t.speechEndAt as number);
  let doneTappedAt = 0;
  if (tapDoneAfter) {
    await p.waitForTimeout(tapDoneAfter);
    doneTappedAt = Date.now();
    await p.evaluate(`document.querySelector('[aria-label="Done"]').click()`).catch(() => undefined);
  }
  const outcome = await Promise.race([
    p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 25000 }).then(() => "RESULTS"),
    p.getByText(/No trains match/).first().waitFor({ timeout: 25000 }).then(() => "NO_TRAINS"),
    p.waitForURL("**/assistant/recovery", { timeout: 25000 }).then(() => "RECOVERY"),
  ]).catch(() => "STUCK");
  const resultsAt = Date.now();
  const stuckScreen = outcome === "STUCK" ? `${p.url()} | ${(await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 500)}` : undefined;
  await p.waitForTimeout(2500); // watch for listening again / self-transcription after the reply
  const t = await p.evaluate(() => (window as any).__t);
  const debugPanel = debug ? (await p.getByRole("status").filter({ hasText: "debug" }).innerText().catch(() => "")).replace(/\n/g, " | ") : undefined;
  // submitted = the turn starts (its understanding request); a train search may already have started while speaking
  // submitted = the app ended listening by itself (or sent the words for understanding, whichever came first)
  const understandAt = req.find((r) => r.at >= speechEnd && r.what.startsWith("understand"))?.at ?? 0;
  const submitAt = [understandAt, t.stoppedAt ?? 0].filter((x) => x >= speechEnd).sort((a, b) => a - b)[0] ?? 0;
  const chat = outcome === "RESULTS" ? await p.locator("main").innerText() : "";
  const n = [...chat.matchAll(/Found (\d+) direct/g)].map((m) => m[1]);
  // one results object: the count in the intro, the voice brief and the list agree; the route chip and card stations
  const brief = chat.split("AI VOICE BRIEF")[1]?.match(/(\d+)\s*(?:trains|ट्रेन)/i)?.[1] ?? null;
  const more = Number(chat.match(/Show more trains \((\d+)\)/)?.[1] ?? 0);
  const cards = (chat.match(/per passenger/g) ?? []).length;
  const routeChip = chat.match(/[^\n]*\(all\)[^\n]*→[^\n]*/)?.[0] ?? null;
  const consistency = outcome === "RESULTS" ? { intro: n[0], brief, listed: cards + more, routeChip, sameCount: brief === n[0] && String(cards + more) === n[0] } : null;
  const userMsgs = await p.locator(".anim-bubble.flex-col").allInnerTexts().catch(() => []);
  console.log(JSON.stringify({
    engine, viewport: `${vw}x${vh}`, sentence, outcome,
    submitMsAfterSpeechEnd: submitAt ? submitAt - speechEnd : null,
    processingMsAfterSpeechEnd: t.procAt ? t.procAt - speechEnd : null,
    submitMsAfterDoneTap: doneTappedAt && submitAt ? submitAt - doneTappedAt : null,
    resultsMsAfterSpeechEnd: outcome === "RESULTS" ? resultsAt - speechEnd : null,
    outcomeMsAfterSpeechEnd: outcome !== "STUCK" ? resultsAt - speechEnd : null,
    recognizerStoppedMsAfterSpeechEnd: t.stoppedAt ? t.stoppedAt - speechEnd : null,
    answerToResultsMs: t.answerEndAt && outcome === "RESULTS" ? resultsAt - t.answerEndAt : null,
    recognizerStarts: t.starts, echoTranscribed: Boolean(t.echoHeard), langs: t.langs,
    foundCounts: n, userMessages: userMsgs.map((x: string) => x.split("\n")[0]),
    voiceScreenFitsWithoutScroll: fitsWithoutScroll, layout, listenStartMsAfterTap: listenStartMs, spokeFirst: t.starts >= 1, pageErrors: errs.length, stuckScreen, consistency, debugPanel,
  }));
  await b.close();
})();
