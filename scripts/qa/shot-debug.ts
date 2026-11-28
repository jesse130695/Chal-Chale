// Screenshot of a screen with the debug panel expanded (for checking it covers nothing).
import { webkit } from "playwright";
(async () => {
  const [path = "/assistant", size = "375x667"] = process.argv.slice(2);
  const [w, h] = size.split("x").map(Number);
  const b = await webkit.launch(); const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`http://localhost:3002${path}?debug=1`, { waitUntil: "networkidle" }); await p.waitForTimeout(700);
  await p.locator('[data-debug="pill"]').click(); await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/debug-${path.replace(/\//g, "_")}-${size}.png` });
  console.log(await p.evaluate(`JSON.stringify([...document.querySelectorAll('[aria-label="Tap mic to speak"]')].map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }).concat([[document.querySelector('.phone').getBoundingClientRect().bottom]]))`));
  await b.close();
})();
