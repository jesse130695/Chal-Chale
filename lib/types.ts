export type ClassCode = "CC" | "EC" | "SL" | "3A" | "2A" | "1A";
export type Quota = "GN";
export type ReplyLang = "hinglish" | "hindi" | "english";
export type VoiceState =
  | "idle"
  | "listening"
  | "processing"
  | "responding"
  | "error"
  | "mic-denied"
  | "manual";

export interface Station {
  code: string;
  name: string; // display name, e.g. "New Delhi"
  city: string; // "Delhi"
  hi?: string; // Devanagari city name for Hindi replies
  aliases: string[]; // spoken and phonetic variants, lower case
}

export interface SeatOption {
  id: string; // "C4-42"
  coach: string; // "C4"
  number: number; // 42
  position: string; // "Window" | "Middle" | "Aisle" | "Lower" ...
}

export type SeatStatusKind = "AVL" | "RAC" | "WL";

export interface TrainClass {
  code: ClassCode;
  label: string; // "CC (Chair Car)"
  longLabel: string; // "AC Chair Car"
  base: number; // rupees
  catering: number;
  surcharge: number;
  status: { kind: SeatStatusKind; count: number };
  seats: SeatOption[]; // three sample seats
}

export interface Train {
  number: string;
  name: string; // "Vande Bharat Express"
  shortName: string; // "VANDE BHARAT EXP" (card title)
  spokenName: string; // "Vande Bharat"
  selectName?: string; // secondary button label, e.g. "Kashi Express"
  runsOn: number[]; // 0 = Sunday … 6 = Saturday
  runsLabel: string; // "Daily except Thu"
  from: string; // station code
  to: string;
  departure: string; // "06:00"
  arrival: string; // "14:00"
  arrivalDayOffset: number; // 0 or 1
  platform: string;
  speedLabel?: string; // "Up to 130 km/h"
  primaryClass: ClassCode;
  classes: TrainClass[];
  cateringMeals?: string; // "Breakfast + Lunch"
  source: "Sample data" | "Rail Core";
  updatedAt?: string; // Rail Core availability timestamp
}

export interface Traveller {
  firstName: string;
  lastName: string;
  age: number;
  gender: "Male" | "Female" | "Other";
  nationality: string;
  meal: "Veg" | "Non-veg" | "No meal";
  autoUpgrade: boolean;
}

export interface Trip {
  from?: string; // station code
  to?: string;
  date?: string; // YYYY-MM-DD
  classCode?: ClassCode;
  passengers: number;
  timing?: "morning" | "afternoon" | "evening" | "night";
  trainNumber?: string; // selected
  seatId?: string; // selected seat
  quota: Quota;
}

export interface Fare {
  base: number;
  catering: number;
  surcharge: number;
  convenience: number; // always 0 (simulated waiver)
  perPassenger: number;
  passengers: number;
  total: number;
}

export type MessageKind =
  | "no-data"
  | "station-confirm"
  | "text"
  | "results"
  | "food"
  | "compare"
  | "tatkal"
  | "date-chips"
  | "station-choice"
  | "no-trains"
  | "error";

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  at: string; // ISO time
  kind?: MessageKind;
  via?: "voice" | "chat";
  data?: Record<string, unknown>;
}

export interface DemoBooking {
  reference: string;
  sessionId: string;
  train: Pick<Train, "number" | "name" | "spokenName" | "from" | "to" | "departure" | "arrival" | "arrivalDayOffset" | "platform">;
  date: string;
  classCode: ClassCode;
  classLabel: string;
  seat: SeatOption;
  quota: Quota;
  traveller: Traveller;
  fare: Fare;
  source: string;
  createdAt: string;
}
