// Rail Core limit, Rail Core timeout and an offline device, by voice (WebKit, iPhone): each must reach results from
// cache or sample data, or the honest "no data" message — never the fake "Network dheema hai" while online.
// Offline must show the network message. Usage: npx tsx tests/e2e/failures.ts <base> <limit|timeout|offline|nodata>
import { webkit, devices } from "playwright";
const [base, mode] = process.argv.slice(2);
const sentence = mode === "nodata" ? "kal Delhi se Gorakhpur jana hai" : "मुझे दिल्ली से अलीगढ़ जाना है कल के लिए ट्रेन बताओ";
(async () => {
  const b = await webkit.launch();
  // Android user agent: this test is about Rail Core fallbacks and drives the browser speech recognizer, which the
  // iPhone path no longer uses (iPhone listening is covered by iphone-sessions.ts)
  const ctx = await b.newContext({ ...devices["iPhone 13"], userAgent: devices["Pixel 7"].userAgent });
  await ctx.addInitScript({ content: `
    window.__t = {};
    var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); };
    try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    if (window.speechSynthesis) speechSynthesis.speak = function (u) { setTimeout(function () { u.onstart && u.onstart(new Event("start")); u.onend && u.onend(new Event("end")); }, 200); };
    var S = ${JSON.stringify(sentence)};
    function R() {} R.prototype.start = function () { var s = this; if (window.__t.started) return; window.__t.started = 1; var w = S.split(" "), i = 0; setTimeout(function () { s._iv = setInterval(function () { i++; var r = [{ transcript: w.slice(0, i).join(" "), confidence: 0 }]; r.isFinal = false; s.onresult && s.onresult({ resultIndex: 0, results: [r] }); if (i >= w.length) { clearInterval(s._iv); window.__t.end = Date.now(); } }, 180); }, 300); };
    R.prototype.stop = function () { clearInterval(this._iv); }; R.prototype.abort = function () { clearInterval(this._iv); };
    Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
  ` });
  const p = await ctx.newPage();
  await p.goto(base + "/assistant?debug=1", { waitUntil: "networkidle" });
  if (mode === "offline") {
    // the device loses its connection after the page has loaded
    await p.evaluate(`Object.defineProperty(navigator, "onLine", { get: function () { return false; }, configurable: true })`);
    await ctx.setOffline(true);
  }
  await p.getByRole("button", { name: "Tap mic to speak" }).click();
  const outcome = await Promise.race([
    p.getByText("Select Train & Pick Seats").first().waitFor({ timeout: 25000 }).then(() => "RESULTS"),
    p.getByText(/no live or sample train data|couldn't read train data/).first().waitFor({ timeout: 25000 }).then(() => "HONEST_NO_DATA"),
    p.getByText(/Network dheema hai|नेटवर्क धीमा है|connection is slow/).first().waitFor({ timeout: 25000 }).then(() => "NETWORK_MESSAGE"),
  ]).catch(() => "STUCK");
  const end = (await p.evaluate("window.__t.end")) as number;
  const ms = Date.now() - end;
  const text = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  const labels = { sample: /Sample data/.test(text), railcore: /Rail Core/.test(text) };
  await p.locator('[data-debug="pill"]').click().catch(() => undefined);
  const notes = (await p.locator('[data-debug="panel"]').innerText().catch(() => "")).split("\n").filter((l) => /train search|Rail Core|HTTP/.test(l)).slice(0, 3);
  console.log(JSON.stringify({ mode, outcome, msAfterSpeechEnd: ms, labels, debug: notes, ...(outcome === "STUCK" ? { url: p.url(), screen: text.slice(0, 300) } : {}) }));
  await b.close();
})();
