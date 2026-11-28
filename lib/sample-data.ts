import { STATION_VARIANTS } from "./station-variants";
import { MORE_STATIONS } from "./stations-more";
import { SHEET_CITIES, SHEET_STATIONS } from "./sheet-places";
import { NO_STATION, SHEET_CITY_CODES } from "./sheet-codes";
import type { Station, Train, Traveller } from "./types";

// SAMPLE DATA. Times, fares and seat statuses are illustrative, follow the reference screens and are
// not checked against the live railway timetable. Every train carries source "Sample data".

// Station lexicon: Roman, Devanagari and station-code forms for each city (Delhi covers the Delhi stations through
// Rail Core's city match). Anything not listed is resolved on the server through the Rail Core stations search.
export const STATIONS: Station[] = [
  { code: "NDLS", name: "New Delhi", city: "Delhi", hi: "दिल्ली", aliases: ["new delhi", "delhi", "dilli", "dehli", "nai dilli", "ndls", "delhi junction", "old delhi", "dli", "nizamuddin", "hazrat nizamuddin", "nzm", "anand vihar", "anvt", "दिल्ली", "नई दिल्ली", "देहली", "पुरानी दिल्ली", "निज़ामुद्दीन", "आनंद विहार"] },
  { code: "BSB", name: "Varanasi Jn", city: "Varanasi", hi: "वाराणसी", aliases: ["varanasi", "varanasee", "banaras", "benaras", "benares", "kashi", "bsb", "वाराणसी", "बनारस", "काशी"] },
  { code: "CSMT", name: "Mumbai CSMT", city: "Mumbai", hi: "मुंबई", aliases: ["mumbai", "bombay", "bambai", "cst", "csmt", "mumbai central", "dadar", "ltt", "मुंबई", "बम्बई", "बंबई"] },
  { code: "PUNE", name: "Pune Jn", city: "Pune", hi: "पुणे", aliases: ["pune", "poona", "puna", "पुणे"] },
  { code: "MAO", name: "Madgaon", city: "Goa", hi: "गोवा", aliases: ["goa", "madgaon", "margao", "mao", "गोवा", "मडगांव"] },
  { code: "SBC", name: "KSR Bengaluru", city: "Bangalore", hi: "बेंगलुरु", aliases: ["bangalore", "bengaluru", "banglore", "sbc", "ksr bengaluru", "बेंगलुरु", "बंगलौर", "बैंगलोर", "बेंगलूरु"] },
  { code: "MAS", name: "Chennai Central", city: "Chennai", hi: "चेन्नई", aliases: ["chennai", "madras", "mas", "चेन्नई", "मद्रास"] },
  { code: "ALJN", name: "Aligarh Jn", city: "Aligarh", hi: "अलीगढ़", aliases: ["aligarh", "aligad", "aligarh junction", "aljn", "अलीगढ़", "अलीगढ"] },
  { code: "AGC", name: "Agra Cantt", city: "Agra", hi: "आगरा", aliases: ["agra", "agra cantt", "agra cantonment", "agc", "आगरा"] },
  { code: "LKO", name: "Lucknow", city: "Lucknow", hi: "लखनऊ", aliases: ["lucknow", "lakhnau", "lko", "lucknow charbagh", "लखनऊ", "लखनउ"] },
  { code: "CNB", name: "Kanpur Central", city: "Kanpur", hi: "कानपुर", aliases: ["kanpur", "cnb", "kanpur central", "कानपुर"] },
  { code: "PRYJ", name: "Prayagraj Jn", city: "Prayagraj", hi: "प्रयागराज", aliases: ["prayagraj", "allahabad", "pryj", "प्रयागराज", "इलाहाबाद"] },
  { code: "JP", name: "Jaipur Jn", city: "Jaipur", hi: "जयपुर", aliases: ["jaipur", "pink city", "जयपुर"] },
  { code: "PNBE", name: "Patna Jn", city: "Patna", hi: "पटना", aliases: ["patna", "pnbe", "पटना"] },
  { code: "HWH", name: "Howrah Jn", city: "Kolkata", hi: "कोलकाता", aliases: ["kolkata", "calcutta", "howrah", "hwh", "कोलकाता", "हावड़ा", "कलकत्ता"] },
  { code: "BPL", name: "Bhopal Jn", city: "Bhopal", hi: "भोपाल", aliases: ["bhopal", "bpl", "भोपाल"] },
  { code: "ADI", name: "Ahmedabad Jn", city: "Ahmedabad", hi: "अहमदाबाद", aliases: ["ahmedabad", "amdavad", "adi", "अहमदाबाद"] },
  { code: "SC", name: "Secunderabad Jn", city: "Hyderabad", hi: "हैदराबाद", aliases: ["hyderabad", "secunderabad", "hyd", "हैदराबाद", "सिकंदराबाद"] },
  { code: "ASR", name: "Amritsar Jn", city: "Amritsar", hi: "अमृतसर", aliases: ["amritsar", "asr", "अमृतसर"] },
  { code: "CDG", name: "Chandigarh", city: "Chandigarh", hi: "चंडीगढ़", aliases: ["chandigarh", "cdg", "चंडीगढ़", "चंडीगढ"] },
  { code: "DDN", name: "Dehradun", city: "Dehradun", hi: "देहरादून", aliases: ["dehradun", "ddn", "देहरादून"] },
  { code: "HW", name: "Haridwar Jn", city: "Haridwar", hi: "हरिद्वार", aliases: ["haridwar", "hardwar", "हरिद्वार"] },
  { code: "GKP", name: "Gorakhpur Jn", city: "Gorakhpur", hi: "गोरखपुर", aliases: ["gorakhpur", "gkp", "गोरखपुर"] },
  { code: "AY", name: "Ayodhya Dham Jn", city: "Ayodhya", hi: "अयोध्या", aliases: ["ayodhya", "ayodhya dham", "अयोध्या"] },
  { code: "MTJ", name: "Mathura Jn", city: "Mathura", hi: "मथुरा", aliases: ["mathura", "mtj", "vrindavan", "मथुरा", "वृंदावन"] },
  { code: "VGLJ", name: "Jhansi", city: "Jhansi", hi: "झांसी", aliases: ["jhansi", "vglj", "झांसी", "झाँसी"] },
  { code: "GWL", name: "Gwalior", city: "Gwalior", hi: "ग्वालियर", aliases: ["gwalior", "gwl", "ग्वालियर"] },
  { code: "INDB", name: "Indore Jn", city: "Indore", hi: "इंदौर", aliases: ["indore", "indb", "इंदौर"] },
  { code: "NGP", name: "Nagpur", city: "Nagpur", hi: "नागपुर", aliases: ["nagpur", "ngp", "नागपुर"] },
  { code: "ST", name: "Surat", city: "Surat", hi: "सूरत", aliases: ["surat", "सूरत"] },
  { code: "BRC", name: "Vadodara Jn", city: "Vadodara", hi: "वडोदरा", aliases: ["vadodara", "baroda", "brc", "वडोदरा", "बड़ौदा"] },
  { code: "BBS", name: "Bhubaneswar", city: "Bhubaneswar", hi: "भुवनेश्वर", aliases: ["bhubaneswar", "bhubaneshwar", "bbs", "भुवनेश्वर"] },
  { code: "PURI", name: "Puri", city: "Puri", hi: "पुरी", aliases: ["puri", "पुरी"] },
  { code: "GHY", name: "Guwahati", city: "Guwahati", hi: "गुवाहाटी", aliases: ["guwahati", "gauhati", "ghy", "गुवाहाटी"] },
  { code: "RNC", name: "Ranchi", city: "Ranchi", hi: "रांची", aliases: ["ranchi", "rnc", "रांची", "राँची"] },
  { code: "JAT", name: "Jammu Tawi", city: "Jammu", hi: "जम्मू", aliases: ["jammu", "jammu tawi", "jat", "जम्मू"] },
  { code: "SVDK", name: "Shri Mata Vaishno Devi Katra", city: "Katra", hi: "कटरा", aliases: ["katra", "vaishno devi", "svdk", "कटरा", "वैष्णो देवी"] },
  { code: "UDZ", name: "Udaipur City", city: "Udaipur", hi: "उदयपुर", aliases: ["udaipur", "udz", "उदयपुर"] },
  { code: "JU", name: "Jodhpur Jn", city: "Jodhpur", hi: "जोधपुर", aliases: ["jodhpur", "जोधपुर"] },
  { code: "AII", name: "Ajmer Jn", city: "Ajmer", hi: "अजमेर", aliases: ["ajmer", "aii", "अजमेर"] },
  { code: "ERS", name: "Ernakulam Jn", city: "Kochi", hi: "कोच्चि", aliases: ["kochi", "cochin", "ernakulam", "ers", "कोच्चि", "कोचीन", "एर्नाकुलम"] },
  { code: "TVC", name: "Thiruvananthapuram Central", city: "Thiruvananthapuram", hi: "तिरुवनंतपुरम", aliases: ["thiruvananthapuram", "trivandrum", "tvc", "तिरुवनंतपुरम", "त्रिवेंद्रम"] },
  { code: "MYS", name: "Mysuru Jn", city: "Mysuru", hi: "मैसूर", aliases: ["mysuru", "mysore", "mys", "मैसूर", "मैसूरु"] },
  { code: "CBE", name: "Coimbatore Jn", city: "Coimbatore", hi: "कोयंबटूर", aliases: ["coimbatore", "cbe", "कोयंबटूर"] },
  { code: "MDU", name: "Madurai Jn", city: "Madurai", hi: "मदुरै", aliases: ["madurai", "mdu", "मदुरै"] },
  { code: "VSKP", name: "Visakhapatnam", city: "Visakhapatnam", hi: "विशाखापत्तनम", aliases: ["visakhapatnam", "vizag", "vskp", "विशाखापत्तनम"] },
  { code: "BZA", name: "Vijayawada Jn", city: "Vijayawada", hi: "विजयवाड़ा", aliases: ["vijayawada", "bza", "विजयवाड़ा"] },
  { code: "R", name: "Raipur Jn", city: "Raipur", hi: "रायपुर", aliases: ["raipur", "रायपुर"] },
  { code: "BE", name: "Bareilly", city: "Bareilly", hi: "बरेली", aliases: ["bareilly", "बरेली"] },
  { code: "MTC", name: "Meerut City", city: "Meerut", hi: "मेरठ", aliases: ["meerut", "mtc", "मेरठ"] },
  { code: "MB", name: "Moradabad", city: "Moradabad", hi: "मुरादाबाद", aliases: ["moradabad", "मुरादाबाद"] },
  { code: "GAYA", name: "Gaya Jn", city: "Gaya", hi: "गया", aliases: ["gaya", "गया"] },
  { code: "SDAH", name: "Sealdah", city: "Kolkata", hi: "सियालदह", aliases: ["sealdah", "sdah", "सियालदह"] },
  { code: "GZB", name: "Ghaziabad", city: "Ghaziabad", hi: "गाज़ियाबाद", aliases: ["ghaziabad", "gzb", "गाज़ियाबाद", "गाजियाबाद"] },
];

