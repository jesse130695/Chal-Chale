import { chromium } from "playwright";
(async () => {
  const base = process.argv[2] ?? "https://chal-chale.vercel.app";
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  const speak: string[] = []; p.on("request", (r) => { if (r.url().endsWith("/api/speak")) speak.push((r.postDataJSON() as { phraseId?: string }).phraseId ?? "?"); });
  const say = async (t: string) => { await p.getByLabel("Type your request").fill(t); await p.getByLabel("Send").click(); };
  // Journey C: typed, text only
  await p.goto(base + "/chat", { waitUntil: "networkidle" });
  await say("Delhi se Varanasi, 20 December ko.");
  await p.getByText("Select Train & Pick Seats").waitFor({ timeout: 30000 });
  console.log("C typed results:", (await p.getByText(/Found \d+ direct train/).first().innerText()).slice(0, 50), "| speak calls:", speak.length);
  await say("Haan, pehla wala.");
  await p.waitForURL("**/booking/summary", { timeout: 30000 }); console.log("C 'pehla wala' → summary");
  await p.getByRole("button", { name: /Confirm Demo Booking/ }).click(); await p.waitForURL("**/booking/confirmed", { timeout: 30000 });
  console.log("C confirmed", (await p.getByRole("button", { name: /CC-DEMO-\d{4}/ }).innerText()).trim());
  await p.getByRole("button", { name: "Done" }).click(); await p.waitForURL("**/assistant");
  // Journey B: repeat trip, typed
  await p.goto(base + "/chat", { waitUntil: "networkidle" });
  await say("Delhi–Varanasi, same as last time, 27 December");
  await p.waitForURL("**/booking/summary", { timeout: 40000 });
  await p.waitForTimeout(800);
  const txt = await p.locator("main").innerText();
  console.log("B summary:", /Sunday, 27 Dec 2026/.test(txt) ? "27 Dec ✓" : "date ✗", /22436/.test(txt) ? "same train ✓" : "train ✗", /AC Chair Car/.test(txt) ? "same class ✓" : "class ✗");
  await p.getByRole("button", { name: /Confirm Demo Booking/ }).click(); await p.waitForURL("**/booking/confirmed", { timeout: 30000 });
  console.log("B confirmed", (await p.getByRole("button", { name: /CC-DEMO-\d{4}/ }).innerText()).trim());
  await p.getByRole("button", { name: "Done" }).click(); await p.waitForURL("**/assistant");
  // Voice path: Try-saying chip counts as spoken → replies are spoken
  speak.length = 0;
  await p.getByRole("button", { name: /Delhi se Varanasi kal subah/ }).click();
  await p.waitForURL("**/chat", { timeout: 40000 });
  await p.getByText("Select Train & Pick Seats").waitFor({ timeout: 30000 });
  await p.waitForTimeout(4000);
  console.log("voice chip results:", (await p.getByText(/Found \d+ direct train/).last().innerText()).slice(0, 60), "| spoken phrase ids:", speak.join(","));
  await p.getByText("Tatkal Availability").click(); await p.waitForTimeout(1500);
  console.log("Tatkal reply shown:", (await p.getByText("Tatkal assist is not in this prototype. I can search normal trains instead.").count()) > 0);
  console.log("page errors:", errs.length, errs.slice(0, 2));
  await b.close();
})().catch((e) => { console.error("FAILED:", e.message.split("\n")[0]); process.exit(1); });
