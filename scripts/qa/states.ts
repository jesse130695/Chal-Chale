import { chromium } from "playwright";
(async () => {
  const base = "https://chal-chale.vercel.app";
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const run = async (name: string, lines: string[]) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
    await p.goto(base + "/chat", { waitUntil: "networkidle" });
    for (const t of lines) { await p.getByLabel("Type your request").fill(t); await p.getByLabel("Send").click(); await p.waitForTimeout(6000); }
    const last = await p.locator("main .anim-bubble").last().innerText();
    console.log(`${name}: ${last.replace(/\s+/g, " ").slice(0, 140)}`);
    await p.screenshot({ path: `qa/final/live-state-${name}.png` });
  };
  await run("misheard-station", ["Delhi se Varansi 20 December"]);
  await run("no-trains", ["Delhi se Varanasi 24 December executive chair car"]);
  await run("missing-date", ["Delhi se Varanasi"]);
  await run("out-of-scope", ["mera ticket cancel karna hai"]);
  await run("payment", ["UPI se payment kaise karun?"]);
  await b.close();
})();