// more cities with their Hindi names (lib/stations-more.ts)
for (const st of MORE_STATIONS) if (!STATIONS.some((x) => x.code === st.code)) STATIONS.push(st);

// spoken variants, old names and common mishearings (lib/station-variants.ts)
for (const st of STATIONS) {
  for (const v of STATION_VARIANTS[st.code] ?? []) if (!st.aliases.includes(v)) st.aliases.push(v);
}

/** Places the traveller may name that have no railway station (honest answer, nearest city with one). */
export const NO_STATION_PLACES = new Map<string, { city: string; hi: string; nearest: string | null }>();

// The India location & railway master reference (docs/…xlsx → lib/sheet-places.ts): station names and city
// names in Hinglish, Hindi and English. A station in a city the lexicon already has joins that city (searches
// cover every station of a city); a new city becomes a new station. A name already used by another station is
// never added twice.
{
  const owner = new Map<string, string>();
  for (const st of STATIONS) for (const a of st.aliases) owner.set(a.toLowerCase(), st.code);
  const cityKey = (x: string) => x.toLowerCase().replace(/\s*\(.*\)\s*/g, "").replace(/^new /, "").replace(/ (jn|junction|cantt|city|central|terminus|t)\.?$/g, "").trim();
  const byCity = new Map<string, Station>();
  for (const st of STATIONS) byCity.set(cityKey(st.city), st);
  byCity.set("delhi", STATIONS.find((x) => x.code === "NDLS")!);
  const add = (st: Station, names: string[]) => {
    for (const raw of names) {
      const n = raw.trim().toLowerCase().replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
      if ((n.length < 3 && !/[\u0900-\u097F]/.test(n)) || n.length < 2 || owner.has(n)) continue; // "मऊ" is a real name
      owner.set(n, st.code);
      st.aliases.push(n);
    }
  };
  for (const r of SHEET_STATIONS) {
    const cityOwner = owner.get(r.cityHi.toLowerCase()) || owner.get(r.cityEn.toLowerCase());
    const existing = STATIONS.find((x) => x.code === r.code) ?? byCity.get(cityKey(r.cityEn)) ?? byCity.get(cityKey(r.cityHl)) ?? (cityOwner ? STATIONS.find((x) => x.code === cityOwner) : undefined);
    const names = [r.nameEn, r.nameHl, r.nameHi, r.cityEn, r.cityHl, r.cityHi, r.code.length >= 3 ? r.code : ""];
    if (existing) { add(existing, names); continue; }
    const st: Station = { code: r.code, name: r.nameEn, city: r.cityEn.replace(/\s*\(.*\)/, ""), hi: r.cityHi || r.nameHi, aliases: [] };
    STATIONS.push(st);
    byCity.set(cityKey(st.city), st);
    add(st, names);
  }
  // city names in Hindi and Hinglish for every city that has a station (sheet, lexicon, or lib/sheet-codes.ts)
  for (const c of SHEET_CITIES) {
    let st = byCity.get(cityKey(c.en)) ?? byCity.get(cityKey(c.hl));
    const code = SHEET_CITY_CODES[c.en];
    if (!st && code) {
      st = STATIONS.find((x) => x.code === code);
      if (!st) {
        st = { code, name: c.en, city: c.en, hi: c.hi, aliases: [] };
        STATIONS.push(st);
      }
      byCity.set(cityKey(c.en), st);
    }
    if (st) add(st, [c.en, c.hl, c.hi, code && code.length >= 3 && st.code === code ? code : ""]);
    else if (c.en in NO_STATION) {
      for (const n of [c.en, c.hl, c.hi]) {
        const k = n.trim().toLowerCase();
        if (k.length >= 2 && !owner.has(k)) { NO_STATION_PLACES.set(k, { city: c.en, hi: c.hi, nearest: NO_STATION[c.en] }); owner.set(k, ""); }
      }
    }
  }
}

