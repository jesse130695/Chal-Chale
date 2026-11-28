import { STATIONS } from "../lib/sample-data";
import { SHEET_CITIES } from "../lib/sheet-places";
import { parseLocal } from "../lib/nlu-local";
console.log("stations:", STATIONS.length, "aliases:", STATIONS.reduce((n, s) => n + s.aliases.length, 0));
let ok = 0; const miss: string[] = [];
for (const c of SHEET_CITIES) { const p = parseLocal(`Delhi se ${c.hi} jana hai`, "2026-11-28"); if (p.to && p.to !== "NDLS") ok++; else if (!/Dilli|Delhi/.test(c.en)) miss.push(c.en); }
console.log("sheet cities recognised by Hindi name:", ok, "/", SHEET_CITIES.length, "missing:", miss.length, miss.join(" | "));
