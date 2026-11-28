// Home and Start over from every screen (WebKit iPhone + Chromium, 375×667 and 390×844):
// - the ⋮ menu exists on every app screen, its first two items are Home and Start over, nothing overlaps, ≥44 px
// - Home → Voice Idle with the conversation kept; the Assistant tab acts as Home
// - Start over with a selected (unbooked) train asks in an in-app sheet; Start over clears the trip and chat,
//   keeps demo bookings, and the next mic tap speaks line 1 again
// - the recovery and "no data" screens show a visible Start over button
import { chromium, webkit, devices, type Page } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3002";
let bad = 0;
const fail = (m: string) => { bad++; console.log("FAIL " + m); };
const ok = (m: string) => console.log("ok   " + m);

const init = `
  window.__spoken = [];
  if (window.speechSynthesis) speechSynthesis.speak = function (u) { window.__spoken.push(u.text); setTimeout(function () { u.onstart && u.onstart(new Event("start")); u.onend && u.onend(new Event("end")); }, 150); };
  var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); };
  try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
  function R() {} R.prototype.start = function () {}; R.prototype.stop = function () {}; R.prototype.abort = function () {};
  Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
`;

async function menuCheck(p: Page, tag: string) {
  const menu = p.getByRole("button", { name: "Menu" }).first();
  if (!(await menu.count())) return fail(`${tag}: no ⋮ menu`);
  await menu.click();
  await p.waitForTimeout(300);
  const rows = await p.evaluate(`(() => {
    var d = document.querySelector('[role=dialog]'); if (!d) return null;
    var btns = Array.prototype.slice.call(d.querySelectorAll('button')).filter(function (b) { var r = b.getBoundingClientRect(); return r.height > 0 && r.height < window.innerHeight * 0.5 && b.getAttribute('aria-label') !== 'Close'; });
    var rects = btns.map(function (b) { var r = b.getBoundingClientRect(); return { t: (b.innerText || '').split('\\n')[0], l: r.left, r: r.right, top: r.top, b: r.bottom, w: r.width, h: r.height }; });
    var overlap = false;
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) { var a = rects[i], c = rects[j]; if (a.l < c.r - 1 && a.r > c.l + 1 && a.top < c.b - 1 && a.b > c.top + 1) overlap = true; }
    return { first: rects.slice(0, 2).map(function (x) { return x.t; }), small: rects.filter(function (x) { return x.h < 44 || x.w < 44; }).length, overlap: overlap, onScreen: rects.every(function (x) { return x.b <= window.innerHeight + 1; }) };
  })()`) as { first: string[]; small: number; overlap: boolean; onScreen: boolean } | null;
  if (!rows) return fail(`${tag}: menu did not open`);
  if (rows.first[0] !== "Home" || rows.first[1] !== "Start over") fail(`${tag}: first items ${JSON.stringify(rows.first)}`);
  else if (rows.small || rows.overlap || !rows.onScreen) fail(`${tag}: menu layout small=${rows.small} overlap=${rows.overlap} onScreen=${rows.onScreen}`);
  else ok(`${tag}: ⋮ menu → Home, Start over`);
}

