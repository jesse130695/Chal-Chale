import "server-only";
import type { DemoBooking } from "../types";

export interface BookingRow {
  reference: string;
  session_id: string;
  train: DemoBooking["train"] & { classLabel?: string };
  journey_date: string;
  class_code: DemoBooking["classCode"];
  seat: string;
  quota: "GN";
  passengers: { traveller: DemoBooking["traveller"]; seat: DemoBooking["seat"]; classLabel: string };
  fare: DemoBooking["fare"];
  total: number;
  source: string;
  created_at: string;
}

export function rowToBooking(r: BookingRow): DemoBooking {
  return {
    reference: r.reference,
    sessionId: r.session_id,
    train: r.train,
    date: r.journey_date,
    classCode: r.class_code,
    classLabel: r.passengers.classLabel,
    seat: r.passengers.seat,
    quota: r.quota,
    traveller: r.passengers.traveller,
    fare: r.fare,
    source: r.source,
    createdAt: r.created_at,
  };
}
