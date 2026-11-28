// Real spoken audio (Gemini voice clips) through a fake microphone, with an iPhone user agent, so the app uses its
// iPhone listening path (records from the open mic stream, /api/transcribe). One tap only:
//   tap → "दिल्ली से वाराणसी की ट्रेन बताओ" → app asks the date → "परसों" (no second tap) → Varanasi results.
// Usage: npx tsx tests/e2e/iphone-real-audio.ts <base> <conversation.wav>
import { chromium, devices } from "playwright";

const base = process.argv[2] ?? "http://localhost:3002";
const wav = process.argv[3] ?? "/tmp/aud/conv.wav";

(async () => {
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--autoplay-policy=no-user-gesture-required"] });
  const iphone = devices["iPhone 13"];
  const ctx = await b.newContext({ userAgent: iphone.userAgent, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, permissions: ["microphone"] });
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(base + "/assistant?debug=1", { waitUntil: "networkidle" });
  const t0 = Date.now();
  await p.locator('[aria-label="Start listening"], [aria-label="Tap mic to speak"], [aria-label="Speak"]').first().click();
  // wait for Varanasi results (no further taps)
  const ok = await p.waitForFunction(() => /train search/.test(((window as unknown as { __ccNotes?: string[] }).__ccNotes || []).join(" ")) && /Express|Rajdhani|Vande|Shatabdi/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true).catch(() => false);
  const notes = (await p.evaluate("window.__ccNotes || []")) as string[];
  const text = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  const users = (await p.evaluate("JSON.stringify((window.__ccState && window.__ccState.messages || []).filter(function(m){return m.role==='user'}).map(function(m){return m.text}))").catch(() => "[]")) as string;
  console.log(JSON.stringify({
    pass: ok && /Varanasi|BSB/.test(text) && notes.some((n) => /ask_date.*requested/.test(n)),
    resultsShown: ok,
    askedDate: notes.some((n) => /ask_date.*requested/.test(n)),
    varanasi: /Varanasi|BSB/.test(text),
    secondsFromTap: Math.round((Date.now() - t0) / 100) / 10,
    users,
    url: p.url(),
    iphoneNotes: notes.filter((n) => /iPhone mic|ask_date|train search|microphone/.test(n)),
    errors,
  }, null, 1));
  await b.close();
})();
