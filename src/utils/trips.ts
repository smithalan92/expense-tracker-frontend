import type { Trip } from "@/api/trip";
import { parse } from "date-fns/parse";

export const TRIP_DATE_FMT = "dd MMM yyyy";

export const parseTripDate = (s: string) => parse(s, TRIP_DATE_FMT, new Date());

/** A trip is active from the start of its first day to the end of its last day. */
export const isTripActive = (trip: Pick<Trip, "startDate" | "endDate">, now = new Date()) => {
  const start = parseTripDate(trip.startDate);
  const end = parseTripDate(trip.endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return now >= start && now <= end;
};

export const getActiveTrips = <T extends Pick<Trip, "startDate" | "endDate">>(trips: T[], now = new Date()) =>
  trips.filter((trip) => isTripActive(trip, now));
