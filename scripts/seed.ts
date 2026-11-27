// Seeds the sample trains through the Supabase REST API with the server secret key (tables must exist:
// run supabase/migrations/0001_init.sql first). Usage: npx tsx scripts/seed.ts   (reads .env, prints no secrets)
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { SAMPLE_TRAINS, station } from "../lib/sample-data";

for (const line of readFileSync(".env", "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const rows = SAMPLE_TRAINS.map((t) => ({
  number: t.number, name: t.name, runs_on: t.runsOn, from_code: t.from, from_name: station(t.from).name, to_code: t.to, to_name: station(t.to).name,
  departure: t.departure, arrival: t.arrival, arrival_day_offset: t.arrivalDayOffset, platform: t.platform, classes: t.classes, route: `${t.from}-${t.to}`,
  details: { shortName: t.shortName, spokenName: t.spokenName, selectName: t.selectName ?? "", runsLabel: t.runsLabel, primaryClass: t.primaryClass, speedLabel: t.speedLabel ?? "", cateringMeals: t.cateringMeals ?? "" },
  source: "Sample data",
}));
const { error, count } = await db.from("sample_trains").upsert(rows, { onConflict: "number", count: "exact" });
if (error) { console.error("seed failed:", error.code, error.message); process.exit(1); }
console.log(`seeded ${count ?? rows.length} sample trains`);
