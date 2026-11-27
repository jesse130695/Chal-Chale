// Every date, time and number on screen and in speech is formatted here from the one trip object.

const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Parse YYYY-MM-DD as a calendar date (no time zone shifts). */
export function parseISODate(iso: string): { y: number; m: number; d: number; weekday: number } {
  const [y, m, d] = iso.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

export function weekdayOf(iso: string): number {
  return parseISODate(iso).weekday;
}

/** "Sun, 20 Dec" (Screens 3 and 4) */
export function shortDate(iso: string): string {
  const { m, d, weekday } = parseISODate(iso);
  return `${WEEKDAYS_SHORT[weekday]}, ${d} ${MONTHS_SHORT[m - 1]}`;
}

/** "Sunday, 20 Dec 2026" (Screens 5 and 6) */
export function longDate(iso: string): string {
  const { y, m, d, weekday } = parseISODate(iso);
  return `${WEEKDAYS_LONG[weekday]}, ${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

/** "Sunday 20 December" (speech; year only when it is not this year) */
export function spokenDate(iso: string, today: string): string {
  const { y, m, d, weekday } = parseISODate(iso);
  const thisYear = parseISODate(today).y;
  return `${WEEKDAYS_LONG[weekday]} ${d} ${MONTHS_LONG[m - 1]}${y !== thisYear ? ` ${y}` : ""}`;
}

/** {Day}, {d} {Mon} parts for the D2 intro line */
export function dateParts(iso: string) {
  const { m, d, weekday } = parseISODate(iso);
  return { day: WEEKDAYS_SHORT[weekday], d, mon: MONTHS_SHORT[m - 1], weekdayLong: WEEKDAYS_LONG[weekday], monthLong: MONTHS_LONG[m - 1] };
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseISODate(iso);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Today's date in India (YYYY-MM-DD). */
export function todayIST(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Duration in minutes, computed from departure, arrival and the day offset. */
export function durationMinutes(dep: string, arr: string, dayOffset: number): number {
  return minutesOf(arr) + dayOffset * 1440 - minutesOf(dep);
}

/** "8h 00m" */
export function durationLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** "8 hrs" when whole hours, else "13h 40m" (card centre line) */
export function durationShort(mins: number): string {
  return mins % 60 === 0 ? `${mins / 60} hrs` : durationLabel(mins);
}

/** "06:00 AM" / "02:00 PM" (Screens 5 and 6) */
export function time12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Spoken time: "subah 6 baje" / "6 a.m." */
export function spokenTime(hhmm: string, lang: "hinglish" | "hindi" | "english"): string {
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mins = m === 0 ? "" : m === 30 ? (lang === "english" ? ":30" : " baj kar 30 minute") : `:${String(m).padStart(2, "0")}`;
  if (lang === "english") {
    return `${h12}${mins} ${h < 12 ? "a.m." : "p.m."}`;
  }
  const part = h < 4 ? "raat" : h < 12 ? "subah" : h < 16 ? "dopahar" : h < 20 ? "shaam" : "raat";
  if (lang === "hindi") {
    const partDev: Record<string, string> = { raat: "रात", subah: "सुबह", dopahar: "दोपहर", shaam: "शाम" };
    return m === 0 ? `${partDev[part]} ${h12} बजे` : `${partDev[part]} ${h12}${mins.replace(" baj kar 30 minute", ":30")} बजे`;
  }
  return m === 0 ? `${part} ${h12} baje` : `${part} ${h12}${mins} baje`;
}

/** "1,815" (Indian grouping) */
export function rupees(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

/** "₹1,420.00" */
export function rupeesPaise(n: number): string {
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "09:41 AM" */
export function clockTime(iso: string): string {
  const t = new Date(iso);
  return t.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toUpperCase();
}

export function seatLabel(seat: { coach: string; number: number; position: string }): string {
  if (!seat.coach) return `${seat.position} (demo)`;
  return `${seat.coach} - ${seat.number} (${seat.position})`;
}

/** Spoken seat: "C4, 42 window" */
export function spokenSeat(seat: { coach: string; number: number; position: string }): string {
  if (!seat.coach) return "auto-allotted";
  return `${seat.coach}, ${seat.number} ${seat.position.toLowerCase()}`;
}
