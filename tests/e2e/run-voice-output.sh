#!/usr/bin/env bash
# Spoken output: line 1 inside the mic tap, every line spoken, browser-voice fallback when Gemini fails, is slow,
# or play() is rejected. WebKit and Chromium. Usage: tests/e2e/run-voice-output.sh [baseUrl]
BASE="${1:-http://localhost:3002}"
fail=0
for e in ${ENGINES:-webkit chromium}; do for m in ok fail slow reject; do
  out=$(timeout 150 npx tsx tests/e2e/voice-output.ts "$BASE" --gemini=$m --engine=$e --viewport=375x667 | tail -1)
  echo "$out" | python3 -I -c "
import json, sys
d = json.loads(sys.stdin.read())
ok = not d.get('error') and d['firstLineInsideTap'] and d['micOpenedAfterLine1'] and all(d['lines'].values()) and not d['pageErrors'] and (d['gemini'] != 'fail' or d['geminiPlayCalls'] == 0)
print(('PASS' if ok else 'FAIL'), '$e', '$m', json.dumps(d.get('lines', d.get('error'))))
sys.exit(0 if ok else 1)" || fail=1
done; done
exit $fail
