// Screen 3 at the small iPhone sizes (QA build), for a visual check of the no-scroll layout.
import { webkit } from "playwright";
(async () => {
  const b = await webkit.launch();
  for (const [w, h] of [[375, 667], [430, 932]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.goto("http://localhost:3000/assistant/listening", { waitUntil: "networkidle" });
    await p.evaluate(`window.__cc.setState({ voice: "listening", transcript: "mujhe kal Delhi se Aligarh jana hai, koi train ho to batao", interim: "", micLevel: 0.35 })`);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `qa/shots/pass-ios/03-listening-${w}x${h}.png` });
  }
  await b.close();
})();
