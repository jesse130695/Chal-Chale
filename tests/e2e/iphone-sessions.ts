// iPhone listening path, real spoken clips, many sessions in a row. The microphone is a controlled stream: each clip
// "is spoken" only when the app is listening (like a person who waits for the question). Clips are served by the
// test itself (not part of the app). Usage: npx tsx tests/e2e/iphone-sessions.ts <base> [clipDir]
import { chromium, webkit, devices } from "playwright";
import { readFileSync } from "fs";

const base = process.argv[2] ?? "http://localhost:3002";
const dir = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : "/tmp/aud";

(async () => {
  const engine = process.argv.find((a) => a.startsWith("--engine="))?.split("=")[1] ?? "chromium";
  const b = engine === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext(engine === "webkit" ? { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } : { userAgent: devices["iPhone 13"].userAgent, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route("**/__clip/*", (r) => r.fulfill({ body: readFileSync(`${dir}/${r.request().url().split("/").pop()}.raw`), contentType: "audio/wav" }));
  // plain-JS init script (functions passed from tsx carry helpers that do not exist in the page)
  await ctx.addInitScript({ content: `
    window.__name = function (f) { return f; };
    var ac = null, dest = null;
    function getAc() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); return ac; }
    window.__streams = 0;
    Object.defineProperty(MediaDevices.prototype, "getUserMedia", { configurable: true, writable: true, value: function () {
      window.__gumLog = (window.__gumLog || []).concat(["called"]);
      try { var c = getAc(); dest = c.createMediaStreamDestination(); window.__streams++; c.resume().catch(function () {}); window.__gumLog.push("ok"); return Promise.resolve(dest.stream); }
      catch (e) { window.__gumLog.push("err " + e); return Promise.reject(e); }
    } });
    window.__say = function (name) {
      var c = getAc();
      return fetch("/__clip/" + name).then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok, bad) { c.decodeAudioData(a, ok, bad); }); }).then(function (buf) {
        var s = c.createBufferSource(); s.buffer = buf; s.connect(dest); s.start();
        return new Promise(function (r) { s.onended = function () { r(Date.now()); }; });
      });
    };
  ` });


  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(base + "/assistant?debug=1", { waitUntil: "networkidle" });
  const notes = async () => (await p.evaluate("window.__ccNotes || []")) as string[];
  const waitListening = async (after: number) => p.waitForFunction((n) => ((window as unknown as { __ccNotes?: string[] }).__ccNotes || []).slice(n).some((x) => /iPhone mic: recording/.test(x)), after, { timeout: 15000 }).then(() => true).catch(() => false);
  const say = async (clip: string) => { const n = (await notes()).length; if (!(await waitListening(n - 3 < 0 ? 0 : n - 3))) return false; await p.waitForTimeout(400); await p.evaluate((c) => (window as unknown as { __say: (c: string) => Promise<number> }).__say(c), clip); return true; };
  const tap = async () => p.locator('[aria-label="Start listening"], [aria-label="Tap mic to speak"], [aria-label="Speak"]').first().click({ timeout: 8000 }).catch(async (e) => { console.log(JSON.stringify({ stuckAt: p.url(), gum: await p.evaluate("window.__gumLog"), out, labels: await p.$$eval("button[aria-label]", (bs) => bs.map((x) => x.getAttribute("aria-label"))), last: (await notes()).slice(-12) }, null, 1)); throw e; });
  const resultsFor = async (re: RegExp, since: number) => p.waitForFunction(([src, n]) => { const notes = ((window as unknown as { __ccNotes?: string[] }).__ccNotes || []).slice(n as number); return notes.some((x) => /train search|"understood"/.test(x)) && new RegExp(src as string).test(document.body.innerText); }, [re.source, since] as const, { timeout: 25000 }).then(() => true).catch(() => false);

  const out: Record<string, unknown> = {};
  const session = async (name: string, clips: string[], expect: RegExp) => {
    const since = (await notes()).length;
    const t0 = Date.now();
    await tap();
    for (const c of clips) { const ok = await say(c); if (!ok) { out[name] = { ok: false, why: `not listening for ${c}` }; return; } }
    const ok = await resultsFor(expect, since);
    const heard = (await notes()).slice(since).filter((x) => /transcribed/.test(x)).map((x) => x.replace(/^\d+ iPhone mic: /, ""));
    out[name] = { ok, s: Math.round((Date.now() - t0) / 100) / 10, heard, ...(ok ? {} : { url: p.url(), screen: (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300), notes: (await notes()).slice(since).filter((x) => !/preloaded/.test(x)).slice(-14) }) };
    await p.waitForTimeout(2500);
  };
  await session("1 route+question+परसों", ["a", "b"], /Varanasi|BSB/);
  await session("2 Agra kal", ["c"], /Agra|AGC/);
  await session("3 Jaipur kal", ["d"], /Jaipur|JP/);
  await session("4 Mumbai Pune", ["e"], /Pune|PUNE/);
  await session("5 Lucknow + question + कल", ["f", "g"], /Lucknow|LKO/);
  await session("6 Agra again", ["c"], /Agra|AGC/);
  const pass = Object.values(out).every((v) => (v as { ok: boolean }).ok) && errors.length === 0;
  console.log(JSON.stringify({ pass, sessions: out, micStreams: await p.evaluate("window.__streams"), errors }, null, 1));
  await b.close();
})();
