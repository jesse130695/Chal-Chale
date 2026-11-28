#!/usr/bin/env bash
# Restart the local app against the Rail Core stand-in, with an empty test cache and call counter.
# Usage: tests/e2e/restart-local.sh [mock mode: ok|limit|timeout]
cd "$(dirname "$0")/../.."
fuser -k 3002/tcp >/dev/null 2>&1
fuser 4010/tcp >/dev/null 2>&1 || (nohup npx tsx tests/e2e/mock-railcore.ts 4010 > /tmp/mock.log 2>&1 &)
sleep 1
curl -s "localhost:4010/mode/${1:-ok}" >/dev/null
set -a; . ./.env; set +a
timeout 60 npx tsx tests/e2e/clear-test-cache.ts
(TRAIN_SOURCE=railcore RAILCORE_BASE_URL=http://localhost:4010/v1 nohup npx next start -p 3002 > /tmp/srv.log 2>&1 &)
for i in $(seq 30); do curl -sf -o /dev/null localhost:3002/assistant && break; sleep 1; done
echo "local app ready (mock: ${1:-ok})"
