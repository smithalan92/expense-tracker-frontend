import useLocationAccess, { POSITION_REUSE_MS, resetLocationCache } from "@/hooks/useLocationAccess";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Success = (position: GeolocationPosition) => void;
type Failure = (error: GeolocationPositionError) => void;

const pending: { resolve: Success; reject: Failure }[] = [];
const getCurrentPosition = vi.fn((resolve: Success, reject: Failure) => {
  pending.push({ resolve, reject });
});

const position = (latitude: number, longitude: number) =>
  ({ coords: { latitude, longitude } }) as GeolocationPosition;

const deniedError = { code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError;

beforeEach(() => {
  resetLocationCache();
  pending.length = 0;
  getCurrentPosition.mockClear();
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useLocationAccess.requestLocation", () => {
  it("shares one browser request between concurrent callers", async () => {
    const a = useLocationAccess().requestLocation();
    const b = useLocationAccess().requestLocation();

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    pending[0]!.resolve(position(1, 2));

    await expect(a).resolves.toEqual(position(1, 2));
    await expect(b).resolves.toEqual(position(1, 2));
  });

  it("reuses a recent position instead of asking the browser again", async () => {
    const { requestLocation, permissionState } = useLocationAccess();
    const first = requestLocation();
    pending[0]!.resolve(position(1, 2));
    await first;

    vi.advanceTimersByTime(POSITION_REUSE_MS - 1);
    await expect(requestLocation()).resolves.toEqual(position(1, 2));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(permissionState.value).toBe("granted");
  });

  it("asks the browser again once the cached position is stale", async () => {
    const { requestLocation } = useLocationAccess();
    const first = requestLocation();
    pending[0]!.resolve(position(1, 2));
    await first;

    vi.advanceTimersByTime(POSITION_REUSE_MS);
    requestLocation();
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it("bypasses the cache when a fresh position is requested", async () => {
    const { requestLocation } = useLocationAccess();
    const first = requestLocation();
    pending[0]!.resolve(position(1, 2));
    await first;

    requestLocation({ fresh: true });
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it("does not cache a denial", async () => {
    const { requestLocation, permissionState } = useLocationAccess();
    const first = requestLocation();
    pending[0]!.reject(deniedError);

    await expect(first).rejects.toBe(deniedError);
    expect(permissionState.value).toBe("denied");

    requestLocation();
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });
});
