import { readonly, ref } from "vue";

const LOCATION_TIMEOUT_MS = 10_000;

/**
 * How long a fix stays reusable. Opening and saving an expense asks for the
 * location several times in quick succession. Safari on iOS does not keep a
 * site's location grant for long, and each call to the Geolocation API can show
 * the prompt again, so every call we skip is a prompt the user does not see.
 */
export const POSITION_REUSE_MS = 2 * 60_000;

// Shared by every caller, so concurrent and back-to-back requests become one
// browser request.
let lastPosition: { position: GeolocationPosition; at: number } | null = null;
let inFlight: Promise<GeolocationPosition> | null = null;

/** Test-only: clears the shared position cache. */
export const resetLocationCache = () => {
  lastPosition = null;
  inFlight = null;
};

export default function useLocationAccess() {
  const state = ref<LocationPermissionState | undefined>(undefined);

  const getPermissionState = async (): Promise<LocationPermissionState> => {
    if (!navigator.geolocation) {
      state.value = "unsupported";
      return "unsupported";
    }

    if (!navigator.permissions) {
      state.value = "prompt";
      return "prompt";
    }

    try {
      const status = await navigator.permissions.query({ name: "geolocation" });
      state.value = status.state;

      return status.state;
    } catch {
      state.value = "prompt";
      return "prompt";
    }
  };

  /**
   * Resolves to the user's position. Reuses a recent fix, or a request that is
   * already running, unless `fresh` is set (e.g. the user pressed "Grant").
   */
  const requestLocation = ({ fresh = false } = {}): Promise<GeolocationPosition> => {
    if (!fresh && lastPosition && Date.now() - lastPosition.at < POSITION_REUSE_MS) {
      state.value = "granted";
      return Promise.resolve(lastPosition.position);
    }

    if (!fresh && inFlight) return inFlight;

    const request = new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          lastPosition = { position, at: Date.now() };
          resolve(position);
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) lastPosition = null;
          reject(error);
        },
        { timeout: LOCATION_TIMEOUT_MS },
      );
    });

    inFlight = request;
    const clearInFlight = () => {
      if (inFlight === request) inFlight = null;
    };

    return request.then(
      (position) => {
        clearInFlight();
        state.value = "granted";
        return position;
      },
      (error: GeolocationPositionError) => {
        clearInFlight();
        if (error.code === error.PERMISSION_DENIED) state.value = "denied";
        throw error;
      },
    );
  };

  /**
   * Returns the current position as a "lat,long" string, or null if location is
   * denied, unsupported, or can't be determined. Only skips the request when the
   * browser has definitively blocked it, since some browsers (e.g. Safari) report
   * "prompt" even after the user has allowed access.
   */
  const getLatLong = async (): Promise<string | null> => {
    const permission = await getPermissionState();
    if (permission === "denied" || permission === "unsupported") return null;

    try {
      const { coords } = await requestLocation();
      return `${coords.latitude},${coords.longitude}`;
    } catch {
      return null;
    }
  };

  const ensureLocationAccess = async () => {
    const state = await getPermissionState();

    if (state === "unsupported" || state === "denied") return;

    try {
      await requestLocation();
    } catch {
      // Do nada
    }
  };

  return {
    permissionState: readonly(state),
    getPermissionState,
    requestLocation,
    getLatLong,
    ensureLocationAccess,
  };
}

export type LocationPermissionState = "granted" | "denied" | "prompt" | "unsupported";
