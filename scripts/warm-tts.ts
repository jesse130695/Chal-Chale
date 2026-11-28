// Pre-generates the cached fixed phrase lines (1, 3, 9, 10, 13-18) in every reply language via /api/speak.
// Usage: npx tsx scripts/warm-tts.ts [baseUrl]
import { PHRASES, renderPhrase, ttsLangFor, type PhraseId } from "../lib/voice/phrases";
const base = process.argv[2] ?? "http://localhost:3000";
const langs = ["hinglish", "hindi", "english"] as const;
let ok = 0, fail = 0;
async function main() {
for (const id of Object.keys(PHRASES) as PhraseId[]) {
  if (!PHRASES[id].fixed) continue;
  for (const lang of langs) {
    const l = ttsLangFor(id, lang);
    const { tts } = renderPhrase(id, l);
    const check = await fetch(`${base}/api/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: tts, language: l, phraseId: id, cacheOnly: true }) });
    if (check.status === 200) { ok++; console.log(id, l, "cached"); continue; }
    if (process.argv.includes("--check")) { fail++; console.log(id, l, "missing"); continue; }
    const res = await fetch(`${base}/api/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: tts, language: l, phraseId: id }) });
    res.ok ? ok++ : fail++;
    await new Promise((r) => setTimeout(r, 7500));
    console.log(id, l, res.status, res.headers.get("x-tts-cache"));
  }
}
console.log(`done: ${ok} ok, ${fail} failed`);
}
main();