// variants for stations the sheet added (second pass; never a name another station already has)
{
  const owned = new Set(STATIONS.flatMap((x) => x.aliases));
  for (const st of STATIONS) for (const v of STATION_VARIANTS[st.code] ?? []) if (!owned.has(v)) { st.aliases.push(v); owned.add(v); }
}


// Stations learnt at run time (Rail Core results and station search); never throws for an unknown code.
const EXTRA = new Map<string, Station>();

export function registerStations(list: { code: string; name: string; city: string; hi?: string }[] | undefined | null) {
  for (const s of list ?? []) {
    if (!s?.code || STATIONS.some((x) => x.code === s.code)) continue;
    EXTRA.set(s.code, { code: s.code, name: s.name || s.code, city: s.city || s.name || s.code, hi: s.hi, aliases: [] });
  }
}

export function learnedStations(): { code: string; name: string; city: string; hi?: string }[] {
  return [...EXTRA.values()].map(({ code, name, city, hi }) => ({ code, name, city, hi }));
}

export function station(code: string): Station {
  return STATIONS.find((x) => x.code === code) ?? EXTRA.get(code) ?? { code, name: code, city: code, aliases: [] };
}

export function isKnownStation(code: string | undefined | null): boolean {
  return Boolean(code && (STATIONS.some((x) => x.code === code) || EXTRA.has(code)));
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const SAMPLE_TRAINS: Train[] = [
  {
    number: "22436",
    name: "Vande Bharat Express",
    shortName: "VANDE BHARAT EXP",
    spokenName: "Vande Bharat",
    runsOn: [0, 1, 2, 3, 5, 6],
    runsLabel: "Daily except Thu",
    from: "NDLS",
    to: "BSB",
    departure: "06:00",
    arrival: "14:00",
    arrivalDayOffset: 0,
    platform: "16",
    speedLabel: "Up to 130 km/h",
    primaryClass: "CC",
    cateringMeals: "Breakfast + Lunch",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 1420, catering: 330, surcharge: 65, status: { kind: "AVL", count: 42 },
        seats: [
          { id: "C4-42", coach: "C4", number: 42, position: "Window" },
          { id: "C4-43", coach: "C4", number: 43, position: "Middle" },
          { id: "C4-44", coach: "C4", number: 44, position: "Aisle" },
        ],
      },
      {
        code: "EC", label: "EC (Executive Chair)", longLabel: "Executive Chair Car",
        base: 2610, catering: 400, surcharge: 75, status: { kind: "AVL", count: 9 },
        seats: [
          { id: "E1-21", coach: "E1", number: 21, position: "Window" },
          { id: "E1-22", coach: "E1", number: 22, position: "Aisle" },
          { id: "E1-23", coach: "E1", number: 23, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "14258",
    name: "Kashi Vishwanath Express",
    shortName: "KASHI V. EXPRESS",
    spokenName: "Kashi Vishwanath Express",
    selectName: "Kashi Express",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "NDLS",
    to: "BSB",
    departure: "21:25",
    arrival: "11:05",
    arrivalDayOffset: 1,
    platform: "5",
    primaryClass: "3A",
    source: "Sample data",
    classes: [
      {
        code: "3A", label: "3A (3rd AC Tier)", longLabel: "3rd AC Tier",
        base: 1085, catering: 0, surcharge: 125, status: { kind: "RAC", count: 12 },
        seats: [
          { id: "B2-31", coach: "B2", number: 31, position: "Lower" },
          { id: "B2-32", coach: "B2", number: 32, position: "Middle" },
          { id: "B2-33", coach: "B2", number: 33, position: "Upper" },
        ],
      },
      {
        code: "SL", label: "SL (Sleeper)", longLabel: "Sleeper",
        base: 420, catering: 0, surcharge: 30, status: { kind: "WL", count: 18 },
        seats: [
          { id: "S5-14", coach: "S5", number: 14, position: "Lower" },
          { id: "S5-15", coach: "S5", number: 15, position: "Middle" },
          { id: "S5-16", coach: "S5", number: 16, position: "Upper" },
        ],
      },
    ],
  },
  {
    number: "22416",
    name: "Vande Bharat Express",
    shortName: "VANDE BHARAT EXP",
    spokenName: "Vande Bharat",
    runsOn: [0, 1, 2, 4, 5, 6],
    runsLabel: "Daily except Wed",
    from: "NDLS",
    to: "BSB",
    departure: "15:00",
    arrival: "23:05",
    arrivalDayOffset: 0,
    platform: "14",
    speedLabel: "Up to 130 km/h",
    primaryClass: "CC",
    cateringMeals: "Snacks + Dinner",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 1395, catering: 310, surcharge: 65, status: { kind: "AVL", count: 17 },
        seats: [
          { id: "C2-18", coach: "C2", number: 18, position: "Window" },
          { id: "C2-19", coach: "C2", number: 19, position: "Middle" },
          { id: "C2-20", coach: "C2", number: 20, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "12560",
    name: "Shiv Ganga Express",
    shortName: "SHIV GANGA EXP",
    spokenName: "Shiv Ganga Express",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "NDLS",
    to: "BSB",
    departure: "20:05",
    arrival: "08:30",
    arrivalDayOffset: 1,
    platform: "9",
    primaryClass: "3A",
    source: "Sample data",
    classes: [
      {
        code: "3A", label: "3A (3rd AC Tier)", longLabel: "3rd AC Tier",
        base: 1150, catering: 0, surcharge: 125, status: { kind: "WL", count: 24 },
        seats: [
          { id: "B4-11", coach: "B4", number: 11, position: "Lower" },
          { id: "B4-12", coach: "B4", number: 12, position: "Middle" },
          { id: "B4-13", coach: "B4", number: 13, position: "Upper" },
        ],
      },
      {
        code: "2A", label: "2A (2nd AC Tier)", longLabel: "2nd AC Tier",
        base: 1640, catering: 0, surcharge: 125, status: { kind: "AVL", count: 6 },
        seats: [
          { id: "A1-07", coach: "A1", number: 7, position: "Lower" },
          { id: "A1-08", coach: "A1", number: 8, position: "Upper" },
          { id: "A1-10", coach: "A1", number: 10, position: "Side lower" },
        ],
      },
    ],
  },
  // Discover routes
  {
    number: "22229",
    name: "Vande Bharat Express",
    shortName: "VANDE BHARAT EXP",
    spokenName: "Vande Bharat",
    runsOn: [0, 1, 2, 3, 4, 6],
    runsLabel: "Daily except Fri",
    from: "CSMT",
    to: "MAO",
    departure: "05:25",
    arrival: "13:10",
    arrivalDayOffset: 0,
    platform: "18",
    speedLabel: "Up to 110 km/h",
    primaryClass: "CC",
    cateringMeals: "Breakfast + Lunch",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 1300, catering: 315, surcharge: 60, status: { kind: "AVL", count: 61 },
        seats: [
          { id: "C3-24", coach: "C3", number: 24, position: "Window" },
          { id: "C3-25", coach: "C3", number: 25, position: "Middle" },
          { id: "C3-26", coach: "C3", number: 26, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "12051",
    name: "Jan Shatabdi Express",
    shortName: "JAN SHATABDI EXP",
    spokenName: "Jan Shatabdi",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "CSMT",
    to: "MAO",
    departure: "05:10",
    arrival: "14:40",
    arrivalDayOffset: 0,
    platform: "11",
    primaryClass: "CC",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 790, catering: 0, surcharge: 45, status: { kind: "AVL", count: 33 },
        seats: [
          { id: "C1-51", coach: "C1", number: 51, position: "Window" },
          { id: "C1-52", coach: "C1", number: 52, position: "Middle" },
          { id: "C1-53", coach: "C1", number: 53, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "12123",
    name: "Deccan Queen",
    shortName: "DECCAN QUEEN",
    spokenName: "Deccan Queen",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "CSMT",
    to: "PUNE",
    departure: "17:10",
    arrival: "20:25",
    arrivalDayOffset: 0,
    platform: "13",
    primaryClass: "CC",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 435, catering: 0, surcharge: 45, status: { kind: "AVL", count: 54 },
        seats: [
          { id: "C2-31", coach: "C2", number: 31, position: "Window" },
          { id: "C2-32", coach: "C2", number: 32, position: "Middle" },
          { id: "C2-33", coach: "C2", number: 33, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "11007",
    name: "Deccan Express",
    shortName: "DECCAN EXPRESS",
    spokenName: "Deccan Express",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "CSMT",
    to: "PUNE",
    departure: "06:40",
    arrival: "10:10",
    arrivalDayOffset: 0,
    platform: "9",
    primaryClass: "CC",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 410, catering: 0, surcharge: 45, status: { kind: "RAC", count: 4 },
        seats: [
          { id: "C1-12", coach: "C1", number: 12, position: "Window" },
          { id: "C1-13", coach: "C1", number: 13, position: "Middle" },
          { id: "C1-14", coach: "C1", number: 14, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "12028",
    name: "Shatabdi Express",
    shortName: "SHATABDI EXP",
    spokenName: "Shatabdi",
    runsOn: [0, 1, 3, 4, 5, 6],
    runsLabel: "Daily except Tue",
    from: "SBC",
    to: "MAS",
    departure: "06:00",
    arrival: "11:00",
    arrivalDayOffset: 0,
    platform: "1",
    primaryClass: "CC",
    cateringMeals: "Breakfast",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 760, catering: 185, surcharge: 45, status: { kind: "AVL", count: 28 },
        seats: [
          { id: "C5-08", coach: "C5", number: 8, position: "Window" },
          { id: "C5-09", coach: "C5", number: 9, position: "Middle" },
          { id: "C5-10", coach: "C5", number: 10, position: "Aisle" },
        ],
      },
    ],
  },
  {
    number: "12608",
    name: "Lalbagh Express",
    shortName: "LALBAGH EXP",
    spokenName: "Lalbagh Express",
    runsOn: ALL_DAYS,
    runsLabel: "Daily",
    from: "SBC",
    to: "MAS",
    departure: "06:30",
    arrival: "12:20",
    arrivalDayOffset: 0,
    platform: "4",
    primaryClass: "CC",
    source: "Sample data",
    classes: [
      {
        code: "CC", label: "CC (Chair Car)", longLabel: "AC Chair Car",
        base: 520, catering: 0, surcharge: 45, status: { kind: "AVL", count: 40 },
        seats: [
          { id: "C1-61", coach: "C1", number: 61, position: "Window" },
          { id: "C1-62", coach: "C1", number: 62, position: "Middle" },
          { id: "C1-63", coach: "C1", number: 63, position: "Aisle" },
        ],
      },
    ],
  },
];

export const SAMPLE_TRAVELLER: Traveller = {
  firstName: "Rajesh",
  lastName: "Sharma",
  age: 34,
  gender: "Male",
  nationality: "Indian",
  meal: "Veg",
  autoUpgrade: true,
};

/** Discover and "Tap to autofill" routes (sample). */
export const SAMPLE_ROUTES = [
  { from: "NDLS", to: "BSB", label: "Delhi to Varanasi", phrase: "Delhi se Varanasi" },
  { from: "CSMT", to: "PUNE", label: "Mumbai to Pune", phrase: "Mumbai to Pune" },
  { from: "CSMT", to: "MAO", label: "Mumbai to Goa", phrase: "Mumbai to Goa" },
  { from: "SBC", to: "MAS", label: "Bangalore to Chennai", phrase: "Bangalore to Chennai" },
] as const;
