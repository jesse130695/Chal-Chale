// One trip, every screen: fare, seat, date, weekday, train and station must match on the card, summary,
// confirmation and Bookings; sample/demo labels present; nothing says real ticket or payment.
import { webkit, devices } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3002";
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
  await p.goto(BASE + "/chat", { waitUntil: "networkidle" });
  await p.getByLabel("Type your request").fill("Delhi se Varanasi 20 December");
  await p.getByLabel("Send").click();
  await p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 20000 });
  const chat = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const n = chat.match(/Found (\d+) direct/)?.[1];
  const brief = chat.split("AI VOICE BRIEF")[1]?.match(/(\d+)\s*trains/)?.[1];
  const cardFare = chat.match(/₹([\d,]+) per passenger/)?.[1];
  const cardTrain = chat.match(/\((\d{5})\)/)?.[1];
  await p.getByText("Select Train & Pick Seats").first().click();
  await p.waitForURL("**/booking/summary");
  await p.waitForTimeout(800);
  const sum = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const seat = sum.match(/Allocated Seat ([^ ]+(?: [^ ]+)?)/)?.[1];
  await p.getByRole("button", { name: /Confirm Demo Booking/ }).click();
  await p.waitForURL("**/booking/confirmed");
  await p.waitForTimeout(1200);
  const conf = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const ref = conf.match(/CC-DEMO-\d{4}/)?.[0];
  await p.goto(BASE + "/bookings", { waitUntil: "networkidle" });
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForTimeout(800);
  const bk = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const all = chat + sum + conf + bk;
  const r = {
    count: { intro: n, brief, same: n === brief },
    train: { card: cardTrain, summary: sum.includes(cardTrain ?? "x"), confirmed: conf.includes(cardTrain ?? "x") },
    fare: { card: cardFare, summary: sum.includes(`₹${cardFare}`), confirmed: conf.includes(`₹${cardFare}`), bookings: bk.includes(`₹${cardFare}`) },
    date: { summary: /Sunday, 20 Dec 2026/.test(sum), confirmed: /20 Dec/.test(conf), bookings: /20 Dec/.test(bk) },
    seat: { summary: seat, confirmed: Boolean(seat && conf.includes(seat.split(" ")[0])) },
    station: { summary: /New Delhi \(NDLS\)/.test(sum), confirmed: /NDLS/.test(conf) },
    ref, inBookingsAfterRefresh: Boolean(ref && bk.includes(ref)),
    labels: { demo: /demo/i.test(conf), sample: /Sample data|Rail Core/i.test(chat) },
    forbidden: (all.match(/\b(payment successful|paid|PNR confirmed|e-ticket|IRCTC verified|real ticket)\b/gi) ?? []).filter((x) => !/not a real ticket|no real ticket/i.test(all.slice(Math.max(0, all.indexOf(x) - 20), all.indexOf(x) + 20))),
    consoleErrors: errs,
  };
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
