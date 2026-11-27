import type { Station, Train, Traveller } from "./types";

// SAMPLE DATA. Times, fares and seat statuses are illustrative, follow the reference screens and are
// not checked against the live railway timetable. Every train carries source "Sample data".

export const STATIONS: Station[] = [
  { code: "NDLS", name: "New Delhi", city: "Delhi", aliases: ["new delhi", "delhi", "dilli", "dehli", "dilli se", "ndls", "nai dilli", "नई दिल्ली", "दिल्ली", "दिल्ली से"] },
  { code: "BSB", name: "Varanasi Jn", city: "Varanasi", aliases: ["varanasi", "varanasee", "banaras", "benaras", "banaras", "benares", "kashi", "bsb", "वाराणसी", "बनारस", "काशी"] },
  { code: "CSMT", name: "Mumbai CSMT", city: "Mumbai", aliases: ["mumbai", "bombay", "bambai", "cst", "csmt", "मुंबई", "बम्बई"] },
  { code: "PUNE", name: "Pune Jn", city: "Pune", aliases: ["pune", "poona", "puna", "पुणे"] },
  { code: "MAO", name: "Madgaon", city: "Goa", aliases: ["goa", "madgaon", "margao", "गोवा", "मडगांव"] },
  { code: "SBC", name: "KSR Bengaluru", city: "Bangalore", aliases: ["bangalore", "bengaluru", "banglore", "sbc", "बेंगलुरु", "बंगलौर"] },
  { code: "MAS", name: "Chennai Central", city: "Chennai", aliases: ["chennai", "madras", "mas", "चेन्नई"] },
];

export function station(code: string): Station {
  const s = STATIONS.find((x) => x.code === code);
  if (!s) throw new Error(`Unknown station ${code}`);
  return s;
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
