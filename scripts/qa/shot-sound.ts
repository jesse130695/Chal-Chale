// Screenshots of the sound reminders (390 × 844, iPhone profile): hint, banner, Voice off, Test sound.
import { webkit, devices } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3002";
const fake = (fail: boolean) => `
  if (window.speechSynthesis) speechSynthesis.speak = function (u) { if (${fail} && u.volume > 0) { setTimeout(function () { var e = new Event("error"); e.error = "not-allowed"; u.onerror && u.onerror(e); }, 30); return; } setTimeout(function () { u.onstart && u.onstart(new Event("start")); u.onend && u.onend(new Event("end")); }, 400); };
  var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); };
  try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
  function R() {} R.prototype.start = function () {}; R.prototype.stop = function () {}; R.prototype.abort = function () {};
  Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });`;
(async () => {
  const b = await webkit.launch();
  const shot = async (name: string, fail: boolean, fn: (p: import("playwright").Page) => Promise<void>) => {
    const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 } });
    await ctx.addInitScript({ content: fake(fail) });
    if (fail) await ctx.route("**/api/speak", (r) => r.fulfill({ status: 503, body: "{}" }));
    const p = await ctx.newPage();
    await p.goto(BASE + "/assistant", { waitUntil: "networkidle" });
    await fn(p);
    await p.screenshot({ path: `/tmp/sound-${name}.png` });
    await ctx.close();
  };
  await shot("hint", false, async (p) => { await p.getByRole("button", { name: "Tap mic to speak" }).click(); await p.waitForTimeout(700); });
  await shot("banner", true, async (p) => { await p.getByRole("button", { name: "Tap mic to speak" }).click(); await p.waitForTimeout(1200); });
  await shot("voiceoff", false, async (p) => { await p.getByRole("button", { name: "Turn spoken replies off" }).click(); await p.waitForTimeout(300); });
  await shot("test", false, async (p) => { await p.getByRole("button", { name: "Language and voice settings" }).click(); await p.waitForTimeout(400); });
  await b.close();
})();
