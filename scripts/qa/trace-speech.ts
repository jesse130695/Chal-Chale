// Traces every speech step in WebKit (iPhone profile): /api/speak requests, <audio>.play() results, speechSynthesis calls.
import { webkit, devices } from "playwright";
const base = process.argv[2] ?? "https://chal-chale.vercel.app";
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ ...devices["iPhone 13"] });
  await ctx.addInitScript({ content: `
    window.__log = [];
    var L = function (s) { window.__log.push(Math.round(performance.now()) + " " + s); };
    var op = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { var src = (this.src || "").slice(0, 30); L("audio.play " + src); var el = this; if (!el.__traced) { el.__traced = 1; ["playing","ended","error","pause","abort","emptied","stalled","waiting"].forEach(function (ev) { el.addEventListener(ev, function () { L("audio event " + ev + " t=" + el.currentTime.toFixed(2) + " dur=" + el.duration + (el.error ? " err=" + el.error.code : "")); }); }); }
    var p = op.call(this); p.then(function () { L("audio.play resolved " + src); }, function (e) { L("audio.play rejected " + e.name + " " + src); }); return p; };
    if (window.speechSynthesis) { var sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = function (u) { L("synth.speak '" + u.text.slice(0, 40) + "' vol=" + u.volume); u.addEventListener("start", function(){L("synth start")}); u.addEventListener("end", function(){L("synth end")}); u.addEventListener("error", function(e){L("synth error " + e.error)}); return sp(u); };
      var sc = speechSynthesis.cancel.bind(speechSynthesis); speechSynthesis.cancel = function () { L("synth.cancel"); return sc(); }; }
    else L("NO speechSynthesis");
    var fakeGum = function () { var C = window.AudioContext || window.webkitAudioContext; var c = new C(); var o = c.createOscillator(); var g = c.createGain(); g.gain.value = 0; var d = c.createMediaStreamDestination(); o.connect(g); g.connect(d); o.start(); return Promise.resolve(d.stream); };
    try { Object.defineProperty(MediaDevices.prototype, "getUserMedia", { value: fakeGum, configurable: true, writable: true }); } catch (e) {}
    function R() {} R.prototype.start = function () { var s = this; L("rec.start"); var w = "kal Delhi se Varanasi jana hai".split(" "), i = 0; s._iv = setInterval(function () { i++; var r = [{ transcript: w.slice(0, i).join(" "), confidence: 0 }]; r.isFinal = false; s.onresult && s.onresult({ resultIndex: 0, results: [r] }); if (i >= w.length) clearInterval(s._iv); }, 220); };
    R.prototype.stop = function () { clearInterval(this._iv); L("rec.stop"); }; R.prototype.abort = function () { clearInterval(this._iv); L("rec.abort"); };
    Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: R, configurable: true, writable: true });
  ` });
  const p = await ctx.newPage();
  p.on("request", (r) => { if (r.url().includes("/api/speak")) console.log("→ speak", r.postData()?.slice(0, 120)); });
  p.on("response", async (r) => { if (r.url().includes("/api/speak")) console.log("← speak", r.status(), r.headers()["content-type"], r.headers()["x-tts-cache"] ?? ""); });
  await p.goto(base + "/assistant?debug=1", { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Tap mic to speak" }).click();
  await p.waitForTimeout(12000);
  console.log((await p.evaluate("window.__log") as string[]).join("\n"));
  console.log("panel:", (await p.getByRole("status").filter({ hasText: "debug" }).innerText().catch(() => "")).replace(/\n/g, " | "));
  await b.close();
})();
