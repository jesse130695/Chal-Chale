// One screen at a given size in WebKit or Chromium: screenshot plus the box of a named control.
import { webkit, chromium } from "playwright";
(async () => {
  const [path = "/assistant", size = "375x667", eng = "webkit", label = "Tap mic to speak"] = process.argv.slice(2);
  const [w, h] = size.split("x").map(Number);
  const b = eng === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`http://localhost:3002${path}`, { waitUntil: "networkidle" }); await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/screen-${eng}-${size}.png` });
  console.log(await p.evaluate(`JSON.stringify([...document.querySelectorAll('[aria-label="${label}"]')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }))`));
  await b.close();
})();
