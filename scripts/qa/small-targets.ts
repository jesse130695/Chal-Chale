import { webkit, devices } from "playwright";
(async () => {
  const b = await webkit.launch(); const c = await b.newContext({ ...devices["iPhone 13"] }); const p = await c.newPage();
  for (const path of ["/", "/assistant", "/assistant/listening", "/chat", "/assistant/recovery", "/bookings", "/discover", "/booking/summary"]) {
    await p.goto("http://localhost:3002" + path, { waitUntil: "networkidle" });
    const r = await p.evaluate(`Array.prototype.slice.call(document.querySelectorAll("main button, main a, nav button, nav a, header button, header a")).map(function(b){var r=b.getBoundingClientRect();var a=getComputedStyle(b,"::after");var aw=parseFloat(a.width)||0,ah=parseFloat(a.height)||0;var clip=getComputedStyle(b).overflow!=="visible";if(clip){aw=0;ah=0;}return [b.getAttribute("aria-label")||b.innerText.slice(0,30),Math.round(Math.max(r.width,aw)),Math.round(Math.max(r.height,ah))]}).filter(function(x){return x[1]>0&&(x[1]<44||x[2]<44)})`);
    console.log(path, JSON.stringify(r));
  }
  await b.close();
})();
