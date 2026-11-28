import { chromium } from "playwright";
(async () => {
  const base = process.argv[2] ?? "http://localhost:3002";
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "/chat", { waitUntil: "networkidle" });
  await p.getByLabel("Type your request").fill("Delhi se Varanasi, 20 December ko.");
  await p.getByLabel("Send").click();
  await p.getByText("Select Train & Pick Seats").waitFor({ timeout: 30000 });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "/tmp/rc-chat.png" });
  await p.getByText("Select Train & Pick Seats").click();
  await p.waitForURL("**/booking/summary");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "/tmp/rc-summary.png" });
  console.log("page errors:", errs.length, errs.slice(0, 2));
  await b.close();
})();
