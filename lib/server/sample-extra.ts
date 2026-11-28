import "server-only";
import type { ClassCode, SeatOption, Train, TrainClass } from "../types";

// Labelled sample trains for the demo routes that have no rows in the Supabase sample table:
// Delhi → Lucknow, Agra and Jaipur. Real train numbers and approximate timetables; fares and seat status are
// sample values. Every train is shown with the "Sample data" label. (Delhi → Aligarh falls back to a recorded
// Rail Core answer; Delhi → Varanasi, Mumbai → Pune and Mumbai → Goa are in the Supabase sample table.)

const ALL = [0, 1, 2, 3, 4, 5, 6];
const LABELS: Record<string, [string, string]> = {
  CC: ["CC (Chair Car)", "AC Chair Car"],
  EC: ["EC (Executive Chair)", "Executive Chair Car"],
  SL: ["SL (Sleeper)", "Sleeper"],
  "3A": ["3A (3rd AC Tier)", "AC 3 Tier"],
  "2A": ["2A (2nd AC Tier)", "AC 2 Tier"],
  "1A": ["1A (First AC)", "First AC"],
};

function seats(coach: string, first: number, sleeper: boolean): SeatOption[] {
  const pos = sleeper ? ["Lower", "Middle", "Upper"] : ["Window", "Middle", "Aisle"];
  return pos.map((position, i) => ({ id: `${coach}-${first + i}`, coach, number: first + i, position }));
}

function cls(code: ClassCode, base: number, catering: number, avl: number, coach: string, first: number): TrainClass {
  const [label, longLabel] = LABELS[code];
  return { code, label, longLabel, base, catering, surcharge: code === "SL" ? 30 : 45, status: { kind: "AVL", count: avl }, seats: seats(coach, first, ["SL", "3A", "2A", "1A"].includes(code)) };
}

function train(t: Omit<Train, "runsOn" | "runsLabel" | "source" | "platform"> & { platform?: string }): Train {
  return { runsOn: ALL, runsLabel: "Daily", platform: t.platform ?? "", source: "Sample data", ...t };
}

export const EXTRA_SAMPLE_TRAINS: Train[] = [
  train({
    number: "12004", name: "Lucknow Swarna Shatabdi", shortName: "LKO SWARNA SHATABDI", spokenName: "Lucknow Shatabdi",
    from: "NDLS", to: "LKO", departure: "06:10", arrival: "12:40", arrivalDayOffset: 0, platform: "1",
    primaryClass: "CC", cateringMeals: "Breakfast + Lunch",
    classes: [cls("CC", 1130, 270, 64, "C3", 31), cls("EC", 2260, 380, 11, "E1", 14)],
  }),
  train({
    number: "12230", name: "Lucknow Mail", shortName: "LUCKNOW MAIL", spokenName: "Lucknow Mail",
    from: "NDLS", to: "LKO", departure: "22:00", arrival: "06:55", arrivalDayOffset: 1, platform: "9",
    primaryClass: "3A",
    classes: [cls("SL", 445, 0, 88, "S5", 17), cls("3A", 1180, 0, 23, "B2", 41), cls("2A", 1690, 0, 8, "A1", 12)],
  }),
  train({
    number: "12002", name: "Bhopal Shatabdi", shortName: "BHOPAL SHATABDI", spokenName: "Bhopal Shatabdi",
    from: "NDLS", to: "AGC", departure: "06:00", arrival: "07:50", arrivalDayOffset: 0, platform: "1",
    primaryClass: "CC", cateringMeals: "Breakfast",
    classes: [cls("CC", 620, 140, 71, "C2", 22), cls("EC", 1260, 210, 14, "E1", 9)],
  }),
  train({
    number: "12015", name: "Ajmer Shatabdi", shortName: "AJMER SHATABDI", spokenName: "Ajmer Shatabdi",
    from: "NDLS", to: "JP", departure: "06:10", arrival: "10:35", arrivalDayOffset: 0, platform: "1",
    primaryClass: "CC", cateringMeals: "Breakfast",
    classes: [cls("CC", 780, 190, 58, "C5", 44), cls("EC", 1590, 280, 10, "E1", 18)],
  }),
];