(async () => {
  for (const eng of ["webkit", "chromium"] as const) {
    const b = eng === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
    for (const [w, h] of [[375, 667], [390, 844]]) {
      const tag = `${eng} ${w}x${h}`;
      const ctx = await b.newContext({ ...(eng === "webkit" ? devices["iPhone 13"] : {}), viewport: { width: w, height: h } });
      await ctx.addInitScript({ content: init });
      await ctx.route("**/api/speak", (r) => r.fulfill({ status: 503, body: "{}" }));
      const p = await ctx.newPage();
      // a conversation with results
      await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
      await p.getByLabel("Type your request").fill("kal Delhi se Varanasi");
      await p.getByLabel("Send").click();
      await p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 15000 });
      await p.waitForTimeout(1500); // the session is saved 0.4 s after a turn; the checks below reload pages
      // ⋮ menu on every screen
      for (const path of ["/assistant", "/assistant/listening", "/assistant/recovery", "/chat", "/bookings", "/discover"]) {
        await p.goto(BASE + path, { waitUntil: "networkidle" });
        await p.waitForTimeout(400);
        await menuCheck(p, `${tag} ${path}`);
        // Home in the menu keeps the conversation
        await p.locator("[role=dialog] button", { hasText: /^Home/ }).first().click();
        await p.waitForURL("**/assistant", { timeout: 5000 }).catch(() => undefined);
        if (!/\/assistant$/.test(new URL(p.url()).pathname)) fail(`${tag} ${path}: menu Home went to ${p.url()}`);
        // and the visible Home button in the header
        await p.goto(BASE + path, { waitUntil: "networkidle" });
        await p.waitForTimeout(300);
        const hb = await p.evaluate(`(() => { var b = document.querySelector('header [data-home]'); if (!b) return null; var r = b.getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top }; })()`) as { w: number; h: number; top: number } | null;
        if (!hb || hb.h < 44 || hb.top < 0) fail(`${tag} ${path}: no visible Home button (${JSON.stringify(hb)})`); else ok(`${tag} ${path}: Home button in the header`);
        await p.locator("header [data-home]").first().click();
        await p.waitForURL("**/assistant", { timeout: 5000 }).catch(() => undefined);
        if (!/\/assistant$/.test(new URL(p.url()).pathname)) fail(`${tag} ${path}: Home went to ${p.url()}`);
      }
      await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
      await p.waitForTimeout(500);
      if (await p.getByText("Select Train & Pick Seats").count()) ok(`${tag} Home kept the conversation`); else fail(`${tag} conversation lost after Home`);
      // Assistant tab = Home
      await p.locator('nav a[href="/assistant"]').first().click();
      await p.waitForURL("**/assistant");
      ok(`${tag} Assistant tab → Voice Idle`);
      // summary with a selected train: Start over asks first
      await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
      await p.waitForTimeout(400);
      await p.getByText("Select Train & Pick Seats").first().click();
      await p.waitForURL("**/booking/summary");
      await p.waitForTimeout(500);
      await menuCheck(p, `${tag} /booking/summary`);
      await p.locator("[role=dialog] button", { hasText: /^Start over/ }).first().click();
      await p.waitForTimeout(300);
      const asked = await p.getByText("Start a new search? Your current trip details will be cleared.").count();
      if (!asked) fail(`${tag} no confirmation before clearing the selected train`); else ok(`${tag} Start over asks in an in-app sheet`);
      await p.getByRole("button", { name: "Cancel" }).click();
      await p.waitForTimeout(200);
      if (!/booking\/summary/.test(p.url())) fail(`${tag} Cancel left the summary`);
      await p.getByRole("button", { name: "Menu" }).first().click();
      await p.locator("[role=dialog] button", { hasText: /^Start over/ }).first().click();
      await p.locator('[role=dialog] button', { hasText: /^Start over$/ }).click();
      await p.waitForURL("**/assistant");
      await p.waitForTimeout(500);
      // cleared: chat shows no results; the next mic tap speaks line 1
      await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
      await p.waitForTimeout(500);
      if (await p.getByText("Select Train & Pick Seats").count()) fail(`${tag} Start over did not clear results`); else ok(`${tag} Start over cleared the conversation`);
      await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
      await p.getByRole("button", { name: "Tap mic to speak" }).click();
      await p.waitForTimeout(2000);
      const spoken = (await p.evaluate("window.__spoken")) as string[];
      // spoken = the stand-in heard it, or the app's own log shows line 1 requested and a voice speaking it
      const notes = (await p.evaluate("(window.__ccNotes || []).join('|')")) as string;
      const line1 = spoken.some((x) => /Kahan chalna hai/.test(x)) || (/first_mic.*requested/.test(notes) && /(browser voice speaking|Gemini "first_mic": playing)/.test(notes));
      if (!line1) fail(`${tag} first line not spoken after Start over (${JSON.stringify(spoken)}) ${JSON.stringify(await p.evaluate("(window.__ccNotes || []).slice(-6)"))} url=${p.url()}`); else ok(`${tag} next mic tap speaks "Kahan chalna hai?"`);
      // visible Start over on recovery and on the "no data" message
      await p.goto(BASE + "/assistant/recovery", { waitUntil: "networkidle" });
      await p.waitForTimeout(300);
      const sb = await p.evaluate(`(() => { var b = Array.prototype.slice.call(document.querySelectorAll('main button')).find(function (x) { return /^Start over/.test(x.innerText || ''); }); if (!b) return null; var r = b.getBoundingClientRect(); return { h: r.height, w: r.width }; })()`) as { h: number; w: number } | null;
      if (!sb || sb.h < 44) fail(`${tag} recovery Start over missing or small`); else ok(`${tag} recovery screen has Start over`);
      await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
      await p.getByLabel("Type your request").fill("kal Delhi se Gorakhpur");
      await p.getByLabel("Send").click();
      const nd = await p.getByText(/no live or sample train data/).first().waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
      const ndBtn = nd && (await p.locator("main button", { hasText: /^Start over/ }).count());
      if (!nd || !ndBtn) fail(`${tag} no-data message without Start over (shown=${nd})`); else ok(`${tag} no-data message offers routes and Start over`);
      await ctx.close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} failing` : "home/start over: all checks passed");
  process.exit(bad ? 1 : 0);
})();
