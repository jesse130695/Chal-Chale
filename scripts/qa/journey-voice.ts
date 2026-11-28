// Journeys C and B by voice (recognizer stand-in delivers each sentence), in one browser session.
import { chromium } from "playwright";
(async () => {
  const base = process.argv[2];
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"] });
  await ctx.addInitScript({ content: `
    function FakeRec() {}
    FakeRec.prototype.start = function () { var self = this; var text = window.__sayNext || "";
      setTimeout(function () { if (text) { var r = [{ transcript: text, confidence: 0.92 }]; r.isFinal = true; self.onresult && self.onresult({ resultIndex: 0, results: [r] }); }
        window.__speechEnd = Date.now(); setTimeout(function () { self.onend && self.onend(); }, 250); }, 600); };
    FakeRec.prototype.stop = function () { var self = this; setTimeout(function () { self.onend && self.onend(); }, 50); };
    FakeRec.prototype.abort = function () {};
    Object.defineProperty(window, "SpeechRecognition", { value: FakeRec, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: FakeRec, configurable: true, writable: true });` });
  const p = await ctx.newPage();
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  const speak = async (text: string) => {
    await p.waitForTimeout(1500); // the session is saved 0.4 s after a turn; a reload sooner would lose it
    await p.goto(base + "/assistant", { waitUntil: "networkidle" });
    await p.evaluate((t) => { (window as unknown as { __sayNext: string }).__sayNext = t; }, text);
    const t0 = Date.now();
    await p.getByRole("button", { name: "Tap mic to speak" }).click();
    return t0;
  };
  // Journey C by voice
  await speak("Delhi se Varanasi, 20 December ko.");
  await p.getByText("Select Train & Pick Seats").waitFor({ timeout: 20000 });
  console.log("voice C: results ✓");
  // select by voice
  await speak("Haan, pehla wala.");
  await p.waitForURL("**/booking/summary", { timeout: 20000 }).catch(async (e) => {
    console.log("at", p.url(), "|", (await p.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 900));
    throw e;
  });
  console.log("voice C: 'pehla wala' → summary ✓");
  await p.getByRole("button", { name: /Confirm Demo Booking/ }).click(); await p.waitForURL("**/booking/confirmed", { timeout: 20000 });
  console.log("voice C: confirmed", (await p.getByRole("button", { name: /CC-DEMO-\d{4}/ }).innerText()).trim());
  // Journey B by voice
  await speak("Delhi–Varanasi, same as last time, 27 December");
  await p.waitForURL("**/booking/summary", { timeout: 20000 }); await p.waitForTimeout(600);
  const txt = await p.locator("main").innerText();
  console.log("voice B summary:", /Sunday, 27 Dec 2026/.test(txt) ? "27 Dec ✓" : "date ✗", /22436/.test(txt) ? "same train ✓" : "train ✗");
  console.log("page errors:", errs.length, errs.slice(0, 2));
  await b.close();
})().catch(async (e) => { console.error("FAILED:", e.message.split("\n")[0]); process.exit(1); });
