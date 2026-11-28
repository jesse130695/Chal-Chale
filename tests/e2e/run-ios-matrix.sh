#!/usr/bin/env bash
# iOS-style voice test: 4 sentences × 3 iPhone sizes × WebKit and Chromium. Prints one JSON line per case and a summary.
# Usage: tests/e2e/run-ios-matrix.sh [baseUrl]   (start the app first; see tests/e2e/mock-railcore.ts for a local Rail Core)
BASE="${1:-http://localhost:3002}"
OUT="$(mktemp)"
for e in ${ENGINES:-webkit chromium}; do for v in 375x667 390x844 430x932; do
for s in "kal Delhi se Aligarh jana hai" "mujhe kal Delhi se Aligarh jana hai, koi train ho to batao" "मुझे दिल्ली से अलीगढ़ जाना है कल के लिए ट्रेन बताओ" "I want to go from Delhi to Aligarh tomorrow, show me trains"; do
  timeout 90 npx tsx tests/e2e/ios-voice.ts "$BASE" "$s" --engine=$e --viewport=$v 2>&1 | tail -1 | tee -a "$OUT"
done; done; done
python3 -I - "$OUT" <<'PY'
import json, sys
rows = [json.loads(l) for l in open(sys.argv[1]) if l.startswith("{")]
def ok(d):
    return (d["outcome"] == "RESULTS" and d["submitMsAfterSpeechEnd"] is not None and d["submitMsAfterSpeechEnd"] <= 1200
            and d["resultsMsAfterSpeechEnd"] <= 3000 and (d.get("processingMsAfterSpeechEnd") or 9999) <= 600 and d["recognizerStarts"] == 1 and not d["echoTranscribed"]
            and d["voiceScreenFitsWithoutScroll"] and d["layout"]["smallTargets"] == 0 and d["consistency"]["sameCount"]
            and len(d["userMessages"]) == 1 and d["pageErrors"] == 0)
n = sum(ok(d) for d in rows)
print(f"iOS-style matrix: {n}/{len(rows)} passed")
sys.exit(0 if rows and n == len(rows) else 1)
PY
