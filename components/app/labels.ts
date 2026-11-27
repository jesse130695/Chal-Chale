import type { ClassCode } from "@/lib/types";

/** Screen 3 class chip (D9: "CC • Chair Car"). */
export function classChipLabel(c: ClassCode): string {
  return {
    CC: "CC • Chair Car",
    EC: "EC • Executive Chair",
    "3A": "3A • 3rd AC Tier",
    "2A": "2A • 2nd AC Tier",
    "1A": "1A • First AC",
    SL: "SL • Sleeper",
  }[c];
}
