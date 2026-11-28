// Typed search timing: Send tap → results on screen (ms). Usage: npx tsx tests/e2e/typed-timing.ts <base> "<text>" [runs]
import { webkit, devices } from "playwright";
const [base, text, runsArg] = process.argv.slice(2);
(async () => {
  const b = await webkit.launch();
  const out: number[] = [];
  for (let i = 0; i < Number(runsArg ?? 1); i++) {
    const ctx = await b.newContext({ ...devices["iPhone 13"] });
    const p = await ctx.newPage();
    await p.goto(base + "/chat", { waitUntil: "networkidle" });
    await p.getByLabel("Type your request").fill(text);
    const t0 = Date.now();
    await p.getByLabel("Send").click();
    const ok = await Promise.race([
      p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 15000 }).then(() => true),
      p.getByText(/no live or sample train data|couldn't read train data/).first().waitFor({ timeout: 15000 }).then(() => true),
    ]).catch(() => false);
    out.push(ok ? Date.now() - t0 : -1);
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
