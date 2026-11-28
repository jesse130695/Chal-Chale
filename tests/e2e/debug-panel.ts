// Debug panel checks (WebKit + Chromium, three iPhone sizes):
// - never shown on the normal URL; with ?debug=1 a collapsed pill whose whole tap area is clear of every control,
//   the header and the orb, on every screen;
// - expanded: docked under the app (the app frame shrinks), covering nothing; state kept across navigation;
// - ?debug=1 stays in the address after in-app navigation.
import { chromium, webkit } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3002";
const PATHS = ["/assistant", "/assistant/listening", "/assistant/recovery", "/chat", "/bookings", "/discover", "/"];
const overlapScript = (sel: string) => `(() => {
  var box = document.querySelector('${sel}'); if (!box) return { found: false };
  var r = box.getBoundingClientRect();
  var tap = { l: r.left + r.width / 2 - Math.max(r.width, 44) / 2, r: r.left + r.width / 2 + Math.max(r.width, 44) / 2, t: r.top + r.height / 2 - Math.max(r.height, 44) / 2, b: r.top + r.height / 2 + Math.max(r.height, 44) / 2 };
  if ('${sel}'.indexOf('panel') >= 0) tap = { l: r.left, r: r.right, t: r.top, b: r.bottom };
  var hits = [];
  document.querySelectorAll('.phone header, .phone button, .phone a[href], .phone input, .phone textarea, .phone [data-orb], .phone nav').forEach(function (e) {
    if (box.contains(e) || e.contains(box)) return;
    var q = e.getBoundingClientRect(); if (!q.width || !q.height) return;
    // a control scrolled out of view inside a scrolling area is not covered (it is reached by scrolling)
    for (var a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      var st = getComputedStyle(a);
      if (/(auto|scroll|hidden)/.test(st.overflowY)) { var ar = a.getBoundingClientRect(); if (q.top >= ar.bottom - 1 || q.bottom <= ar.top + 1) return; }
    }
    if (q.left < tap.r && q.right > tap.l && q.top < tap.b && q.bottom > tap.t) hits.push((e.getAttribute('aria-label') || e.tagName + ' ' + (e.textContent || '').trim().slice(0, 20)));
  });
  return { found: true, hits: hits, onScreen: r.top >= 0 && r.bottom <= window.innerHeight + 1 };
})()`;
(async () => {
  let bad = 0;
  const fail = (m: string) => { bad++; console.log("FAIL " + m); };
  for (const name of ["webkit", "chromium"] as const) {
    const b = name === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
    for (const [w, h] of [[375, 667], [390, 844], [430, 932]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const tag = `${name} ${w}x${h}`;
      // 1. normal URL: nothing
      await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
      if (await p.locator("[data-debug]").count()) fail(`${tag} panel visible on the normal URL`);
      // 2. ?debug=1: collapsed pill, clear of everything, on every screen
      for (const path of PATHS) {
        await p.goto(BASE + path + "?debug=1", { waitUntil: "networkidle" });
        await p.waitForTimeout(700);
        const r = (await p.evaluate(overlapScript('[data-debug="pill"]'))) as { found: boolean; hits?: string[]; onScreen?: boolean };
        if (!r.found) fail(`${tag} ${path} no collapsed pill`);
        else if (r.hits!.length || !r.onScreen) fail(`${tag} ${path} pill overlaps ${JSON.stringify(r.hits)} onScreen=${r.onScreen}`);
      }
      // 3. expand on Screen 2, check covering, then navigate: still expanded and ?debug=1 kept
      await p.goto(BASE + "/assistant?debug=1", { waitUntil: "networkidle" });
      await p.waitForTimeout(600);
      await p.locator('[data-debug="pill"]').click();
      await p.waitForTimeout(400);
      for (const path of ["/assistant", "/assistant/listening", "/chat"]) {
        if (path !== "/assistant") {
          await p.goto(BASE + path + "?debug=1", { waitUntil: "networkidle" });
          await p.waitForTimeout(600);
        }
        const r = (await p.evaluate(overlapScript('[data-debug="panel"]'))) as { found: boolean; hits?: string[] };
        // a microphone control stays on screen above the panel
        const micVisible = await p.evaluate(`[...document.querySelectorAll('[aria-label="Tap mic to speak"], [aria-label="Done"], [aria-label="Tap to speak"], [aria-label="Done speaking"], nav button')].some(function (e) { var r = e.getBoundingClientRect(); var ph = document.querySelector('.phone').getBoundingClientRect(); return r.height > 0 && r.top >= ph.top && r.bottom <= ph.bottom + 1; })`);
        if (path !== "/chat" && !micVisible) fail(`${tag} ${path} no microphone control visible with the panel open`);
        if (!r.found) fail(`${tag} ${path} expanded state not kept`);
        else if (r.hits!.length) fail(`${tag} ${path} expanded panel covers ${JSON.stringify(r.hits)}`);
      }
      // ?debug=1 kept after in-app navigation (bottom nav link)
      await p.goto(BASE + "/chat?debug=1", { waitUntil: "networkidle" });
      await p.locator('nav a[href="/bookings"]').click();
      await p.waitForURL("**/bookings**");
      await p.waitForTimeout(800);
      if (!p.url().includes("debug=1")) fail(`${tag} ?debug=1 dropped after navigation (${p.url()})`);
      // collapse again: remembered
      await p.getByRole("button", { name: "Collapse debug panel" }).click();
      await p.reload({ waitUntil: "networkidle" });
      await p.waitForTimeout(600);
      if (!(await p.locator('[data-debug="pill"]').count())) fail(`${tag} collapsed state not kept`);
      console.log(`done ${tag}`);
      await ctx.close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} failing` : "debug panel: all checks passed");
  process.exit(bad ? 1 : 0);
})();
