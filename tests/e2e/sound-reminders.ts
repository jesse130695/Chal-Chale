// Sound reminders (WebKit + Chromium, 375×667, 390×844, 430×932; iPhone, Android and desktop browsers):
// 1 first-use hint on the first mic tap: platform text, once per session, gone after 5 s or a tap, covers nothing
// 2 Test sound in the language and voice sheet speaks "Namaste, main Chal Chale hoon" inside the tap
// 3 banner when speech fails (speechSynthesis error): shown, covers nothing, the flow still reaches results
// 4 "Voice off" near the mic bar when spoken replies are off (Screens 2, 3, 4); a tap turns them on
import { chromium, webkit, devices, type Page } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3002";
const only = process.argv[3];

const init = (failSpeech: boolean, words: string) => `
  window.__s = { spoken: [], inTap: false };
  window.addEventListener("click", function () { window.__s.inTap = true; }, true);
  window.addEventListener("click", function () { window.__s.inTap = false; }, false);
  if (window.speechSynthesis) {
    speechSynthesis.speak = function (u) {
      window.__s.spoken.push({ text: u.text, volume: u.volume, inTap: window.__s.inTap });
      if (${failSpeech} && u.volume > 0) { setTimeout(function () { var e = new Event("error"); e.error = "not-allowed"; u.onerror && u.onerror(e); }, 30); return; }
      setTimeout(function () { u.onstart && u.onstart(new Event("start")); }, 20);
      setTimeout(function () { u.onend && u.onend(new Event("end")); }, 300 + u.text.length * 20);
    };
    speechSynthesis.cancel = function () {};
  }
  var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var o = c.createOscillator(); var g = c.createGain(); g.gain.value = 0; var d = c.createMediaStreamDestination(); o.connect(g); g.connect(d); o.start();
    // iPhone records the stream (no browser recognizer): a short burst of "speech" once the first line has played
    if (SAID) { var t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0.4, t + 2.6); g.gain.setValueAtTime(0, t + 3.8); }
    return Promise.resolve(d.stream); };
  var SAID = ${JSON.stringify(words)};
  var realFetch = window.fetch;
  window.fetch = function (u, o) { if (String(u).indexOf("/api/transcribe") >= 0) { var x = SAID; SAID = ""; return Promise.resolve(new Response(JSON.stringify({ text: x }), { headers: { "content-type": "application/json" } })); } return realFetch.apply(this, arguments); };
  try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
  var WORDS = ${JSON.stringify(words)};
  function R() {} R.prototype.start = function () { var s = this; var w = WORDS ? WORDS.split(" ") : [], i = 0; if (!w.length) return; WORDS = ""; setTimeout(function () { s._iv = setInterval(function () { i++; var r = [{ transcript: w.slice(0, i).join(" "), confidence: 0 }]; r.isFinal = false; s.onresult && s.onresult({ resultIndex: 0, results: [r] }); if (i >= w.length) clearInterval(s._iv); }, 200); }, 2500); };
  R.prototype.stop = function () { clearInterval(this._iv); }; R.prototype.abort = function () { clearInterval(this._iv); };
  Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
  Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
`;

// overlap of an element (visual box, and its 44 px tap area) with every control, the orb, the transcript and the header
const overlap = (sel: string) => `(() => {
  var el = document.querySelector('${sel}'); if (!el) return { found: false };
  var scope = el.closest('[role=dialog]') || document; // inside a sheet only the sheet's own controls count
  var r = el.getBoundingClientRect();
  var tap = { l: r.left + r.width / 2 - Math.max(r.width, 44) / 2, r: r.left + r.width / 2 + Math.max(r.width, 44) / 2, t: r.top + r.height / 2 - Math.max(r.height, 44) / 2, b: r.top + r.height / 2 + Math.max(r.height, 44) / 2 };
  var hits = [];
  (scope === document ? document : scope).querySelectorAll((scope === document ? '' : '') + '.phone header, .phone button, .phone a[href], .phone input, .phone textarea, .phone [data-orb], .phone section, .phone nav').forEach(function (e) {
    if (el.contains(e) || e.contains(el)) return;
    var q = e.getBoundingClientRect(); if (!q.width || !q.height) return;
    if (scope !== document && q.height >= window.innerHeight * 0.5 && e.getAttribute('aria-label') === 'Close') return; // the sheet's backdrop
    // what is actually visible of it: clipped by every scrolling or clipping container around it
    q = { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
    for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) { var st = getComputedStyle(a); if (/(auto|scroll|hidden)/.test(st.overflowY + st.overflowX)) { var ar = a.getBoundingClientRect(); q.left = Math.max(q.left, ar.left); q.right = Math.min(q.right, ar.right); q.top = Math.max(q.top, ar.top); q.bottom = Math.min(q.bottom, ar.bottom); } }
    if (q.right - q.left < 1 || q.bottom - q.top < 1) return;
    var vis = q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
    var hit = q.left < tap.r && q.right > tap.l && q.top < tap.b && q.bottom > tap.t;
    if (vis || hit) hits.push((e.getAttribute('aria-label') || e.getAttribute('data-orb') && 'orb' || e.tagName + ' ' + (e.textContent || '').trim().slice(0, 18)) + (vis ? '' : ' (tap area)'));
  });
  return { found: true, hits: hits, onScreen: r.top >= 0 && r.bottom <= window.innerHeight + 1, text: el.textContent };
})()`;

