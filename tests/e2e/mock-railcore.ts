// Local stand-in for Rail Core (the key allows 100 calls a day), for repeatable tests of the real server code.
// Serves a recorded Rail Core answer for Delhi → Aligarh (any date); other routes get an empty list, so the app
// uses its labelled sample data. Usage: npx tsx tests/e2e/mock-railcore.ts [port], then start the app with
// RAILCORE_BASE_URL=http://localhost:<port>/v1
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const fixture = JSON.parse(readFileSync(new URL("../fixtures/railcore-ndls-aljn.json", import.meta.url), "utf8"));
const port = Number(process.argv[2] ?? 4010);
// MOCK_MODE=ok (default) | limit (every call answers 429 RATE_LIMITED) | timeout (never answers); can be changed
// while running: GET /mode/<name>
let mode = process.env.MOCK_MODE ?? "ok";
let calls = 0;
createServer((req, res) => {
  const u = new URL(req.url ?? "/", "http://x");
  res.setHeader("content-type", "application/json");
  if (u.pathname.startsWith("/mode/")) { mode = u.pathname.slice(6); calls = 0; return res.end(JSON.stringify({ mode })); }
  if (u.pathname === "/calls") return res.end(JSON.stringify({ calls, mode }));
  if (u.pathname === "/v1/routes/trains") {
    calls++;
    if (mode === "limit") { res.statusCode = 429; return res.end(JSON.stringify({ success: false, error: { code: "RATE_LIMITED", message: "Daily rate limit exceeded" } })); }
    if (mode === "timeout") return; // never answers
    console.log(`trains ${u.searchParams.get("from")}-${u.searchParams.get("to")} ${u.searchParams.get("date")}`);
    const from = u.searchParams.get("from"), to = u.searchParams.get("to"), date = u.searchParams.get("date");
    const hit = from === "NDLS" && to === "ALJN";
    const body = hit ? { ...fixture, data: { ...fixture.data, journey_date: date } } : { success: true, data: { trains: [] } };
    setTimeout(() => res.end(JSON.stringify(body)), 900); // about Rail Core's real response time
    return;
  }
  if (u.pathname === "/v1/stations/search") return res.end(JSON.stringify({ success: true, data: { stations: [] } }));
  res.statusCode = 404;
  res.end(JSON.stringify({ success: false }));
}).listen(port, () => console.log(`mock Rail Core on ${port}`));
