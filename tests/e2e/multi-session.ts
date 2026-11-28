// Several voice sessions in a row, like a traveller on an iPhone (WebKit, iPhone profile; or Chromium):
//   1 "Delhi se Varanasi ki train batao" → the date question within about a second → (pause 1.5 s) "kal" → results
//   2 mic tap again → "Delhi se Agra kal" → results
//   3 mic tap again → "दिल्ली से वाराणसी कल" → results
//   4 Home while a search is running → Voice Idle, silence, nothing navigates afterwards
// The stand-in recognizer behaves like iOS: interim words only, no end event, and (with --flaky) every new
// recognizer ends at once on its first start, before hearing anything.
import { chromium, webkit, devices } from "playwright";
const base = process.argv[2] ?? "http://localhost:3002";
const engine = process.argv.find((a) => a.startsWith("--engine="))?.split("=")[1] ?? "webkit";
const flaky = process.argv.includes("--flaky");
const gestureOnly = process.argv.includes("--gesture-only"); // a recognizer started outside a tap hears nothing
const [vw, vh] = (process.argv.find((a) => a.startsWith("--viewport="))?.split("=")[1] ?? "390x844").split("x").map(Number);

(async () => {
  const b = engine === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ ...(engine === "webkit" ? devices["iPhone 13"] : {}), viewport: { width: vw, height: vh } });
  await ctx.addInitScript({ content: `
    window.__m = { queue: [], starts: 0, spoken: [], lastEnd: 0, gum: 0 };
    var M = window.__m;
    if (window.speechSynthesis) speechSynthesis.speak = function (u) { M.spoken.push({ t: u.text, at: Date.now() }); M.speaking = true; var ms = Math.min(1800, 250 + u.text.length * 22); setTimeout(function () { u.onstart && u.onstart(new Event("start")); }, 20); setTimeout(function () { M.speaking = false; u.onend && u.onend(new Event("end")); }, ms); };
    var realGum = MediaDevices.prototype.getUserMedia;
    var fakeGum = function () { M.gum++; var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); };
    try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    var FLAKY = ${flaky};
    var GESTURE_ONLY = ${gestureOnly};
    M.tapAt = 0; // user activation lasts about 1 s after a tap, as in WebKit
    window.addEventListener("click", function () { M.tapAt = Date.now(); }, true);
    M.live = [];
    // the app's own voice reaches a running recognizer (echo), as on a phone speaker
    var origSpeak = speechSynthesis.speak;
    speechSynthesis.speak = function (u) { M.live.forEach(function (r) { r.hear(u.text, true); }); return origSpeak.call(speechSynthesis, u); };
    function R() { this.fresh = true; }
    R.prototype.hear = function (text, echo) {
      var s = this; var w = text.split(" "), i = 0; s.busy = true;
      var idx = s.all.length;
      clearInterval(s._iv);
      s._iv = setInterval(function () {
        i++;
        var r = [{ transcript: w.slice(0, i).join(" "), confidence: 0 }]; r.isFinal = false;
        if (!echo && s.item && s.item.alt && i >= w.length) r.push({ transcript: s.item.alt, confidence: 0 });
        var res = s.all.concat([r]);
        s.onresult && s.onresult({ resultIndex: idx, results: res });
        if (i >= w.length) {
          clearInterval(s._iv);
          if (!echo) M.lastEnd = Date.now();
          // a pause closes the result (it becomes final), like a continuous recognizer
          setTimeout(function () { r.isFinal = true; s.all.push(r); s.busy = false; }, 1200);
        }
      }, 200);
    };
    R.prototype.start = function () {
      var s = this; M.starts++; s.all = []; s.busy = false;
      s.deaf = GESTURE_ONLY && Date.now() - M.tapAt > 1000; // iPhone: started outside a tap → hears nothing
      if (FLAKY && s.fresh && M.starts % 2 === 1) { s.fresh = false; setTimeout(function () { s.onend && s.onend(new Event("end")); }, 120); return; }
      M.live.push(s);
      s._poll = setInterval(function () {
        if (s.busy || s.deaf || !M.queue.length || M.speaking) return;
        // the traveller answers once the app is listening (not over its spoken line)
        var nn = window.__ccNotes || []; var lastMic = ""; for (var j = nn.length - 1; j >= 0; j--) { if (nn[j].indexOf("microphone listening") >= 0 || nn[j].indexOf("kept open between") >= 0 || nn[j].indexOf("started in the tap") >= 0) { lastMic = nn[j]; break; } }
        if (lastMic && lastMic.indexOf("microphone listening") < 0) return;
        var item = M.queue[0];
        if (!item.readyAt) { item.readyAt = Date.now() + item.d; return; }
        if (Date.now() < item.readyAt) return;
        M.queue.shift(); s.item = item; s.hear(item.t, false);
      }, 50);
    };
    var stopIt = function () { clearInterval(this._iv); clearInterval(this._poll); var me = this; M.live = M.live.filter(function (x) { return x !== me; }); };
    R.prototype.stop = stopIt; R.prototype.abort = stopIt;
    Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
  ` });
  const p = await ctx.newPage();
  const errs: string[] = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const results: Record<string, unknown> = {};
  const say = (t: string, delay = 300, alt = "") => p.evaluate(`window.__m.queue.push({ t: ${JSON.stringify(t)}, d: ${delay}, alt: ${JSON.stringify(alt)} });`);
  const lastEnd = () => p.evaluate("window.__m.lastEnd") as Promise<number>;
  const waitResults = async (n: number) => {
    const ok = await p.waitForFunction((k) => document.querySelectorAll("main").length && (document.body.innerText.match(/Select Train & Pick Seats/g) || []).length >= 1 && location.pathname === "/chat" && (window as unknown as { __m: { lastEnd: number } }).__m.lastEnd > k, n, { timeout: 15000 }).then(() => true).catch(() => false);
    return ok;
  };
  const micTap = async () => {
    const btn = p.locator('[aria-label="Start listening"], [aria-label="Tap mic to speak"], [aria-label="Speak"]').first();
    await btn.click({ timeout: 8000 }).catch(async (e) => {
      console.log(JSON.stringify({ stuck: true, notes: await p.evaluate("window.__ccNotes || []").catch(() => []), starts: await p.evaluate("window.__m.starts"), url: p.url(), screen: (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400), ...results }));
      throw e;
    });
  };
  await p.goto(base + "/assistant", { waitUntil: "networkidle" });

  // 1 route without a date → question → answer after a pause → results
  await say("Delhi se Varanasi ki train batao");
  await say("kal", 1500); // the traveller takes 1.5 s to answer the question
  await micTap();
  await p.waitForFunction("window.__m.lastEnd > 0", null, { timeout: 15000 });
  const end1 = await lastEnd();
  const qAt = await p.waitForFunction("(function () { var n = (window.__ccNotes || []).find(function (x) { return x.indexOf('ask_date') >= 0 && x.indexOf('requested') >= 0; }); return n ? Math.round(Number(n.split(' ')[0]) + performance.timeOrigin) : 0; })()", null, { timeout: 8000 }).then((h) => h.jsonValue() as Promise<number>).catch(() => 0);
  results.s1_questionMsAfterSpeechEnd = qAt ? qAt - end1 : null;
  results.s1_question = Boolean(qAt);
  await p.waitForFunction("window.__m.lastEnd > " + end1, null, { timeout: 15000 }).catch(() => undefined);
  const end1b = await lastEnd();
  results.s1_answerHeard = end1b > end1;
  results.s1_results = await waitResults(end1b - 1);
  results.s1_answerToResultsMs = results.s1_results ? Date.now() - end1b : null;
  results.s1_recoveryShown = /\/assistant\/recovery/.test(p.url());

  // 2 a new search by voice
  await p.waitForTimeout(2500); // results brief
  await say("Delhi se Agra kal");
  await micTap();
  await p.waitForFunction("window.__m.lastEnd > " + end1b, null, { timeout: 15000 }).catch(() => undefined);
  const end2 = await lastEnd();
  results.s2_heard = end2 > end1b;
  results.s2_results = await waitResults(end2 - 1);
  results.s2_ms = results.s2_results ? Date.now() - end2 : null;
  results.s2_route = (await p.locator("main").innerText().catch(() => "")).match(/Agra|AGC/) ? "Agra" : "?";

  // 3 once more, Hindi script
  await p.waitForTimeout(2500);
  await say("दिल्ली से वाराणसी कल");
  await micTap();
  await p.waitForFunction("window.__m.lastEnd > " + end2, null, { timeout: 15000 }).catch(() => undefined);
  const end3 = await lastEnd();
  results.s3_heard = end3 > end2;
  results.s3_results = await waitResults(end3 - 1);
  results.s3_ms = results.s3_results ? Date.now() - end3 : null;

  // 4 a new route with no date, after a search that had one: asked "Kab jaana hai?" again (no old date reused)
  await p.waitForTimeout(2500);
  const asksBefore = (await p.evaluate("(window.__ccNotes || []).filter(function (x) { return x.indexOf('ask_date') >= 0 && x.indexOf('requested') >= 0; }).length")) as number;
  await say("Delhi se Varanasi jana hai");
  await say("parso", 1200);
  await micTap();
  await p.waitForFunction("window.__m.lastEnd > " + end3, null, { timeout: 15000 }).catch(() => undefined);
  const end4 = await lastEnd();
  const asked = await p.waitForFunction("(window.__ccNotes || []).filter(function (x) { return x.indexOf('ask_date') >= 0 && x.indexOf('requested') >= 0; }).length > " + asksBefore, null, { timeout: 6000 }).then(() => true).catch(() => false);
  results.s4_askedDateAgain = asked;
  await p.waitForFunction("window.__m.lastEnd > " + end4, null, { timeout: 15000 }).catch(() => undefined);
  const end4b = await lastEnd();
  results.s4_results = await waitResults(end4b - 1);
  results.s4_date = /30 Nov|Mon, 30/.test(await p.locator("main").innerText().catch(() => ""));

  // 4b the recording's case: "दिल्ली से वसी के लिए ट्रेन बताओ" with a misleading recognizer alternative (Vadodara),
  // after a search that had a date → "Varanasi?" → हाँ → "Kab jaana hai?" → कल → Varanasi results
  await p.waitForTimeout(2500);
  const notesBefore = ((await p.evaluate("(window.__ccNotes || []).length")) as number);
  await say("दिल्ली से वसी के लिए ट्रेन बताओ", 300, "दिल्ली से वडोदरा के लिए ट्रेन बताओ");
  await say("हाँ", 900);
  await say("कल", 900);
  await micTap();
  const pre4b = end4b;
  const doneB = await p.waitForFunction("window.__m.queue.length === 0 && window.__m.lastEnd > " + pre4b, null, { timeout: 25000 }).then(() => true).catch(() => false);
  const e4b = await lastEnd();
  results.s4b_allAnswersHeard = doneB;
  results.s4b_results = await waitResults(e4b - 1);
  const text4b = await p.locator("main").innerText().catch(() => "");
  results.s4b_varanasi = /Varanasi|BSB/.test(text4b) && !/Vadodara|BRC/.test(text4b.slice(-1500));
  const newNotes = ((await p.evaluate("(window.__ccNotes || []).slice(" + notesBefore + ")")) as string[]).join(" | ");
  results.s4b_askedConfirm = /Varanasi\?/.test(text4b) || /requested/.test(newNotes);
  results.s4b_askedDate = /ask_date[^|]*requested/.test(newNotes);
  const end4c = e4b;

  // 5–8 more sessions in a row: every one must hear and answer
  let prev = end4c;
  const more: (number | null)[] = [];
  for (const t of ["Delhi se Jaipur kal", "Delhi se Lucknow kal", "Mumbai se Pune kal", "दिल्ली से आगरा कल"]) {
    await p.waitForTimeout(2200);
    await say(t);
    await micTap();
    await p.waitForFunction("window.__m.lastEnd > " + prev, null, { timeout: 15000 }).catch(() => undefined);
    const e = await lastEnd();
    const ok = e > prev && (await waitResults(e - 1));
    more.push(ok ? Date.now() - e : null);
    prev = e;
  }
  results.s5to8_ms = more;

  // 9 Home in the middle of a session: stops at once
  await p.waitForTimeout(1500);
  await say("Delhi se Lucknow kal", 300);
  await micTap();
  await p.waitForTimeout(900); // still speaking
  const spokenBefore = ((await p.evaluate("(window.__ccNotes || []).filter(function (n) { return /requested/.test(n); })")) as unknown[]).length;
  await p.getByRole("button", { name: "Home" }).first().click();
  const homeAt = Date.now();
  await p.waitForURL("**/assistant", { timeout: 3000 }).catch(() => undefined);
  results.home_ms = Date.now() - homeAt;
  await p.waitForTimeout(4000);
  results.home_stayed = new URL(p.url()).pathname === "/assistant";
  results.home_silent = ((await p.evaluate("(window.__ccNotes || []).filter(function (n) { return /requested/.test(n); })")) as unknown[]).length === spokenBefore;
  results.recognizerStarts = await p.evaluate("window.__m.starts");
  results.separateMicStreams = await p.evaluate("window.__m.gum");
  results.pageErrors = errs;
  const pass = results.s1_question && (results.s1_questionMsAfterSpeechEnd as number) <= 1500 && results.s1_results && !results.s1_recoveryShown && results.s2_results && results.s3_results && results.s4_askedDateAgain && results.s4_results && results.s4b_results && results.s4b_varanasi && results.s4b_askedDate && more.every((x) => x !== null) && results.home_stayed && results.home_silent && !errs.length;
  console.log(JSON.stringify({ engine, viewport: `${vw}x${vh}`, flaky, gestureOnly, pass: Boolean(pass), ...results }));
  await b.close();
  process.exit(pass ? 0 : 1);
})();