let bad = 0;
const fail = (m: string) => { bad++; console.log("FAIL " + m); };
const ok = (m: string) => console.log("ok   " + m);

async function check(p: Page, tag: string, sel: string, what: string) {
  const r = (await p.evaluate(overlap(sel))) as { found: boolean; hits?: string[]; onScreen?: boolean; text?: string };
  if (!r.found) return fail(`${tag} ${what}: not shown`);
  if (r.hits!.length || !r.onScreen) return fail(`${tag} ${what}: overlaps ${JSON.stringify(r.hits)} onScreen=${r.onScreen}`);
  ok(`${tag} ${what}`);
  return r.text;
}

(async () => {
  const runs: { engine: "webkit" | "chromium"; device: string }[] = [
    { engine: "webkit", device: "iPhone 13" },
    { engine: "chromium", device: "Pixel 7" },
    { engine: "chromium", device: "desktop" },
  ];
  // DEVICE=iphone|android|desktop runs one browser profile (each suite then stays well under 5 minutes)
  const pick = process.env.DEVICE;
  for (const run of runs.filter((r) => !pick || (pick === "iphone" ? r.device === "iPhone 13" : pick === "android" ? r.device === "Pixel 7" : r.device === "desktop"))) {
    const b = run.engine === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
    for (const [w, h] of [[375, 667], [390, 844], [430, 932]]) {
      const tag = `${run.engine}/${run.device} ${w}x${h}`;
      const profile = run.device === "desktop" ? {} : devices[run.device];
      const expect = run.device === "iPhone 13" ? /silent switch/ : run.device === "Pixel 7" ? /Do Not Disturb/ : /speaker ya headphone/;

      if (!only || only === "hint") {
        // 1. first-use hint
        const ctx = await b.newContext({ ...profile, viewport: { width: w, height: h } });
        await ctx.addInitScript({ content: init(false, "") });
        const p = await ctx.newPage();
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Tap mic to speak" }).click();
        await p.waitForURL("**/assistant/listening");
        await p.waitForTimeout(400);
        const text = await check(p, tag, '[data-sound="hint"]', "first-use hint");
        if (text && !expect.test(text)) fail(`${tag} hint text not for this device: ${text}`);
        if (text && !/^Awaaz sunne ke liye volume on rakhein\./.test(text)) fail(`${tag} hint not in Hinglish: ${text}`);
        await p.waitForTimeout(5000);
        if (await p.locator('[data-sound="hint"]').count()) fail(`${tag} hint still shown after 5 s`); else ok(`${tag} hint gone after 5 s`);
        // once per session
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Tap mic to speak" }).click();
        await p.waitForTimeout(600);
        if (await p.locator('[data-sound="hint"]').count()) fail(`${tag} hint shown twice in a session`); else ok(`${tag} hint once per session`);
        await ctx.close();

        // tap to close, English text
        const ctx2 = await b.newContext({ ...profile, viewport: { width: w, height: h } });
        await ctx2.addInitScript({ content: init(false, "") });
        const p2 = await ctx2.newPage();
        await p2.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p2.getByRole("button", { name: "Language and voice settings" }).click();
        await p2.getByRole("button", { name: "English", exact: true }).click();
        await p2.keyboard.press("Escape");
        await p2.locator('[aria-label="Close"]').first().click().catch(() => undefined);
        await p2.waitForTimeout(300);
        await p2.getByRole("button", { name: "Tap mic to speak" }).click();
        await p2.waitForTimeout(400);
        const en = await p2.locator('[data-sound="hint"]').textContent().catch(() => null);
        if (!en || !/^Turn your volume up to hear Chal Chale\./.test(en)) fail(`${tag} English hint missing: ${en}`); else ok(`${tag} English hint`);
        await p2.locator('[data-sound="hint"]').click().catch(() => undefined);
        await p2.waitForTimeout(200);
        if (await p2.locator('[data-sound="hint"]').count()) fail(`${tag} hint not closed by a tap`); else ok(`${tag} hint closes on tap`);
        await ctx2.close();
      }

      if (!only || only === "test") {
        // 2. Test sound
        const ctx = await b.newContext({ ...profile, viewport: { width: w, height: h } });
        await ctx.addInitScript({ content: init(false, "") });
        const p = await ctx.newPage();
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Language and voice settings" }).click();
        await p.getByRole("button", { name: "Test sound" }).click();
        await p.waitForTimeout(300);
        const spoken = (await p.evaluate("window.__s.spoken")) as { text: string; volume: number; inTap: boolean }[];
        const t = spoken.find((x) => /Namaste, main Chal Chale hoon/.test(x.text));
        if (!t) fail(`${tag} Test sound did not speak`); else if (!t.inTap) fail(`${tag} Test sound not started inside the tap`); else ok(`${tag} Test sound speaks inside the tap`);
        if (!(await p.getByText("Can't hear this? Check your volume and silent mode.").count())) fail(`${tag} Test sound help line missing`);
        const sheetOk = await check(p, tag, '[data-sound="test"]', "Test sound button");
        void sheetOk;
        await ctx.close();
      }

      if (!only || only === "banner") {
        // 3. banner when speech fails; the flow still reaches results
        const ctx = await b.newContext({ ...profile, viewport: { width: w, height: h } });
        await ctx.addInitScript({ content: init(true, "kal Delhi se Varanasi jana hai") });
        await ctx.route("**/api/speak", (r) => r.fulfill({ status: 503, body: "{}" }));
        const p = await ctx.newPage();
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Tap mic to speak" }).click();
        await p.locator('[data-sound="banner"]').waitFor({ timeout: 4000 }).catch(() => undefined);
        const text = await check(p, tag, '[data-sound="banner"]', "sound banner");
        if (text && !/Awaaz nahi chal paayi\. Volume aur silent mode check karein\./.test(text)) fail(`${tag} banner text: ${text}`);
        // nothing of the app is under the banner: the frame starts below it
        const below = await p.evaluate(`(() => { var b = document.querySelector('[data-sound="banner"]'); var ph = document.querySelector('.phone'); return !b || ph.getBoundingClientRect().top >= b.getBoundingClientRect().bottom - 0.5; })()`);
        if (!below) fail(`${tag} banner covers the app`); else ok(`${tag} banner sits above the app`);
        const reached = await p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
        if (!reached) fail(`${tag} flow blocked after the banner`); else ok(`${tag} flow continues to results`);
        await ctx.close();
      }

      if (!only || only === "voiceoff") {
        // 4. Voice off
        const ctx = await b.newContext({ ...profile, viewport: { width: w, height: h } });
        await ctx.addInitScript({ content: init(false, "") });
        const p = await ctx.newPage();
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Turn spoken replies off" }).click();
        await p.waitForTimeout(1200); // saved with the session
        await check(p, tag + " Screen 2", '[data-sound="voice-off"]', "Voice off");
        const clear = await p.evaluate(`(() => { var t = document.querySelector('main p[aria-live]'); var c = document.querySelector('nav button'); if (!t || !c) return true; var a = t.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.bottom <= b.top + 0.5 || a.right <= b.left || a.left >= b.right; })()`);
        if (!clear) fail(`${tag} Screen 2 helper line under the nav mic with voice off`); else ok(`${tag} Screen 2 helper line clear`);
        await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
        await p.waitForTimeout(400);
        await check(p, tag + " Screen 4", '[data-sound="voice-off"]', "Voice off");
        await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
        await p.waitForTimeout(300);
        await p.getByRole("button", { name: "Tap mic to speak" }).click();
        await p.waitForURL("**/assistant/listening");
        await p.waitForTimeout(5600); // after the first-use hint
        await check(p, tag + " Screen 3", '[data-sound="voice-off"]', "Voice off");
        await p.locator('[data-sound="voice-off"]').click();
        await p.waitForTimeout(200);
        const on = await p.evaluate(`!document.querySelector('[data-sound="voice-off"]')`);
        if (!on) fail(`${tag} Voice off tap did not turn the voice on`); else ok(`${tag} Voice off tap turns the voice on`);
        await ctx.close();
      }
    }
    await b.close();
  }
  console.log(bad ? `${bad} failing` : "sound reminders: all checks passed");
  process.exit(bad ? 1 : 0);
})();
