// Visual QA: Playwright screenshots of every screen at 390 px, compared with the reference images.
// Run: NEXT_PUBLIC_QA_HOOKS=1 next build && next start, then `npx tsx scripts/qa/shoot.ts <pass-label>`.
// The live services (Supabase, Gemini) are not reachable from the build workspace, so the API routes are answered
// here by QA fixtures built from the app's own sample data, search and fare code. This is for screenshots only.

import { chromium, type Page, type Route } from "playwright";
import { mkdirSync } from "node:fs";
import { SAMPLE_TRAINS } from "../../lib/sample-data";
import { nearestAlternative, searchTrains, fareFor, classOf } from "../../lib/trains";
import { parseLocal } from "../../lib/nlu-local";
import type { Trip } from "../../lib/types";

const BASE = process.env.QA_BASE ?? "http://localhost:3000";
const PASS = process.argv[2] ?? "pass-1";
const ONLY = process.argv[3];
const OUT = `qa/shots/${PASS}`;
mkdirSync(OUT, { recursive: true });

let bookingSeq = 0;
const bookings: unknown[] = [];

async function mockApis(page: Page) {
  await page.route("**/api/session**", (r: Route) => {
    if (r.request().method() === "GET") return r.fulfill({ json: { session: null, bookings } });
    return r.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/bookings**", (r) => r.fulfill({ json: { bookings } }));
  await page.route("**/api/speak", (r) => r.fulfill({ status: 503, json: { error: "qa" } }));
  await page.route("**/api/understand", async (r) => {
    if (r.request().method() === "GET") return r.fulfill({ status: 204, body: "" }); // warm-up ping
    const b = r.request().postDataJSON() as { transcript: string };
    const p = parseLocal(b.transcript, "2026-11-27");
    const slots: Partial<Trip> = {};
    for (const k of ["from", "to", "date", "classCode", "passengers", "timing"] as const) if (p[k] !== undefined) (slots as Record<string, unknown>)[k] = p[k];
    return r.fulfill({ json: { intent: p.intent === "unknown" && Object.keys(slots).length ? "trip" : p.intent, slots, select_index: p.selectIndex ?? null, train_hint: p.trainHint ?? null, station_options: p.stationOptions ?? null, station_role: null, confidence: 0.9, lang: p.lang, reply: "", spoken_reply: "" } });
  });
  await page.route("**/api/trains", async (r) => {
    if (r.request().method() === "GET") return r.fulfill({ status: 204, body: "" }); // warm-up ping
    const { trip } = r.request().postDataJSON() as { trip: Trip };
    const results = searchTrains(SAMPLE_TRAINS, trip);
    return r.fulfill({ json: { results, source: "Sample data", alternative: results.length ? null : nearestAlternative(SAMPLE_TRAINS, trip) } });
  });
  await page.route("**/api/demo-booking", async (r) => {
    const b = r.request().postDataJSON() as { sessionId: string; trainNumber: string; date: string; classCode: "CC"; seatId: string; traveller: never };
    const train = SAMPLE_TRAINS.find((t) => t.number === b.trainNumber)!;
    const cls = classOf(train, b.classCode);
    bookingSeq += 1;
    const booking = {
      reference: `CC-DEMO-${String(bookingSeq).padStart(4, "0")}`, sessionId: b.sessionId,
      train: { number: train.number, name: train.name, spokenName: train.spokenName, from: train.from, to: train.to, departure: train.departure, arrival: train.arrival, arrivalDayOffset: train.arrivalDayOffset, platform: train.platform },
      date: b.date, classCode: b.classCode, classLabel: cls.longLabel, seat: cls.seats.find((s) => s.id === b.seatId) ?? cls.seats[0], quota: "GN",
      traveller: b.traveller, fare: fareFor(train, b.classCode, 1), source: "Sample data", createdAt: new Date().toISOString(),
    };
    bookings.unshift(booking);
    return r.fulfill({ json: { booking } });
  });
}

async function shot(page: Page, name: string, heights: number[]) {
  for (const h of heights) {
    await page.setViewportSize({ width: 390, height: h });
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${OUT}/${name}-${h}.png` });
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "en-IN", timezoneId: "Asia/Kolkata" });
  // freeze animations for stable comparisons
  await ctx.addInitScript(() => {
    const css = "*{animation-play-state:paused!important;animation-delay:0s!important;caret-color:transparent!important} .anim-bubble,path[style*=check-draw],svg[style*=sparkle]{animation:none!important}";
    document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); });
  });
  const page = await ctx.newPage();
  await mockApis(page);
  const want = (n: string) => !ONLY || ONLY.split(",").includes(n);
  // run code in the page with c = window.__cc (QA hooks)
  const cc = (code: string) => page.evaluate(`(async () => { const c = window.__cc; ${code} })()`);

  if (want("01")) {
    await page.goto(`${BASE}/`);
    await page.waitForLoadState("networkidle");
    await shot(page, "01-welcome", [844, 1018]);
  }
  if (want("02")) {
    await page.goto(`${BASE}/assistant`);
    await page.waitForLoadState("networkidle");
    await shot(page, "02-voice-idle", [844, 994, 1018]);
  }
  if (want("03")) {
    await page.goto(`${BASE}/assistant/listening`);
    await page.waitForLoadState("networkidle");
    await cc(`c.setState({ voice: "listening", transcript: "Delhi se Varanasi, 20 December ko… AC Chair Car chahiye", interim: "", micLevel: 0.35, trip: { passengers: 1, quota: "GN" } })`);
    await shot(page, "03-voice-listening", [844, 884]);
  }
  if (want("04") || want("05") || want("06") || want("bookings")) {
    await page.goto(`${BASE}/chat`);
    await page.waitForLoadState("networkidle");
    await cc(`await c.engine.handleTurn({ text: "Delhi se Varanasi, 20 December ko.", via: "chat" });`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector(".overflow-y-auto")?.scrollTo(0, 0));
    if (want("04")) await shot(page, "04-smart-chat-trains", [844, 1642]);
    await cc(`await c.engine.selectTrain("22436", "chat");`);
    await page.waitForURL("**/booking/summary");
    await page.waitForTimeout(600);
    if (want("05")) {
      await shot(page, "05-booking-summary", [844]);
      // full-length capture (the reference is a full-page render)
      await page.setViewportSize({ width: 390, height: 1387 });
      await page.addStyleTag({ content: ".phone{height:auto!important;overflow:visible!important} main{position:relative!important;height:auto!important} main>div.min-h-0{overflow:visible!important}" });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/05-booking-summary-1387.png`, fullPage: true });
      await page.goto(`${BASE}/chat`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      await cc(`await c.engine.handleTurn({ text: "Delhi se Varanasi, 20 December ko.", via: "chat" }); await c.engine.selectTrain("22436", "chat");`);
      await page.waitForURL("**/booking/summary");
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Confirm Demo Booking/ }).click({ timeout: 8000 }).catch(async (e) => {
      await page.screenshot({ path: `${OUT}/FAILED-confirm.png` });
      console.log("state:", JSON.stringify(await page.evaluate(`(() => { const s = window.__cc.getState(); return { busy: s.busy, voice: s.voice, sheet: s.sheet, url: location.href }; })()`)));
      throw e;
    });
    await page.waitForURL("**/booking/confirmed");
    await page.waitForTimeout(1200);
    if (want("06")) await shot(page, "06-booking-confirmed", [844]);
    if (want("bookings")) {
      await page.getByRole("link", { name: "View in Bookings" }).click();
      await page.waitForURL("**/bookings");
      await page.waitForTimeout(600);
      await shot(page, "08-bookings", [844]);
    }
  }
  if (want("07")) {
    await page.goto(`${BASE}/assistant/recovery`);
    await page.waitForLoadState("networkidle");
    await cc(`c.setState({ voice: "error", micPermission: "granted", recovery: { reason: "low-confidence", captured: "delhi… sham ko", confidence: 0.34, at: new Date().toISOString() } })`);
    await shot(page, "07-voice-error-recovery", [844, 995, 1018]);
    await cc(`c.setState({ micPermission: "denied", recovery: { reason: "mic-denied", captured: "", confidence: null, at: new Date().toISOString() } })`);
    await shot(page, "07b-mic-denied", [844]);
  }
  if (want("discover")) {
    await page.goto(`${BASE}/discover`);
    await page.waitForLoadState("networkidle");
    await shot(page, "09-discover", [844]);
    bookings.length = 0;
    await page.goto(`${BASE}/bookings`);
    await page.waitForLoadState("networkidle");
    await shot(page, "08b-bookings-empty", [844]);
  }
  if (want("components")) {
    await page.goto(`${BASE}/dev/components`);
    await page.waitForLoadState("networkidle");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${OUT}/00-components.png`, fullPage: true });
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
