// Hindi-aware sound-alike keys for station matching. Speech recognition mishears place names ("varnan",
// "pranasi" for Varanasi); a key that ignores vowels, aspiration and v/b/w swaps brings them close again.
// Devanagari is transliterated first, so "वाराणसी" and "varanasi" share one key.

const DEV: Record<string, string> = {
  अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri",
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri",
  "ं": "n", "ँ": "n", "ः": "h", "्": "", "़": "",
  क़: "k", ख़: "kh", ग़: "g", ज़: "z", ड़: "r", ढ़: "rh", फ़: "f",
};

export function translit(s: string): string {
  return [...s.normalize("NFC")].map((ch) => DEV[ch] ?? ch).join("");
}

/** Sound-alike key: Roman letters, aspiration and doubled letters removed, vowels kept only at the start. */
export function soundKey(word: string): string {
  let w = translit(word.toLowerCase()).replace(/[^a-z]/g, "");
  if (!w) return "";
  w = w
    .replace(/ph/g, "f").replace(/bh/g, "b").replace(/kh/g, "k").replace(/gh/g, "g").replace(/jh/g, "j")
    .replace(/chh|ch/g, "c").replace(/th/g, "t").replace(/dh/g, "d").replace(/sh/g, "s").replace(/z/g, "j")
    .replace(/q/g, "k").replace(/w/g, "v").replace(/ck/g, "k").replace(/x/g, "ks");
  const first = w[0];
  const rest = w.slice(1).replace(/[aeiouyh]/g, "");
  const key = (/[aeiou]/.test(first) ? "a" : first) + rest;
  return key.replace(/(.)\1+/g, "$1"); // doubled letters
}

export function lev(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** 0 (same) … 1 (unrelated): the better of spelling distance and sound-alike distance. */
export function placeDistance(heard: string, alias: string): number {
  const h = translit(heard.toLowerCase());
  const a = translit(alias.toLowerCase());
  const spell = lev(h, a) / Math.max(h.length, a.length, 1);
  const kh = soundKey(heard);
  const ka = soundKey(alias);
  const sound = kh && ka ? lev(kh, ka) / Math.max(kh.length, ka.length, 1) : 1;
  let best = Math.min(spell, sound * 0.9);
  // clipped words ("वसी" for वाराणसी, "varsi"): same first and last sound and the heard sounds in order
  if (kh.length >= 2 && ka.length >= 3 && kh[0] === ka[0] && kh.at(-1) === ka.at(-1) && isSubsequence(kh, ka)) best = Math.min(best, 0.35);
  return best;
}

function isSubsequence(a: string, b: string) {
  let i = 0;
  for (const ch of b) if (ch === a[i]) i++;
  return i === a.length;
}
