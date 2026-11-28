// Times the real voice flow in a browser. A stand-in SpeechRecognition delivers the given sentence as if spoken
// (headless Chrome has no microphone); everything after that (understanding, search, navigation) is the real app.
// Usage: npx tsx scripts/qa/voice-timing.ts <baseUrl> "<sentence>" [typed]
import { chromium } from "playwright";
const base = process.argv[2]; const sentence = process.argv[3]; const typed = process.argv[4] === "typed";
(async () => {
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"] });
  const conf = Number(process.env.FAKE_CONF ?? "0.92");
  await ctx.addInitScript({ content: `
    window.__recLangs = [];
    function FakeRec() { this.lang = "hi-IN"; this.onresult = null; this.onend = null; this.onerror = null; }
    FakeRec.prototype.start = function () {
      var self = this; window.__recLangs.push(this.lang);
      var text = window.__sayNext !== undefined ? window.__sayNext : ${JSON.stringify(sentence)};
      setTimeout(function () {
        if (text) {
          var r = [{ transcript: text, confidence: ${conf} }]; r.isFinal = true;
          self.onresult && self.onresult({ resultIndex: 0, results: [r] });
        }
        window.__speechEnd = performance.now();
        setTimeout(function () { self.onend && self.onend(); }, 250);
      }, 700);
    };
    FakeRec.prototype.stop = function () { var self = this; setTimeout(function () { self.onend && self.onend(); }, 50); };
    FakeRec.prototype.abort = function () {};
    Object.defineProperty(window, "SpeechRecognition", { value: FakeRec, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: FakeRec, configurable: true, writable: true });
  ` });
  const p = await ctx.newPage();
  const t0 = Date.now();
  const log: string[] = [];
  const mark = (s: string) => log.push(`${String(Date.now() - t0).padStart(5)} ms  ${s}`);
  p.on("request", (r) => { const u = r.url(); if (u.includes("/api/") && !u.includes("/api/session")) { mark(`→ ${u.split("/api/")[1].split("?")[0]}`); r.timing(); } });
  p.on("requestfinished", async (r) => { const u = r.url(); if (u.includes("/api/") && !u.includes("/api/session")) { const res = await r.response(); mark(`← ${u.split("/api/")[1].split("?")[0]} ${res?.status()}`); } });
  p.on("framenavigated", (f) => { if (f === p.mainFrame()) mark(`screen ${new URL(f.url()).pathname}`); });
  p.on("pageerror", (e) => mark(`PAGE ERROR ${e.message}`));
  await p.goto(base + (typed ? "/chat" : "/assistant"), { waitUntil: "networkidle" });
  log.length = 0;
  const start = Date.now();
  if (typed) {
    await p.getByLabel("Type your request").fill(sentence);
    await p.getByLabel("Send").click();
    mark("typed + sent (t=0 for typed)");
  } else {
    await p.getByRole("button", { name: "Tap mic to speak" }).click();
  }
  let speechEndAt = 0;
  if (!typed) await p.waitForFunction(() => (window as unknown as { __speechEnd?: number }).__speechEnd, null, { timeout: 15000 });
  if (process.env.SHOT_AT) { await p.waitForTimeout(Number(process.env.SHOT_AT)); await p.screenshot({ path: "/tmp/at-ms.png" }); }
  const firstLine = p.getByText(/Ek second|एक सेकंड|One moment/).first().waitFor({ timeout: 15000 }).then(() => Date.now()).catch(() => 0);
  const outcome = await Promise.race([
    p.getByText(/Select Train & Pick Seats/).first().waitFor({ timeout: 20000 }).then(() => "RESULTS"),
    p.getByText(/Kahan se chalna hai|Kaunsi date|Where from\?|Which date\?|कहाँ से|कौन सी तारीख/).first().waitFor({ timeout: 20000 }).then(() => "QUESTION ASKED"),
    p.waitForURL("**/assistant/recovery", { timeout: 20000 }).then(() => "RECOVERY"),
  ]).catch(() => "STUCK (nothing within 20 s)");
  if (!typed) {
    const se = await p.evaluate(() => (window as unknown as { __speechEnd?: number }).__speechEnd ?? 0);
    const navStart = await p.evaluate(() => performance.timeOrigin);
    speechEndAt = navStart + se;
  }
  const ref = speechEndAt || start;
  const firstVisible = await p.evaluate(() => (window as unknown as { __firstUnderstood?: number }).__firstUnderstood ?? 0);
  console.log(log.join("\n"));
  const doneAt = Date.now();
  const fl = await firstLine;
  console.log(`OUTCOME: ${outcome} at ${doneAt - ref} ms after ${typed ? "send" : "speech end"}${fl ? ` | "understood" line at ${fl - ref} ms` : ""}`);
  if (firstVisible) console.log(`first "understood" line visible at ${Math.round(performance.timeOrigin ? firstVisible : 0)}`);
  console.log("recognition langs:", await p.evaluate(() => (window as unknown as { __recLangs?: string[] }).__recLangs ?? []));
  const hdr = await p.locator("main").innerText();
  console.log("on screen:", hdr.replace(/\s+/g, " ").slice(0, 220));
  await b.close();
})();
