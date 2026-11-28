import openpyxl, json, re, sys
wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
st = list(wb["Railway_Stations"].iter_rows(values_only=True))[1:]
ci = list(wb["Cities"].iter_rows(values_only=True))[1:]
stations = []
for r in st:
    if not r or not r[1]: continue
    code, hl, hi, en, chl, chi, cen = [ (x or "").strip() for x in r[1:8] ]
    stations.append({"code": code.upper(), "nameHl": hl, "nameHi": hi, "nameEn": en, "cityHl": chl, "cityHi": chi, "cityEn": cen})
cities = []
for r in ci:
    if not r or not r[1]: continue
    hl, hi, en, state = [(x or "").strip() for x in (r[1], r[2], r[3], r[6])]
    cities.append({"hl": hl, "hi": hi, "en": en, "state": state})
print(len(stations), len(cities), file=sys.stderr)
out = "// Generated from docs/India_Location_Railway_Master_Reference_2026.xlsx (Railway_Stations and Cities sheets).\n// Regenerate with scripts/gen-sheet-places.py. Do not edit by hand.\n"
out += "export const SHEET_STATIONS: { code: string; nameHl: string; nameHi: string; nameEn: string; cityHl: string; cityHi: string; cityEn: string }[] = " + json.dumps(stations, ensure_ascii=False) + ";\n"
out += "export const SHEET_CITIES: { hl: string; hi: string; en: string; state: string }[] = " + json.dumps(cities, ensure_ascii=False) + ";\n"
open(sys.argv[2], "w").write(out)
