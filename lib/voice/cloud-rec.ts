// iPhone listening without Safari's speech recognizer.
// Safari (and Chrome on iPhone) only lets speech recognition start from a tap, so the automatic listen after a
// question ("Kab jaana hai?") heard nothing. This recorder needs no tap: it reads the microphone stream that was
// opened in the first mic tap (kept open for the visit), detects speech and the pause after it from the sound
// level, and sends the recorded words (16 kHz WAV) to /api/transcribe. It looks like a SpeechRecognition object to
// recognizer.ts, so endpointing, Home and cancel work the same way.
import { debugNote } from "../debug";

type Result = { transcript: string; confidence: number }[] & { isFinal: boolean };
type ResultEvent = { resultIndex: number; results: Result[] };

let sharedCtx: AudioContext | null = null;
/** Create/resume the audio context inside a tap (iPhone allows it only there); it is reused for the visit. */
export function unlockCloudAudio() {
  try {
    if (!sharedCtx) sharedCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (sharedCtx.state !== "running") void sharedCtx.resume().catch(() => undefined);
  } catch { /* no audio context */ }
}

const TARGET_RATE = 16000;
const END_SILENCE_MS = 900;
const MAX_MS = 12000;

export class CloudRec {
  lang = "hi-IN";
  continuous = true;
  interimResults = true;
  maxAlternatives = 1;
  oneShot = true;
  onresult: ((e: ResultEvent) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: ((e?: unknown) => void) | null = null;
  onlevel: ((l: number) => void) | null = null;
  onspeech: ((speaking: boolean) => void) | null = null;

  private stream: MediaStream;
  private src: MediaStreamAudioSourceNode | null = null;
  private proc: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private pre: Float32Array[] = [];
  private speaking = false;
  private speechMs = 0;
  private silentMs = 0;
  private totalMs = 0;
  private floor = 0.004;
  private done = false;
  private aborted = false;

  constructor(stream: MediaStream) { this.stream = stream; }

  start() {
    const ctx = sharedCtx;
    if (!ctx) { setTimeout(() => this.onerror?.({ error: "audio-capture" }), 0); return; }
    if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
    this.src = ctx.createMediaStreamSource(this.stream);
    this.proc = ctx.createScriptProcessor(4096, 1, 1);
    const rate = ctx.sampleRate;
    this.proc.onaudioprocess = (ev) => {
      if (this.done) return;
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      const ms = (data.length / rate) * 1000;
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      this.onlevel?.(Math.min(1, rms * 12));
      this.totalMs += ms;
      const loud = rms > Math.max(0.012, this.floor * 3);
      if (!this.speaking) {
        this.floor = this.floor * 0.95 + rms * 0.05;
        this.pre.push(data);
        if (this.pre.length > 4) this.pre.shift(); // keep ~0.35 s before speech so the first sound is not cut
        if (loud) { this.speechMs += ms; if (this.speechMs >= 120) { this.speaking = true; this.chunks.push(...this.pre); this.pre = []; this.onspeech?.(true); debugNote("iPhone mic: speech detected"); } }
        else this.speechMs = 0;
        return;
      }
      this.chunks.push(data);
      this.silentMs = loud ? 0 : this.silentMs + ms;
      if (this.silentMs >= END_SILENCE_MS || this.totalMs >= MAX_MS) this.stop();
    };
    this.src.connect(this.proc);
    this.proc.connect(ctx.destination); // required for onaudioprocess to run; output is silent (not written)
    debugNote("iPhone mic: recording from the open microphone (no tap needed)");
  }

  private teardown() {
    this.done = true;
    try { this.proc?.disconnect(); } catch { /* ignore */ }
    try { this.src?.disconnect(); } catch { /* ignore */ }
    if (this.proc) this.proc.onaudioprocess = null;
    this.onlevel?.(0);
  }

  abort() { this.aborted = true; this.teardown(); }

  /** Stop and transcribe what was said (if anything), then end. */
  stop() {
    if (this.done) return;
    this.teardown();
    if (!this.speaking || !this.chunks.length) { this.onend?.(); return; }
    const rate = sharedCtx?.sampleRate ?? 48000;
    const wav = encodeWav(this.chunks, rate);
    this.onspeech?.(false);
    debugNote(`iPhone mic: sending ${(wav.byteLength / 1024).toFixed(0)} KB to transcribe`);
    const t0 = Date.now();
    fetch(`/api/transcribe?lang=${encodeURIComponent(this.lang)}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { text?: string }) => {
        if (this.aborted) return;
        const text = String(j.text ?? "").trim();
        debugNote(`iPhone mic: transcribed in ${Date.now() - t0} ms: "${text.slice(0, 60)}"`);
        if (text) {
          const res = [{ transcript: text, confidence: 0.9 }] as Result;
          res.isFinal = true;
          this.onresult?.({ resultIndex: 0, results: [res] });
        }
        this.onend?.();
      })
      .catch((e) => {
        if (this.aborted) return;
        debugNote(`iPhone mic: transcribe failed (${(e as Error).message})`);
        this.onerror?.({ error: navigator.onLine ? "other" : "network" });
      });
  }
}

function encodeWav(chunks: Float32Array[], rate: number): ArrayBuffer {
  const len = chunks.reduce((a, c) => a + c.length, 0);
  const all = new Float32Array(len);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  const ratio = rate / TARGET_RATE;
  const n = Math.floor(len / ratio);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const w = (p: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, TARGET_RATE, true); v.setUint32(28, TARGET_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    // average the source samples for this output sample (simple low-pass while downsampling)
    const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
    let s = 0; for (let k = a; k < b; k++) s += all[k];
    const x = Math.max(-1, Math.min(1, s / Math.max(1, b - a)));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return buf;
}
