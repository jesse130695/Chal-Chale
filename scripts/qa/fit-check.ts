// Every main screen at three iPhone sizes, WebKit and Chromium: no page scroll, header and bottom controls on screen.
import { chromium, webkit } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3002";
(async () => {
  let bad = 0;
  for (const name of ["webkit", "chromium"] as const) {
    const b = name === "webkit" ? await webkit.launch() : await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
    const sizes = process.argv[3] ? process.argv[3].split(",").map((x) => x.split("x").map(Number)) : [[375, 667], [390, 844], [430, 932]];
    for (const [w, h] of sizes) {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      for (const path of ["/", "/assistant", "/assistant/listening", "/assistant/recovery", "/chat", "/bookings", "/discover"]) {
        await p.goto(BASE + path, { waitUntil: "networkidle" });
        const r = (await p.evaluate(`(() => {
          var H = window.innerHeight, W = window.innerWidth;
          var hd = document.querySelector("header"), nav = document.querySelector("nav");
          var bottom = nav || document.querySelector("footer") || document.querySelector('[aria-label="Done"]') || document.querySelector('[aria-label="Tap mic to speak"]');
          function on(e) { if (!e) return true; var r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= H + 1 && r.left >= -1 && r.right <= W + 1; }
          return { pageScroll: document.documentElement.scrollHeight > H + 1 || document.documentElement.scrollWidth > W + 1, header: on(hd), bottom: on(bottom) };
        })()`)) as { pageScroll: boolean; header: boolean; bottom: boolean };
        const ok = !r.pageScroll && r.header && r.bottom;
        if (!ok) bad++;
        console.log(`${ok ? "ok  " : "FAIL"} ${name} ${w}x${h} ${path} ${JSON.stringify(r)}`);
      }
      await p.close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} failing` : "all screens fit");
  process.exit(bad ? 1 : 0);
})();
