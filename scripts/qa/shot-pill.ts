// Screenshots of screens with the collapsed debug pill (390 x 844).
import { webkit } from "playwright";
(async () => {
  const b = await webkit.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const path of ["/assistant", "/chat"]) {
    await p.goto(`http://localhost:3002${path}?debug=1`, { waitUntil: "networkidle" }); await p.waitForTimeout(900);
    await p.screenshot({ path: `/tmp/pill${path.replace(/\//g, "_")}.png` });
  }
  await b.close();
})();
