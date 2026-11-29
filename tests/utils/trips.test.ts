import { getActiveTrips, isTripActive } from "@/utils/trips";
import { describe, expect, it } from "vitest";

const trip = (startDate: string, endDate: string) => ({ startDate, endDate });
const at = (iso: string) => new Date(iso);

describe("isTripActive", () => {
  const t = trip("10 Mar 2026", "15 Mar 2026");

  it("is active from the very start of the first day", () => {
    expect(isTripActive(t, at("2026-03-10T00:00:00"))).toBe(true);
  });

  it("is active until the very end of the last day", () => {
    expect(isTripActive(t, at("2026-03-15T23:59:59"))).toBe(true);
  });

  it("is not active the day before or after", () => {
    expect(isTripActive(t, at("2026-03-09T23:59:59"))).toBe(false);
    expect(isTripActive(t, at("2026-03-16T00:00:00"))).toBe(false);
  });

  it("handles a single-day trip", () => {
    expect(isTripActive(trip("10 Mar 2026", "10 Mar 2026"), at("2026-03-10T12:00:00"))).toBe(true);
  });
});

describe("getActiveTrips", () => {
  it("returns only the trips happening now", () => {
    const now = at("2026-03-12T12:00:00");
    const current = trip("10 Mar 2026", "15 Mar 2026");
    const past = trip("01 Mar 2026", "05 Mar 2026");
    const future = trip("20 Mar 2026", "25 Mar 2026");

    expect(getActiveTrips([past, current, future], now)).toEqual([current]);
  });
});
